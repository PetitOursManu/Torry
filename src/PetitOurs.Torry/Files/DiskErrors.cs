using System;
using System.IO;
using System.Net.Sockets;
using PetitOurs.Torry.Core;

namespace PetitOurs.Torry.Files
{
    /// <summary>Traduit les exceptions techniques en messages clairs (sans chemin sensible ni URL de tracker).</summary>
    public static class DiskErrors
    {
        // errno Linux / codes Windows correspondants.
        private const int ENOSPC = 28;
        private const int EDQUOT = 122;
        private const int ERROR_DISK_FULL = 112;
        private const int ERROR_HANDLE_DISK_FULL = 39;
        private const int EROFS = 30;

        public static bool IsDiskFull(Exception ex)
        {
            for (var e = ex; e != null; e = e.InnerException)
            {
                if (e is IOException io)
                {
                    var code = io.HResult & 0xFFFF;
                    if (code == ENOSPC || code == EDQUOT || code == ERROR_DISK_FULL || code == ERROR_HANDLE_DISK_FULL)
                    {
                        return true;
                    }

                    var message = io.Message ?? string.Empty;
                    if (message.IndexOf("No space left", StringComparison.OrdinalIgnoreCase) >= 0
                        || message.IndexOf("Disk quota", StringComparison.OrdinalIgnoreCase) >= 0
                        || message.IndexOf("not enough space", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        return true;
                    }
                }
            }

            return false;
        }

        public static string Describe(Exception ex)
        {
            if (ex == null)
            {
                return Lang.T("Erreur inconnue.", "Unknown error.");
            }

            if (IsDiskFull(ex))
            {
                return Lang.T("Disque plein : libérez de l'espace puis reprenez le téléchargement.", "Disk full: free up some space, then resume the download.");
            }

            for (var e = ex; e != null; e = e.InnerException)
            {
                switch (e)
                {
                    case UnsafePathException unsafePath:
                        return unsafePath.Message;
                    case UnauthorizedAccessException _:
                        return Lang.T("Permissions insuffisantes : le processus Emby ne peut pas écrire dans le dossier de téléchargement.", "Insufficient permissions: the Emby process cannot write to the download folder.");
                    case IOException io when ((io.HResult & 0xFFFF) == EROFS || (io.Message ?? string.Empty).IndexOf("Read-only file system", StringComparison.OrdinalIgnoreCase) >= 0):
                        return Lang.T("Système de fichiers en lecture seule : vérifiez le montage du volume Docker.", "Read-only file system: check how the Docker volume is mounted.");
                    case PathTooLongException _:
                        return Lang.T("Chemin de fichier trop long pour le système de fichiers.", "File path too long for the file system.");
                    case DirectoryNotFoundException _:
                        return Lang.T("Dossier introuvable : vérifiez que le volume Docker est bien monté.", "Folder not found: check that the Docker volume is mounted.");
                    case SocketException socket when socket.SocketErrorCode == SocketError.AddressAlreadyInUse:
                        return Lang.T("Le port BitTorrent est déjà utilisé par un autre programme.", "The BitTorrent port is already in use by another program.");
                    case SocketException _:
                        return Lang.T("Erreur réseau : " + ((SocketException)e).SocketErrorCode + ".", "Network error: " + ((SocketException)e).SocketErrorCode + ".");
                }
            }

            if (ex is IOException)
            {
                return Lang.T("Erreur d'entrée/sortie disque : ", "Disk I/O error: ") + SafeMessage(ex.Message);
            }

            return SafeMessage(ex.Message);
        }

        /// <summary>Évite de recopier d'éventuelles URL (trackers privés avec passkey) dans un message affiché ou journalisé.</summary>
        public static string SafeMessage(string message)
        {
            if (string.IsNullOrEmpty(message))
            {
                return Lang.T("Erreur inconnue.", "Unknown error.");
            }

            var redacted = System.Text.RegularExpressions.Regex.Replace(message, @"(?i)\b(https?|udp|wss?|magnet):[^\s'""]+", Lang.T("[adresse masquée]", "[address hidden]"));
            return redacted.Length > 300 ? redacted.Substring(0, 300) + "…" : redacted;
        }
    }
}
