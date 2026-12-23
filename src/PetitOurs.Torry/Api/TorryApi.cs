using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using MediaBrowser.Controller.Net;
using MediaBrowser.Model.Services;
using PetitOurs.Torry.Core;
using PetitOurs.Torry.Emby;
using PetitOurs.Torry.Engine;
using PetitOurs.Torry.Files;

namespace PetitOurs.Torry.Api
{
    // ------------------------------------------------------------------------------------------
    // Toutes les routes exigent un jeton Emby valide ET le rôle administrateur (Roles = "admin").
    // Aucune route anonyme. Les liens magnet et les .torrent transitent uniquement dans le corps
    // JSON des requêtes POST (Emby journalise les URL, jamais les corps).
    // ------------------------------------------------------------------------------------------

    [Route("/Torry/Status", "GET", Summary = "État du moteur et liste des tâches")]
    [Authenticated(Roles = "admin")]
    public class GetTorryStatus : IReturn<StatusView>
    {
    }

    [Route("/Torry/Tasks/Magnet", "POST", Summary = "Ajoute un lien magnet")]
    [Authenticated(Roles = "admin")]
    public class AddTorryMagnet : IReturn<TaskView>
    {
        public string Magnet { get; set; }
    }

    [Route("/Torry/Tasks/TorrentFile", "POST", Summary = "Importe un fichier .torrent (contenu en base64)")]
    [Authenticated(Roles = "admin")]
    public class AddTorryTorrentFile : IReturn<TaskView>
    {
        public string Data { get; set; }
    }

    [Route("/Torry/Tasks/{Id}/Files", "GET", Summary = "Fichiers d'une tâche et destination conseillée")]
    [Authenticated(Roles = "admin")]
    public class GetTorryTaskFiles : IReturn<TaskFilesView>
    {
        public string Id { get; set; }
    }

    [Route("/Torry/Tasks/{Id}/Start", "POST", Summary = "Valide la sélection des fichiers et démarre")]
    [Authenticated(Roles = "admin")]
    public class StartTorryTask : IReturn<TaskView>
    {
        public string Id { get; set; }

        /// <summary>Indices des fichiers sélectionnés, séparés par des virgules.</summary>
        public string SelectedFiles { get; set; }

        /// <summary>Dossier de destination (vide = téléchargements terminés).</summary>
        public string DestinationId { get; set; }
    }

    [Route("/Torry/Tasks/{Id}/Pause", "POST")]
    [Authenticated(Roles = "admin")]
    public class PauseTorryTask : IReturn<TaskView>
    {
        public string Id { get; set; }
    }

    [Route("/Torry/Tasks/{Id}/Resume", "POST")]
    [Authenticated(Roles = "admin")]
    public class ResumeTorryTask : IReturn<TaskView>
    {
        public string Id { get; set; }
    }

    [Route("/Torry/Tasks/{Id}/Cancel", "POST", Summary = "Annule le téléchargement (fichiers conservés) ou arrête le partage")]
    [Authenticated(Roles = "admin")]
    public class CancelTorryTask : IReturn<TaskView>
    {
        public string Id { get; set; }
    }

    [Route("/Torry/Tasks/{Id}/Delete", "POST", Summary = "Supprime la tâche ; fichiers conservés sauf confirmation explicite")]
    [Authenticated(Roles = "admin")]
    public class DeleteTorryTask : IReturn<RemoveResult>
    {
        public string Id { get; set; }

        public bool DeleteFiles { get; set; }

        /// <summary>Doit être égal à l'identifiant de la tâche pour supprimer les fichiers.</summary>
        public string Confirmation { get; set; }
    }

    [Route("/Torry/Library/Refresh", "POST", Summary = "Actualise maintenant la bibliothèque contenant le dossier des téléchargements terminés")]
    [Authenticated(Roles = "admin")]
    public class RefreshTorryLibrary : IReturn<LibraryRefreshResult>
    {
    }

