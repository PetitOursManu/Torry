using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using PetitOurs.Torry.Core;
using PetitOurs.Torry.Files;

namespace PetitOurs.Torry.Engine
{
    /// <summary>
    /// Envoi de fichiers depuis le navigateur vers un dossier de l'explorateur, par morceaux successifs.
    /// Le fichier est écrit dans &lt;racine&gt;/.torry-envois/&lt;id&gt;.part (invisible pour Emby, même volume que la
    /// destination), puis renommé dans le dossier choisi une fois complet : la bibliothèque ne voit jamais de
    /// fichier partiel, et rien n'est jamais écrasé (« film (2).mkv » en cas de collision).
    /// </summary>
    public sealed class FileUploadService : IDisposable
    {
        /// <summary>Taille maximale d'un morceau : sous la limite par défaut des corps de requête (Kestrel, ~28 Mio).</summary>
        public const int ChunkSize = 8 * 1024 * 1024;

        /// <summary>Envois simultanés au plus (tous navigateurs confondus).</summary>
        public const int MaxSessions = 16;

        /// <summary>Un envoi sans nouveau morceau pendant ce délai est abandonné et son fichier partiel supprimé.</summary>
        public static readonly TimeSpan IdleTimeout = TimeSpan.FromHours(1);

        private const string PartExtension = ".part";

        private readonly Func<IReadOnlyList<BrowseRoot>> _roots;
        private readonly ILibraryNotifier _library;
        private readonly ITorryLog _log;
        private readonly object _lock = new object();
        private readonly Dictionary<string, Session> _sessions = new Dictionary<string, Session>(StringComparer.Ordinal);
        private readonly Timer _cleanupTimer;

        public FileUploadService(Func<IReadOnlyList<BrowseRoot>> roots, ILibraryNotifier library, ITorryLog log)
        {
            _roots = roots ?? throw new ArgumentNullException(nameof(roots));
            _library = library ?? new NullLibraryNotifier();
            _log = log ?? new NullLog();
            _cleanupTimer = new Timer(_ => CleanUp(), null, TimeSpan.FromMinutes(1), TimeSpan.FromMinutes(10));
        }

        private sealed class Session
        {
            public string Id { get; set; }

            public BrowseRoot Root { get; set; }

            /// <summary>Dossier de destination, relatif à la racine.</summary>
            public string Directory { get; set; }

            public string Name { get; set; }

            public long Size { get; set; }

            public long Received { get; set; }

            public string PartPath { get; set; }

            public DateTime LastActivityUtc { get; set; }

            public bool Closed { get; set; }

            public SemaphoreSlim Gate { get; } = new SemaphoreSlim(1, 1);
        }

