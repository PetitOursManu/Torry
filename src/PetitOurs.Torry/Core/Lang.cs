using System;
using System.Threading;

namespace PetitOurs.Torry.Core
{
    /// <summary>
    /// Langue des textes produits par le serveur : français (langue d'origine) ou anglais.
    /// Réglage « auto » : on suit la langue de l'interface Emby, que la page Torry transmet à chaque requête ;
    /// hors requête (tâches de fond, redémarrage), on garde la dernière langue connue.
    /// La langue est globale au serveur : le statut et les messages des tâches sont calculés hors requête et
    /// partagés entre les administrateurs.
    /// </summary>
    public static class Lang
    {
        public const string Auto = "auto";
        public const string French = "fr";
        public const string English = "en";

        private static readonly AsyncLocal<string> Scoped = new AsyncLocal<string>();
        private static volatile string _setting = Auto;
        private static volatile string _detected = French;
        private static int _version;

        /// <summary>Langue effective : « fr » ou « en ».</summary>
        public static string Current => Scoped.Value ?? Global;

        private static string Global => _setting == Auto ? _detected : _setting;

        /// <summary>Réglage choisi : « auto », « fr » ou « en ».</summary>
        public static string Setting => _setting;

        /// <summary>Dernière langue détectée, utilisée quand le réglage vaut « auto ».</summary>
        public static string Detected => _detected;

        /// <summary>Incrémenté à chaque changement de langue effective : sert à rafraîchir les textes mis en cache.</summary>
        public static int Version => Volatile.Read(ref _version);

        /// <summary>Renvoie le texte dans la langue courante.</summary>
        public static string T(string french, string english) => Current == English ? english : french;

        /// <summary>Ramène une valeur de réglage quelconque à « auto », « fr » ou « en ».</summary>
        public static string NormalizeSetting(string value)
        {
            var normalized = (value ?? string.Empty).Trim().ToLowerInvariant();
            return normalized == French || normalized == English ? normalized : Auto;
        }

        /// <summary>
        /// Langue d'affichage pour une culture (« fr-FR », « en-us », « de »…) : français pour les cultures
        /// françaises, anglais pour toutes les autres. Null si la culture est vide.
        /// </summary>
        public static string FromCulture(string culture)
        {
            var normalized = (culture ?? string.Empty).Trim().ToLowerInvariant();
            if (normalized.Length == 0)
            {
                return null;
            }

            var isFrench = normalized == French
                || normalized.StartsWith(French + "-", StringComparison.Ordinal)
                || normalized.StartsWith(French + "_", StringComparison.Ordinal);
            return isFrench ? French : English;
        }

        /// <summary>Applique le réglage de langue. Renvoie vrai si la langue effective a changé.</summary>
        public static bool Configure(string setting)
        {
            var before = Global;
            _setting = NormalizeSetting(setting);
            return Changed(before);
        }

        /// <summary>
        /// Retient la langue détectée (culture de l'interface Emby). Sans effet visible tant que le réglage n'est
        /// pas « auto ». Renvoie vrai si la langue effective a changé.
        /// </summary>
        public static bool Detect(string culture)
        {
            var language = FromCulture(culture);
            if (language == null)
            {
                return false;
            }

            var before = Global;
            _detected = language;
            return Changed(before);
        }

        /// <summary>Force la langue pour le flux d'exécution courant (tests).</summary>
        internal static IDisposable Use(string language)
        {
            var previous = Scoped.Value;
            Scoped.Value = FromCulture(language);
            return new Scope(previous);
        }

        private static bool Changed(string before)
        {
            if (Global == before)
            {
                return false;
            }

            Interlocked.Increment(ref _version);
            return true;
        }

        private sealed class Scope : IDisposable
        {
            private readonly string _previous;

            public Scope(string previous)
            {
                _previous = previous;
            }

            public void Dispose() => Scoped.Value = _previous;
        }
    }
}