    [Route("/Torry/Libraries", "GET", Summary = "Bibliothèques Emby (pour préremplir les destinations)")]
    [Authenticated(Roles = "admin")]
    public class GetTorryLibraries : IReturn<List<LibraryInfo>>
    {
    }

    [Route("/Torry/Libraries/Prepare", "POST", Summary = "Crée un dossier accessible en écriture par bibliothèque Emby et l'y ajoute comme emplacement")]
    [Authenticated(Roles = "admin")]
    public class PrepareTorryLibraries : IReturn<PrepareLibrariesView>
    {
    }

    [Route("/Torry/Files", "GET", Summary = "Contenu d'un dossier (racine + chemin relatif)")]
    [Authenticated(Roles = "admin")]
    public class GetTorryFiles : IReturn<DirectoryListingView>
    {
        public string Root { get; set; }

        public string Path { get; set; }
    }

    [Route("/Torry/Files/Analyze", "GET", Summary = "Type de contenu d'un fichier ou dossier et destination conseillée")]
    [Authenticated(Roles = "admin")]
    public class AnalyzeTorryFile : IReturn<ItemAnalysisView>
    {
        public string Root { get; set; }

        public string Path { get; set; }
    }

    [Route("/Torry/Files/Move", "POST", Summary = "Déplace ou renomme un fichier ou un dossier (en arrière-plan)")]
    [Authenticated(Roles = "admin")]
    public class MoveTorryFile : IReturn<MoveOperationView>
    {
        public string SourceRoot { get; set; }

        public string SourcePath { get; set; }

        public string TargetRoot { get; set; }

        /// <summary>Dossier de destination, relatif à TargetRoot.</summary>
        public string TargetPath { get; set; }

        /// <summary>Nouveau nom (facultatif).</summary>
        public string NewName { get; set; }
    }

    [Route("/Torry/Files/Delete", "POST", Summary = "Supprime définitivement un fichier ou un dossier (confirmation « SUPPRIMER » obligatoire)")]
    [Authenticated(Roles = "admin")]
    public class DeleteTorryFile : IReturn<MoveOperationView>
    {
        public string Root { get; set; }

        public string Path { get; set; }

        /// <summary>Doit valoir « SUPPRIMER ».</summary>
        public string Confirmation { get; set; }
    }

    [Route("/Torry/Files/Trash", "POST", Summary = "Met un fichier ou un dossier à la corbeille (restaurable)")]
    [Authenticated(Roles = "admin")]
    public class TrashTorryFile : IReturn<MoveOperationView>
    {
        public string Root { get; set; }

        public string Path { get; set; }
    }

    [Route("/Torry/Trash", "GET", Summary = "Contenu de la corbeille")]
    [Authenticated(Roles = "admin")]
    public class GetTorryTrash : IReturn<TrashView>
    {
    }

    [Route("/Torry/Trash/{Id}/Restore", "POST", Summary = "Restaure un élément de la corbeille")]
    [Authenticated(Roles = "admin")]
    public class RestoreTorryTrash : IReturn<MoveOperationView>
    {
        public string Id { get; set; }
    }

    [Route("/Torry/Trash/{Id}/Purge", "POST", Summary = "Supprime définitivement un élément de la corbeille (confirmation « SUPPRIMER »)")]
    [Authenticated(Roles = "admin")]
    public class PurgeTorryTrash : IReturn<MoveOperationView>
    {
        public string Id { get; set; }

        public string Confirmation { get; set; }
    }

    [Route("/Torry/Trash/Empty", "POST", Summary = "Vide la corbeille (confirmation « SUPPRIMER »)")]
    [Authenticated(Roles = "admin")]
    public class EmptyTorryTrash : IReturn<MoveOperationView>
    {
        public string Confirmation { get; set; }
    }

    [Route("/Torry/Files/Folder", "POST", Summary = "Crée un dossier")]
    [Authenticated(Roles = "admin")]
    public class CreateTorryFolder : IReturn<FileEntryView>
    {
        public string Root { get; set; }

        public string Path { get; set; }

        public string Name { get; set; }
    }

