using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using PetitOurs.Torry.Files;

namespace PetitOurs.Torry.Core
{
    /// <summary>Réglages utilisés par le moteur (indépendants d'Emby).</summary>
    public sealed class TorryOptions
    {
        public string IncompleteDirectory { get; set; } = "/downloads/incomplete";

        public string CompletedDirectory { get; set; } = "/downloads/complete";

        /// <summary>Port d'écoute BitTorrent (TCP pour les pairs, UDP pour le DHT).</summary>
        public int ListenPort { get; set; } = 6881;

        public bool EnableDht { get; set; } = true;

        /// <summary>UPnP / NAT-PMP. Inutile en réseau Docker « bridge » : désactivé par défaut.</summary>
        public bool EnablePortForwarding { get; set; }

        /// <summary>0 = illimité.</summary>
        public int MaxDownloadRateKiB { get; set; }

        /// <summary>0 = illimité.</summary>
        public int MaxUploadRateKiB { get; set; }

        public int MaxActiveDownloads { get; set; } = 3;

        public int MaxConnections { get; set; } = 150;

        public bool SeedAfterDownload { get; set; } = true;

        /// <summary>Arrêt du partage quand envoyé / taille atteint ce ratio. 0 = pas de limite de ratio.</summary>
        public double SeedRatioLimit { get; set; } = 1.0;

        /// <summary>Arrêt du partage après cette durée cumulée. 0 = pas de limite de durée.</summary>
        public int SeedTimeLimitMinutes { get; set; } = 1440;

        /// <summary>Démarre automatiquement avec tous les fichiers sélectionnés dès que les métadonnées sont connues.</summary>
        public bool AutoStartAfterMetadata { get; set; }

        public bool RefreshLibraryOnComplete { get; set; } = true;

        /// <summary>Durée de conservation des éléments mis à la corbeille (jours). 0 = jamais vidée automatiquement.</summary>
        public int TrashRetentionDays { get; set; } = 30;

        /// <summary>Dossiers de destination par type de contenu (bibliothèques Emby). Vide = tout va dans « terminés ».</summary>
        public List<DestinationFolder> Destinations { get; set; } = new List<DestinationFolder>();

        /// <summary>Langue de l'interface : « auto » (celle de l'interface Emby), « fr » ou « en ».</summary>
        public string Language { get; set; } = Lang.Auto;

        public const int MaxDestinations = 30;

        public TorryOptions Clone()
        {
            var copy = (TorryOptions)MemberwiseClone();
            copy.Destinations = (Destinations ?? new List<DestinationFolder>()).Select(d => d.Clone()).ToList();
            return copy;
        }

        public DestinationFolder FindDestination(string id) =>
            string.IsNullOrEmpty(id) ? null : (Destinations ?? new List<DestinationFolder>()).FirstOrDefault(d => string.Equals(d.Id, id, StringComparison.Ordinal));

        public List<string> Validate()
        {
            var errors = new List<string>(PathGuard.ValidateFolderConfiguration(IncompleteDirectory, CompletedDirectory));
            if (ListenPort < 1024 || ListenPort > 65535)
            {
                errors.Add(Lang.T("Le port BitTorrent doit être compris entre 1024 et 65535.", "The BitTorrent port must be between 1024 and 65535."));
            }

            if (MaxDownloadRateKiB < 0 || MaxUploadRateKiB < 0)
            {
                errors.Add(Lang.T("Les limites de débit ne peuvent pas être négatives (0 = illimité).", "Rate limits cannot be negative (0 = unlimited)."));
            }

            if (MaxDownloadRateKiB > 2_000_000 || MaxUploadRateKiB > 2_000_000)
            {
                errors.Add(Lang.T("Limite de débit trop élevée (2 000 000 Kio/s maximum).", "Rate limit too high (2,000,000 KiB/s maximum)."));
            }

            if (MaxActiveDownloads < 1 || MaxActiveDownloads > 20)
            {
                errors.Add(Lang.T("Le nombre de téléchargements simultanés doit être compris entre 1 et 20.", "The number of simultaneous downloads must be between 1 and 20."));
            }

            if (MaxConnections < 10 || MaxConnections > 1000)
            {
                errors.Add(Lang.T("Le nombre maximal de connexions doit être compris entre 10 et 1000.", "The maximum number of connections must be between 10 and 1000."));
            }

            if (SeedRatioLimit < 0 || SeedRatioLimit > 100)
            {
                errors.Add(Lang.T("Le ratio de partage doit être compris entre 0 et 100 (0 = sans limite).", "The seed ratio must be between 0 and 100 (0 = no limit)."));
            }

            if (SeedTimeLimitMinutes < 0 || SeedTimeLimitMinutes > 525600)
            {
                errors.Add(Lang.T("La durée de partage doit être comprise entre 0 et 525 600 minutes (0 = sans limite).", "The seeding time must be between 0 and 525,600 minutes (0 = no limit)."));
            }

            if (TrashRetentionDays < 0 || TrashRetentionDays > 3650)
            {
                errors.Add(Lang.T("La durée de conservation de la corbeille doit être comprise entre 0 et 3650 jours (0 = jamais vidée automatiquement).", "The trash retention period must be between 0 and 3650 days (0 = never emptied automatically)."));
            }

            errors.AddRange(ValidateDestinations());
            return errors;
        }

