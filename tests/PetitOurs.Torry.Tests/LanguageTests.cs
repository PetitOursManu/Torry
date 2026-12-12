using System;
using System.IO;
using PetitOurs.Torry.Core;
using PetitOurs.Torry.Files;
using Xunit;

namespace PetitOurs.Torry.Tests
{
    /// <summary>
    /// Version anglaise. Ces tests ne modifient jamais la langue globale (les autres tests, exécutés en parallèle,
    /// vérifient des messages français) : ils utilisent Lang.Use, limité au flux d'exécution du test.
    /// </summary>
    public class LanguageTests
    {
        [Theory]
        [InlineData("fr", "fr")]
        [InlineData("fr-FR", "fr")]
        [InlineData("FR-ca", "fr")]
        [InlineData("fr_BE", "fr")]
        [InlineData("en-us", "en")]
        [InlineData("en-GB", "en")]
        [InlineData("de", "en")]
        [InlineData("pt-BR", "en")]
        [InlineData("fy", "en")]
        [InlineData("", null)]
        [InlineData(null, null)]
        public void Culture_maps_to_french_or_english(string culture, string expected)
        {
            Assert.Equal(expected, Lang.FromCulture(culture));
        }

        [Theory]
        [InlineData("fr", "fr")]
        [InlineData(" EN ", "en")]
        [InlineData("auto", "auto")]
        [InlineData("de", "auto")]
        [InlineData(null, "auto")]
        public void Setting_is_normalized(string value, string expected)
        {
            Assert.Equal(expected, Lang.NormalizeSetting(value));
        }

        [Fact]
        public void Messages_follow_the_language()
        {
            using (Lang.Use("en"))
            {
                Assert.Equal("Movies", MediaTypes.Label(MediaTypes.Movies));
                Assert.Equal("Mixed Content", MediaTypes.Label("unknown"));
                Assert.Contains("Disk full", DiskErrors.Describe(new IOException("No space left on device")));
                var options = new TorryOptions { ListenPort = 80 };
                Assert.Contains(options.Validate(), e => e.Contains("BitTorrent port must be between"));
            }

            using (Lang.Use("fr"))
            {
                Assert.Equal("Films", MediaTypes.Label(MediaTypes.Movies));
                Assert.Contains("Disque plein", DiskErrors.Describe(new IOException("No space left on device")));
            }
        }

        [Fact]
        public void Delete_confirmation_accepts_both_languages()
        {
            FileBrowser.RequireDeleteConfirmation("SUPPRIMER");
            FileBrowser.RequireDeleteConfirmation(" DELETE ");
            Assert.Throws<FileOperationException>(() => FileBrowser.RequireDeleteConfirmation("oui"));
            Assert.Throws<FileOperationException>(() => FileBrowser.RequireDeleteConfirmation("delete"));
            Assert.Throws<FileOperationException>(() => FileBrowser.RequireDeleteConfirmation(null));

            using (Lang.Use("en"))
            {
                var ex = Assert.Throws<FileOperationException>(() => FileBrowser.RequireDeleteConfirmation("yes"));
                Assert.Contains("DELETE", ex.Message);
            }
        }

        [Fact]
        public void Language_setting_survives_the_plugin_configuration()
        {
            var configuration = new PluginConfiguration();
            Assert.Equal(Lang.Auto, configuration.ToOptions().Language);

            configuration.CopyFrom(new TorryOptions { Language = "en" });
            Assert.Equal("en", configuration.Language);
            Assert.Equal("en", configuration.ToOptions().Language);

            configuration.Language = "klingon";
            Assert.Equal(Lang.Auto, configuration.ToOptions().Language);
        }
    }
}