    [Route("/Torry/Upload/Start", "POST", Summary = "Prépare l'envoi d'un fichier depuis le navigateur vers un dossier de l'explorateur")]
    [Authenticated(Roles = "admin")]
    public class StartTorryUpload : IReturn<UploadView>
    {
        public string Root { get; set; }

        /// <summary>Dossier de destination, relatif à Root.</summary>
        public string Path { get; set; }

        public string Name { get; set; }

        public long Size { get; set; }
    }

    /// <summary>Corps de la requête : octets bruts du morceau (application/octet-stream), 8 Mio au plus.</summary>
    [Route("/Torry/Upload/{Id}/Chunk", "POST", Summary = "Ajoute un morceau à un envoi (corps binaire brut)")]
    [Authenticated(Roles = "admin")]
    public class AppendTorryUpload : IReturn<UploadView>, IRequiresRequestStream
    {
        public string Id { get; set; }

        /// <summary>Position du morceau dans le fichier (octets déjà reçus).</summary>
        public long Offset { get; set; }

        public System.IO.Stream RequestStream { get; set; }
    }

    [Route("/Torry/Upload/{Id}/Complete", "POST", Summary = "Termine un envoi : le fichier est rangé dans son dossier")]
    [Authenticated(Roles = "admin")]
    public class CompleteTorryUpload : IReturn<UploadView>
    {
        public string Id { get; set; }
    }

    [Route("/Torry/Upload/{Id}/Cancel", "POST", Summary = "Abandonne un envoi et supprime le fichier partiel")]
    [Authenticated(Roles = "admin")]
    public class CancelTorryUpload : IReturn<UploadView>
    {
        public string Id { get; set; }
    }

    [Route("/Torry/Files/Operations", "GET", Summary = "Déplacements récents ou en cours")]
    [Authenticated(Roles = "admin")]
    public class GetTorryFileOperations : IReturn<List<MoveOperationView>>
    {
    }

    [Route("/Torry/Settings", "GET")]
    [Authenticated(Roles = "admin")]
    public class GetTorrySettings : IReturn<TorryOptions>
    {
    }

    [Route("/Torry/Settings", "POST")]
    [Authenticated(Roles = "admin")]
    public class UpdateTorrySettings : IReturn<TorryOptions>
    {
        public string IncompleteDirectory { get; set; }

        public string CompletedDirectory { get; set; }

        public int ListenPort { get; set; }

        public bool EnableDht { get; set; }

        public bool EnablePortForwarding { get; set; }

        public int MaxDownloadRateKiB { get; set; }

        public int MaxUploadRateKiB { get; set; }

        public int MaxActiveDownloads { get; set; }

        public int MaxConnections { get; set; }

        public bool SeedAfterDownload { get; set; }

        public double SeedRatioLimit { get; set; }

        public int SeedTimeLimitMinutes { get; set; }

        public bool AutoStartAfterMetadata { get; set; }

        public bool RefreshLibraryOnComplete { get; set; }

        public int TrashRetentionDays { get; set; }

        /// <summary>Langue de l'interface : « auto », « fr » ou « en ».</summary>
        public string Language { get; set; }

        /// <summary>Destinations au format JSON : [{"Id","Name","ContentType","Path"}].</summary>
        public string DestinationsJson { get; set; }
    }

    public class TorryService : IService, IRequiresRequest
    {
        private readonly IAuthorizationContext _authorizationContext;

        public TorryService(IAuthorizationContext authorizationContext)
        {
            _authorizationContext = authorizationContext;
        }

        public IRequest Request { get; set; }

        public object Get(GetTorryStatus request)
        {
            AssertAdministrator();
            var status = Manager().GetStatus();
            // Copie superficielle : l'instantané du moteur est partagé entre les requêtes.
            return new StatusView
            {
                Engine = status.Engine,
                Tasks = status.Tasks,
                Roots = status.Roots,
                Language = Lang.Current,
                LanguageSetting = Lang.Setting
            };
        }

        public Task<object> Post(AddTorryMagnet request) => Run(m => m.AddMagnetAsync(request.Magnet));