        /// <summary>Prépare l'envoi d'un fichier de <paramref name="size"/> octets dans un dossier de l'explorateur.</summary>
        public UploadView Start(string rootId, string directory, string name, long size)
        {
            var root = FindRoot(rootId);
            var target = FileBrowser.Resolve(root, directory);
            if (!Directory.Exists(target))
            {
                throw new FileOperationException(Lang.T("Dossier de destination introuvable.", "Destination folder not found."));
            }

            var fileName = FileBrowser.ValidateName(name);
            if (size < 0)
            {
                throw new FileOperationException(Lang.T("Taille de fichier invalide.", "Invalid file size."));
            }

            var free = FileManager.GetAvailableFreeSpace(target);
            if (free.HasValue && size > free.Value)
            {
                throw new FileOperationException(Lang.T(
                    "Espace disque insuffisant : " + TorrentTaskManager.FormatBytes(size) + " nécessaires, " + TorrentTaskManager.FormatBytes(free.Value) + " disponibles.",
                    "Not enough disk space: " + TorrentTaskManager.FormatBytes(size) + " needed, " + TorrentTaskManager.FormatBytes(free.Value) + " available."));
            }

            CleanUp();
            var session = new Session
            {
                Id = Guid.NewGuid().ToString("N"),
                Root = root,
                Directory = FileBrowser.ToRelative(root, target),
                Name = fileName,
                Size = size,
                LastActivityUtc = DateTime.UtcNow
            };

            lock (_lock)
            {
                if (_sessions.Count >= MaxSessions)
                {
                    throw new FileOperationException(Lang.T("Trop d'envois en cours : attendez la fin des précédents.", "Too many uploads in progress: wait for the previous ones to finish."));
                }

                _sessions[session.Id] = session;
            }

            try
            {
                var folder = UploadDirectory(root);
                session.PartPath = Path.Combine(folder, session.Id + PartExtension);
                using (new FileStream(session.PartPath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                }
            }
            catch (Exception ex)
            {
                Forget(session);
                if (ex is FileOperationException || ex is UnsafePathException)
                {
                    throw;
                }

                throw new FileOperationException(Describe(ex));
            }

            return View(session);
        }

        /// <summary>
        /// Ajoute un morceau à partir de <paramref name="offset"/>. Un morceau peut être renvoyé (nouvel essai après
        /// une coupure) : tout ce qui suit sa position est alors remplacé.
        /// </summary>
        public async Task<UploadView> AppendAsync(string id, long offset, Stream body, CancellationToken cancellationToken = default)
        {
            var session = Find(id);
            await session.Gate.WaitAsync(cancellationToken).ConfigureAwait(false);
            try
            {
                EnsureOpen(session);
                if (offset < 0 || offset > session.Received)
                {
                    throw new FileOperationException(Lang.T(
                        "Morceau inattendu (position " + offset + ", " + session.Received + " octets déjà reçus).",
                        "Unexpected chunk (position " + offset + ", " + session.Received + " bytes already received)."));
                }

                if (body == null)
                {
                    throw new FileOperationException(Lang.T("Morceau vide.", "Empty chunk."));
                }

                var limit = Math.Min((long)ChunkSize, session.Size - offset);
                long written = 0;
                try
                {
                    using (var output = new FileStream(session.PartPath, FileMode.Open, FileAccess.Write, FileShare.None, 1 << 16, useAsync: true))
                    {
                        output.SetLength(offset);
                        output.Seek(offset, SeekOrigin.Begin);
                        var buffer = new byte[1 << 20];
                        int read;
                        while ((read = await body.ReadAsync(buffer, 0, buffer.Length, cancellationToken).ConfigureAwait(false)) > 0)
                        {
                            written += read;
                            if (written > limit)
                            {
                                throw new FileOperationException(offset + written > session.Size
                                    ? Lang.T("Le fichier envoyé dépasse la taille annoncée.", "The uploaded file is larger than announced.")
                                    : Lang.T("Morceau trop gros (" + TorrentTaskManager.FormatBytes(ChunkSize) + " maximum).", "Chunk too large (" + TorrentTaskManager.FormatBytes(ChunkSize) + " maximum)."));
                            }

                            await output.WriteAsync(buffer, 0, read, cancellationToken).ConfigureAwait(false);
                        }
                    }
                }
                catch (Exception ex)
                {
                    // Le morceau incomplet est retiré : l'envoi pourra reprendre à la même position.
                    session.Received = offset;
                    TryTruncate(session.PartPath, offset);
                    if (ex is FileOperationException || ex is OperationCanceledException)
                    {
                        throw;
                    }

                    throw new FileOperationException(Describe(ex));
                }

                session.Received = offset + written;
                session.LastActivityUtc = DateTime.UtcNow;
                return View(session);
            }
            finally
            {
                session.Gate.Release();
            }
        }

        /// <summary>Range le fichier complet dans son dossier (sans rien écraser) et actualise la bibliothèque.</summary>
        public async Task<UploadView> CompleteAsync(string id)
        {
            var session = Find(id);
            await session.Gate.WaitAsync().ConfigureAwait(false);
            try
            {
                EnsureOpen(session);
                var length = new FileInfo(session.PartPath).Length;
                if (session.Received != session.Size || length != session.Size)
                {
                    throw new FileOperationException(Lang.T(
                        "Envoi incomplet : " + TorrentTaskManager.FormatBytes(session.Received) + " reçus sur " + TorrentTaskManager.FormatBytes(session.Size) + ".",
                        "Incomplete upload: " + TorrentTaskManager.FormatBytes(session.Received) + " received out of " + TorrentTaskManager.FormatBytes(session.Size) + "."));
                }

                // Nouvelle résolution : le dossier a pu être renommé, supprimé ou remplacé par un lien entre-temps.
                var directory = FileBrowser.Resolve(session.Root, session.Directory);
                if (!Directory.Exists(directory))
                {
                    throw new FileOperationException(Lang.T("Le dossier de destination n'existe plus.", "The destination folder no longer exists."));
                }

                string target = null;
                for (var attempt = 0; target == null; attempt++)
                {
                    var candidate = PathGuard.GetUniqueFilePath(PathGuard.CombineInside(directory, session.Name));
                    if (!PathGuard.IsInside(session.Root.Path, candidate))
                    {
                        throw new UnsafePathException(Lang.T("Destination refusée.", "Destination rejected."));
                    }

                    try
                    {
                        File.Move(session.PartPath, candidate, overwrite: false);
                        target = candidate;
                    }
                    catch (IOException) when (attempt < 5 && File.Exists(session.PartPath) && (File.Exists(candidate) || Directory.Exists(candidate)))
                    {
                        // Nom pris entre-temps : on en cherche un autre.
                    }
                    catch (Exception ex) when (!(ex is FileOperationException) && !(ex is UnsafePathException))
                    {
                        throw new FileOperationException(Describe(ex));
                    }
                }

                session.Closed = true;
                Forget(session);
                RemoveUploadDirectoryIfEmpty(session.Root);

                var finalName = Path.GetFileName(target);
                var refreshed = false;
                try
                {
                    refreshed = _library.RefreshNow(directory)?.Refreshed == true;
                }
                catch (Exception ex)
                {
                    _log.Warn("Torry: actualisation après envoi : " + DiskErrors.SafeMessage(ex.Message));
                }

                _log.Info("Torry: fichier envoyé depuis le navigateur : " + FileBrowser.Display(session.Root, target) + " (" + session.Size + " octets).");
                var message = string.Equals(finalName, session.Name, StringComparison.Ordinal)
                    ? Lang.T("Envoyé.", "Uploaded.")
                    : Lang.T("Envoyé sous le nom « " + finalName + " » (un fichier portait déjà ce nom).", "Uploaded as “" + finalName + "” (a file with this name already existed).");
                var view = View(session);
                view.Completed = true;
                view.Name = finalName;
                view.Path = FileBrowser.ToRelative(session.Root, target);
                view.Message = message + (refreshed ? Lang.T(" Bibliothèque actualisée.", " Library refreshed.") : string.Empty);
                return view;
            }
            finally
            {
                session.Gate.Release();
            }
        }

        /// <summary>Abandonne un envoi et supprime son fichier partiel.</summary>
        public UploadView Cancel(string id)
        {
            Session session;
            lock (_lock)
            {
                if (!IsValidId(id) || !_sessions.TryGetValue(id, out session))
                {
                    // Déjà terminé, annulé ou expiré : rien à faire.
                    return new UploadView { Id = id, Message = Lang.T("Envoi annulé.", "Upload canceled.") };
                }
            }

            Abort(session);
            return new UploadView { Id = id, Name = session.Name, Size = session.Size, Message = Lang.T("Envoi annulé.", "Upload canceled.") };
        }

        /// <summary>Nombre d'envois en cours (tests et diagnostic).</summary>
        public int ActiveCount
        {
            get
            {
                lock (_lock)
                {
                    return _sessions.Count;
                }
            }
        }

        /// <summary>
        /// Abandonne les envois inactifs et supprime les fichiers partiels orphelins (envois interrompus par un
        /// redémarrage d'Emby, par exemple).
        /// </summary>
        public void CleanUp()
        {
            var now = DateTime.UtcNow;
            List<Session> expired;
            HashSet<string> active;
            lock (_lock)
            {
                expired = _sessions.Values.Where(s => now - s.LastActivityUtc > IdleTimeout).ToList();
                active = new HashSet<string>(_sessions.Keys.Where(k => expired.All(e => e.Id != k)), StringComparer.Ordinal);
            }

            foreach (var session in expired)
            {
                _log.Info("Torry: envoi abandonné après une heure sans activité : " + session.Name);
                Abort(session);
            }

            IReadOnlyList<BrowseRoot> roots;
            try
            {
                roots = _roots() ?? Array.Empty<BrowseRoot>();
            }
            catch
            {
                return;
            }

            foreach (var root in roots)
            {
                try
                {
                    var folder = Path.Combine(PathGuard.NormalizeDirectory(root.Path), FileBrowser.UploadFolderName);
                    var info = new DirectoryInfo(folder);
                    if (!info.Exists || info.LinkTarget != null)
                    {
                        continue;
                    }

                    foreach (var file in info.EnumerateFiles("*" + PartExtension))
                    {
                        var id = Path.GetFileNameWithoutExtension(file.Name);
                        if (!active.Contains(id) && now - file.LastWriteTimeUtc > IdleTimeout && file.LinkTarget == null)
                        {
                            file.Delete();
                        }
                    }

                    RemoveUploadDirectoryIfEmpty(root);
                }
                catch (Exception ex)
                {
                    _log.Warn("Torry: nettoyage des envois interrompus (" + root.Name + ") : " + DiskErrors.SafeMessage(ex.Message));
                }
            }
        }

        public void Dispose()
        {
            _cleanupTimer.Dispose();
        }

        private void Abort(Session session)
        {
            session.Gate.Wait();
            try
            {
                session.Closed = true;
                Forget(session);
                try
                {
                    if (session.PartPath != null && File.Exists(session.PartPath))
                    {
                        File.Delete(session.PartPath);
                    }
                }
                catch (Exception ex)
                {
                    _log.Warn("Torry: suppression d'un envoi partiel impossible : " + DiskErrors.SafeMessage(ex.Message));
                }

                RemoveUploadDirectoryIfEmpty(session.Root);
            }
            finally
            {
                session.Gate.Release();
            }
        }

        private void Forget(Session session)
        {
            lock (_lock)
            {
                _sessions.Remove(session.Id);
            }
        }

        private Session Find(string id)
        {
            lock (_lock)
            {
                if (IsValidId(id) && _sessions.TryGetValue(id, out var session))
                {
                    return session;
                }
            }

            throw new FileOperationException(Lang.T("Envoi introuvable ou expiré : relancez l'envoi du fichier.", "Upload not found or expired: start the upload again."));
        }

        private static void EnsureOpen(Session session)
        {
            if (session.Closed)
            {
                throw new FileOperationException(Lang.T("Cet envoi est terminé ou annulé.", "This upload is finished or canceled."));
            }
        }

        private BrowseRoot FindRoot(string id)
        {
            return (_roots() ?? Array.Empty<BrowseRoot>()).FirstOrDefault(r => string.Equals(r.Id, id, StringComparison.Ordinal))
                ?? throw new FileOperationException(Lang.T("Dossier racine inconnu.", "Unknown root folder."));
        }

        /// <summary>Dossier des envois de la racine, créé au besoin ; jamais un lien symbolique.</summary>
        private static string UploadDirectory(BrowseRoot root)
        {
            var folder = Path.Combine(PathGuard.NormalizeDirectory(root.Path), FileBrowser.UploadFolderName);
            var info = new DirectoryInfo(folder);
            if (info.Exists && info.LinkTarget != null)
            {
                throw new UnsafePathException(Lang.T("Les liens symboliques ne sont pas pris en charge.", "Symbolic links are not supported."));
            }

            Directory.CreateDirectory(folder);
            return folder;
        }

        private static void RemoveUploadDirectoryIfEmpty(BrowseRoot root)
        {
            try
            {
                var folder = Path.Combine(PathGuard.NormalizeDirectory(root.Path), FileBrowser.UploadFolderName);
                var info = new DirectoryInfo(folder);
                if (info.Exists && info.LinkTarget == null && !info.EnumerateFileSystemInfos().Any())
                {
                    info.Delete();
                }
            }
            catch
            {
                // Nettoyage opportuniste (un autre envoi a pu commencer entre-temps).
            }
        }

        private static bool IsValidId(string id)
        {
            return !string.IsNullOrEmpty(id) && id.Length == 32 && id.All(c => (c >= 'a' && c <= 'f') || (c >= '0' && c <= '9'));
        }

        private static void TryTruncate(string path, long length)
        {
            try
            {
                using (var stream = new FileStream(path, FileMode.Open, FileAccess.Write, FileShare.None))
                {
                    stream.SetLength(length);
                }
            }
            catch
            {
                // Le prochain morceau refera SetLength à la bonne position.
            }
        }

        private static string Describe(Exception ex)
        {
            return DiskErrors.IsDiskFull(ex)
                ? Lang.T("Disque plein : libérez de l'espace puis relancez l'envoi.", "Disk full: free up some space, then upload again.")
                : DiskErrors.Describe(ex);
        }

        private static UploadView View(Session session) => new UploadView
        {
            Id = session.Id,
            Name = session.Name,
            Size = session.Size,
            Received = session.Received,
            ChunkSize = ChunkSize
        };
    }
}