        private IEnumerable<string> ValidateDestinations()
        {
            var list = Destinations ?? new List<DestinationFolder>();
            if (list.Count > MaxDestinations)
            {
                yield return Lang.T("Trop de dossiers de destination (" + MaxDestinations + " maximum).", "Too many destination folders (" + MaxDestinations + " maximum).");
                yield break;
            }

            var ids = new HashSet<string>(StringComparer.Ordinal);
            var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var d in list)
            {
                var label = string.IsNullOrWhiteSpace(d?.Name) ? Lang.T("(sans nom)", "(unnamed)") : d.Name.Trim();
                if (d == null || string.IsNullOrWhiteSpace(d.Name))
                {
                    yield return Lang.T("Chaque dossier de destination doit avoir un nom.", "Every destination folder must have a name.");
                    continue;
                }

                if (d.Name.Trim().Length > 60)
                {
                    yield return Lang.T("Destination « " + label + " » : nom trop long (60 caractères maximum).", "Destination “" + label + "”: name too long (60 characters maximum).");
                }

                if (!names.Add(d.Name.Trim()))
                {
                    yield return Lang.T("Deux dossiers de destination portent le nom « " + label + " ».", "Two destination folders are named “" + label + "”.");
                }

                if (string.IsNullOrEmpty(d.Id) || d.Id.Length > 32 || !d.Id.All(c => (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')) || !ids.Add(d.Id))
                {
                    yield return Lang.T("Destination « " + label + " » : identifiant invalide.", "Destination “" + label + "”: invalid identifier.");
                }

                if (!MediaTypes.IsKnownContentType(d.ContentType))
                {
                    yield return Lang.T("Destination « " + label + " » : type de contenu inconnu.", "Destination “" + label + "”: unknown content type.");
                }

                if (string.IsNullOrWhiteSpace(d.Path) || !System.IO.Path.IsPathFullyQualified(d.Path))
                {
                    yield return Lang.T("Destination « " + label + " » : le chemin doit être absolu.", "Destination “" + label + "”: the path must be absolute.");
                    continue;
                }

                var path = PathGuard.NormalizeDirectory(d.Path);
                if (System.IO.Path.GetPathRoot(path) == path)
                {
                    yield return Lang.T("Destination « " + label + " » : la racine du système de fichiers est interdite.", "Destination “" + label + "”: the file system root is not allowed.");
                }

                if (!string.IsNullOrWhiteSpace(IncompleteDirectory) && System.IO.Path.IsPathFullyQualified(IncompleteDirectory)
                    && (PathGuard.IsSameOrInside(path, IncompleteDirectory) || PathGuard.IsSameOrInside(IncompleteDirectory, path)))
                {
                    yield return Lang.T("Destination « " + label + " » : elle ne doit ni contenir le dossier « en cours », ni s'y trouver.", "Destination “" + label + "”: it must neither contain the “incomplete” folder nor be inside it.");
                }
            }
        }
    }
}