        public Task<object> Post(AddTorryTorrentFile request)
        {
            return Run(m =>
            {
                byte[] data;
                try
                {
                    var base64 = request.Data ?? string.Empty;
                    var comma = base64.IndexOf(',');
                    if (base64.StartsWith("data:", StringComparison.OrdinalIgnoreCase) && comma > 0)
                    {
                        base64 = base64.Substring(comma + 1);
                    }

                    if (base64.Length > (TorrentInspector.MaxTorrentFileBytes / 3 * 4) + 8)
                    {
                        throw new TorryUserException(Lang.T("Fichier .torrent trop volumineux (10 Mio maximum).", "The .torrent file is too large (10 MiB maximum)."));
                    }

                    data = Convert.FromBase64String(base64);
                }
                catch (FormatException)
                {
                    throw new TorryUserException(Lang.T("Contenu du fichier .torrent illisible.", "Unreadable .torrent file content."));
                }

                return m.AddTorrentFileAsync(data);
            });
        }

        public Task<object> Get(GetTorryTaskFiles request) => Run(m => m.GetFilesAsync(request.Id));

        public Task<object> Post(StartTorryTask request)
        {
            return Run(m =>
            {
                var indices = new List<int>();
                foreach (var part in (request.SelectedFiles ?? string.Empty).Split(new[] { ',' }, StringSplitOptions.RemoveEmptyEntries))
                {
                    if (!int.TryParse(part.Trim(), out var index))
                    {
                        throw new TorryUserException(Lang.T("Sélection de fichiers invalide.", "Invalid file selection."));
                    }

                    indices.Add(index);
                }

                return m.StartWithSelectionAsync(request.Id, indices, request.DestinationId);
            });
        }

        public Task<object> Post(PauseTorryTask request) => Run(m => m.PauseAsync(request.Id));

        public Task<object> Post(ResumeTorryTask request) => Run(m => m.ResumeAsync(request.Id));

        public Task<object> Post(CancelTorryTask request) => Run(m => m.CancelAsync(request.Id));

        public Task<object> Post(DeleteTorryTask request) => Run(m => m.RemoveAsync(request.Id, request.DeleteFiles, request.Confirmation));

        public Task<object> Post(RefreshTorryLibrary request) => Run(m => Task.FromResult(m.RefreshLibraryNow()));

        public object Get(GetTorryLibraries request)
        {
            AssertAdministrator();
            return Manager().GetLibraries();
        }

        public async Task<object> Post(PrepareTorryLibraries request)
        {
            AssertAdministrator();
            PrepareLibrariesView view;
            try
            {
                view = await Manager().PrepareLibrariesAsync().ConfigureAwait(false);
            }
            catch (TorryUserException ex)
            {
                throw new ArgumentException(ex.Message);
            }

            Persist(view.Options);
            return view;
        }

        public object Get(GetTorryFiles request) => Guard(() => Files().List(request.Root, request.Path));

        public object Get(AnalyzeTorryFile request) => Guard(() => Files().Analyze(request.Root, request.Path));

        public object Post(MoveTorryFile request) =>
            Guard(() => Files().StartMove(request.SourceRoot, request.SourcePath, request.TargetRoot, request.TargetPath, request.NewName));

        public object Post(DeleteTorryFile request) => Guard(() => Files().StartDelete(request.Root, request.Path, request.Confirmation));

        public object Post(TrashTorryFile request) => Guard(() => Files().StartTrash(request.Root, request.Path));

        public object Get(GetTorryTrash request) => Guard(() => Files().GetTrash());

        public object Post(RestoreTorryTrash request) => Guard(() => Files().StartRestore(request.Id));

        public object Post(PurgeTorryTrash request) => Guard(() => Files().StartPurge(request.Id, request.Confirmation));

        public object Post(EmptyTorryTrash request) => Guard(() => Files().StartEmptyTrash(request.Confirmation));

        public object Post(CreateTorryFolder request) =>
            Guard(() => new FileEntryView { Name = request.Name, IsDirectory = true, Category = "folder", Path = Files().CreateFolder(request.Root, request.Path, request.Name) });

        public object Get(GetTorryFileOperations request) => Guard(() => Files().GetOperations());

        public object Post(StartTorryUpload request) => Guard(() => Uploads().Start(request.Root, request.Path, request.Name, request.Size));

        public Task<object> Post(AppendTorryUpload request) => GuardAsync(() => Uploads().AppendAsync(request.Id, request.Offset, request.RequestStream));

        public Task<object> Post(CompleteTorryUpload request) => GuardAsync(() => Uploads().CompleteAsync(request.Id));

        public object Post(CancelTorryUpload request) => Guard(() => Uploads().Cancel(request.Id));

        public object Get(GetTorrySettings request)
        {
            AssertAdministrator();
            return (Plugin.Instance?.Configuration ?? new PluginConfiguration()).ToOptions();
        }

        public async Task<object> Post(UpdateTorrySettings request)
        {
            AssertAdministrator();
            var options = new TorryOptions
            {
                IncompleteDirectory = request.IncompleteDirectory?.Trim(),
                CompletedDirectory = request.CompletedDirectory?.Trim(),
                ListenPort = request.ListenPort,
                EnableDht = request.EnableDht,
                EnablePortForwarding = request.EnablePortForwarding,
                MaxDownloadRateKiB = request.MaxDownloadRateKiB,
                MaxUploadRateKiB = request.MaxUploadRateKiB,
                MaxActiveDownloads = request.MaxActiveDownloads,
                MaxConnections = request.MaxConnections,
                SeedAfterDownload = request.SeedAfterDownload,
                SeedRatioLimit = request.SeedRatioLimit,
                SeedTimeLimitMinutes = request.SeedTimeLimitMinutes,
                AutoStartAfterMetadata = request.AutoStartAfterMetadata,
                RefreshLibraryOnComplete = request.RefreshLibraryOnComplete,
                TrashRetentionDays = request.TrashRetentionDays,
                Language = Lang.NormalizeSetting(request.Language),
                Destinations = ParseDestinations(request.DestinationsJson)
            };

            try
            {
                await Manager().UpdateOptionsAsync(options).ConfigureAwait(false);
            }
            catch (TorryUserException ex)
            {
                throw new ArgumentException(ex.Message);
            }

            return Persist(options);
        }

        /// <summary>Enregistre les réglages dans la configuration du plugin (fichier XML d'Emby).</summary>
        private static TorryOptions Persist(TorryOptions options)
        {
            var plugin = Plugin.Instance;
            plugin.Configuration.CopyFrom(options);
            Lang.Configure(options.Language);
            try
            {
                plugin.SaveConfiguration();
            }
            catch (Exception ex) when (ex is UnauthorizedAccessException || ex is System.IO.IOException)
            {
                // Cas typique : /config/plugins créé par Docker (propriétaire root) lors du montage de la DLL.
                throw new ArgumentException(Lang.T(
                    "Réglages appliqués jusqu'au prochain redémarrage, mais impossible de les enregistrer : "
                    + DiskErrors.Describe(ex) + " Vérifiez que le dossier /config/plugins appartient à l'utilisateur d'Emby (chown 1000:1000).",
                    "Settings applied until the next restart, but they could not be saved: "
                    + DiskErrors.Describe(ex) + " Check that the /config/plugins folder belongs to the Emby user (chown 1000:1000)."));
            }

            return plugin.Configuration.ToOptions();
        }

        private static List<DestinationFolder> ParseDestinations(string json)
        {
            if (string.IsNullOrWhiteSpace(json))
            {
                return new List<DestinationFolder>();
            }

            try
            {
                var list = System.Text.Json.JsonSerializer.Deserialize<List<DestinationFolder>>(json) ?? new List<DestinationFolder>();
                foreach (var d in list)
                {
                    d.Name = d.Name?.Trim();
                    d.Path = d.Path?.Trim();
                    if (string.IsNullOrEmpty(d.Id))
                    {
                        d.Id = Guid.NewGuid().ToString("N").Substring(0, 12);
                    }
                }

                return list;
            }
            catch (System.Text.Json.JsonException)
            {
                throw new ArgumentException(Lang.T("Liste des destinations illisible.", "Unreadable destination list."));
            }
        }

        private object Guard<T>(Func<T> action)
        {
            AssertAdministrator();
            try
            {
                return action();
            }
            catch (Exception ex) when (ex is FileOperationException || ex is UnsafePathException || ex is TorryUserException)
            {
                throw new ArgumentException(ex.Message);
            }
        }

        private async Task<object> GuardAsync<T>(Func<Task<T>> action)
        {
            AssertAdministrator();
            try
            {
                return await action().ConfigureAwait(false);
            }
            catch (Exception ex) when (ex is FileOperationException || ex is UnsafePathException || ex is TorryUserException)
            {
                throw new ArgumentException(ex.Message);
            }
        }

        private static FileUploadService Uploads()
        {
            return TorryEntryPoint.Uploads ?? throw new ArgumentException(Lang.T("Le moteur Torry n'est pas encore démarré.", "The Torry engine has not started yet."));
        }

        private static FileOperationsService Files()
        {
            return TorryEntryPoint.Files ?? throw new ArgumentException(Lang.T("Le moteur Torry n'est pas encore démarré.", "The Torry engine has not started yet."));
        }

        private async Task<object> Run<T>(Func<TorrentTaskManager, Task<T>> action)
        {
            AssertAdministrator();
            try
            {
                return await action(Manager()).ConfigureAwait(false);
            }
            catch (Exception ex) when (ex is TorryUserException || ex is FileOperationException || ex is UnsafePathException)
            {
                // Emby renvoie ArgumentException en HTTP 400 avec le message.
                throw new ArgumentException(ex.Message);
            }
        }

        private static TorrentTaskManager Manager()
        {
            return TorryEntryPoint.Manager ?? throw new ArgumentException(Lang.T("Le moteur Torry n'est pas encore démarré.", "The Torry engine has not started yet."));
        }

        /// <summary>
        /// Défense en profondeur : l'attribut [Authenticated(Roles = "admin")] fait déjà ce contrôle dans Emby.
        /// Les clés d'API serveur (créées par un administrateur) ne sont associées à aucun utilisateur : Emby les
        /// traite comme des accès administrateur, Torry fait de même.
        /// </summary>
        private void AssertAdministrator()
        {
            var info = _authorizationContext.GetAuthorizationInfo(Request);
            DetectLanguage();
            if (info?.User != null && !info.User.Policy.IsAdministrator)
            {
                throw new SecurityException(Lang.T("Réservé aux administrateurs.", "Administrators only."));
            }
        }

        /// <summary>
        /// Réglage « auto » : le client web d'Emby ajoute à chaque requête la langue de son interface
        /// (paramètre X-Emby-Language). Torry la retient comme langue détectée et l'enregistre quand elle change,
        /// pour que les messages produits en arrière-plan restent dans la bonne langue après un redémarrage.
        /// </summary>
        private void DetectLanguage()
        {
            string culture = null;
            try
            {
                culture = Request?.QueryString?["X-Emby-Language"];
                if (string.IsNullOrEmpty(culture))
                {
                    culture = Request?.Headers?["X-Emby-Language"];
                }
            }
            catch
            {
                // Requête sans paramètres : on garde la langue connue.
            }

            if (!Lang.Detect(culture) || Lang.Setting != Lang.Auto)
            {
                return;
            }

            var plugin = Plugin.Instance;
            if (plugin == null)
            {
                return;
            }

            plugin.Configuration.DetectedLanguage = Lang.Detected;
            try
            {
                plugin.SaveConfiguration();
            }
            catch (Exception ex) when (ex is UnauthorizedAccessException || ex is System.IO.IOException)
            {
                // Simple confort : sans enregistrement, la langue sera redétectée à la prochaine visite.
            }
        }
    }
}
