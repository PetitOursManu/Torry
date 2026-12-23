using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using PetitOurs.Torry.Core;
using PetitOurs.Torry.Engine;
using PetitOurs.Torry.Files;
using Xunit;

namespace PetitOurs.Torry.Tests
{
    public class FileUploadTests : IDisposable
    {
        private readonly string _dir;
        private readonly BrowseRoot _root;
        private readonly FileUploadService _uploads;

        public FileUploadTests()
        {
            _dir = TestSupport.NewTempDir("torry-upload");
            Directory.CreateDirectory(Path.Combine(_dir, "Films"));
            _root = new BrowseRoot { Id = "films", Name = "Films", Path = _dir };
            _uploads = new FileUploadService(() => new List<BrowseRoot> { _root }, null, null);
        }

        public void Dispose()
        {
            _uploads.Dispose();
            TestSupport.TryDelete(_dir);
        }

        private static byte[] Bytes(int length, int seed)
        {
            var data = new byte[length];
            new Random(seed).NextBytes(data);
            return data;
        }

        private string UploadFolder => Path.Combine(_dir, FileBrowser.UploadFolderName);

        private async Task<UploadView> UploadAsync(string folder, string name, byte[] data, int chunk)
        {
            var session = _uploads.Start("films", folder, name, data.Length);
            for (var offset = 0; offset < data.Length; offset += chunk)
            {
                var length = Math.Min(chunk, data.Length - offset);
                var view = await _uploads.AppendAsync(session.Id, offset, new MemoryStream(data, offset, length));
                Assert.Equal(offset + length, view.Received);
            }

            return await _uploads.CompleteAsync(session.Id);
        }

        [Fact]
        public async Task Uploads_in_chunks_then_moves_the_file_into_the_folder()
        {
            var data = Bytes(300_000, 1);
            var session = _uploads.Start("films", "Films", "film.mkv", data.Length);
            Assert.Equal(FileUploadService.ChunkSize, session.ChunkSize);

            // Pendant l'envoi, rien n'apparaît dans le dossier de destination (la bibliothèque ne voit pas de fichier partiel).
            await _uploads.AppendAsync(session.Id, 0, new MemoryStream(data, 0, 100_000));
            Assert.Empty(Directory.GetFiles(Path.Combine(_dir, "Films")));
            Assert.Single(Directory.GetFiles(UploadFolder));

            await _uploads.AppendAsync(session.Id, 100_000, new MemoryStream(data, 100_000, 200_000));
            var done = await _uploads.CompleteAsync(session.Id);

            Assert.True(done.Completed);
            Assert.Equal("film.mkv", done.Name);
            Assert.Equal("Films/film.mkv", done.Path);
            Assert.Equal(data, File.ReadAllBytes(Path.Combine(_dir, "Films", "film.mkv")));
            Assert.False(Directory.Exists(UploadFolder));
            Assert.Equal(0, _uploads.ActiveCount);
        }

        [Fact]
        public async Task Empty_files_can_be_uploaded()
        {
            var done = await UploadAsync(string.Empty, "vide.txt", new byte[0], 10);
            Assert.Equal("vide.txt", done.Path);
            Assert.Equal(0, new FileInfo(Path.Combine(_dir, "vide.txt")).Length);
        }

        [Fact]
        public async Task Never_overwrites_an_existing_file()
        {
            var original = Path.Combine(_dir, "Films", "film.mkv");
            File.WriteAllText(original, "original");

            var done = await UploadAsync("Films", "film.mkv", Bytes(1000, 2), 400);

            Assert.Equal("film (2).mkv", done.Name);
            Assert.Contains("film (2).mkv", done.Message);
            Assert.Equal("original", File.ReadAllText(original));
            Assert.Equal(1000, new FileInfo(Path.Combine(_dir, "Films", "film (2).mkv")).Length);
        }

        [Fact]
        public async Task A_chunk_sent_again_replaces_what_follows_its_position()
        {
            var data = Bytes(2000, 3);
            var session = _uploads.Start("films", "Films", "a.bin", data.Length);
            await _uploads.AppendAsync(session.Id, 0, new MemoryStream(Bytes(1000, 99)));
            await _uploads.AppendAsync(session.Id, 1000, new MemoryStream(data, 1000, 1000));

            // Nouvel essai depuis le début (réponse perdue côté navigateur, par exemple).
            await _uploads.AppendAsync(session.Id, 0, new MemoryStream(data, 0, 1000));
            await Assert.ThrowsAsync<FileOperationException>(() => _uploads.CompleteAsync(session.Id));
            await _uploads.AppendAsync(session.Id, 1000, new MemoryStream(data, 1000, 1000));
            await _uploads.CompleteAsync(session.Id);

            Assert.Equal(data, File.ReadAllBytes(Path.Combine(_dir, "Films", "a.bin")));
        }

        [Fact]
        public async Task Rejects_gaps_and_data_beyond_the_announced_size()
        {
            var session = _uploads.Start("films", "Films", "b.bin", 1000);
            await Assert.ThrowsAsync<FileOperationException>(() => _uploads.AppendAsync(session.Id, 10, new MemoryStream(new byte[10])));
            await Assert.ThrowsAsync<FileOperationException>(() => _uploads.AppendAsync(session.Id, -1, new MemoryStream(new byte[10])));

            await _uploads.AppendAsync(session.Id, 0, new MemoryStream(new byte[600]));
            var tooMuch = await Assert.ThrowsAsync<FileOperationException>(() => _uploads.AppendAsync(session.Id, 600, new MemoryStream(new byte[500])));
            Assert.True(tooMuch.Message.Contains("taille annoncée") || tooMuch.Message.Contains("larger than announced"), tooMuch.Message);

            // Le morceau refusé est retiré : l'envoi reprend à la même position.
            Assert.Equal(600, new FileInfo(Directory.GetFiles(UploadFolder).Single()).Length);
            var view = await _uploads.AppendAsync(session.Id, 600, new MemoryStream(new byte[400]));
            Assert.Equal(1000, view.Received);
        }

        [Fact]
        public async Task Rejects_chunks_larger_than_the_limit()
        {
            var session = _uploads.Start("films", "Films", "c.bin", FileUploadService.ChunkSize * 2L);
            var error = await Assert.ThrowsAsync<FileOperationException>(() =>
                _uploads.AppendAsync(session.Id, 0, new MemoryStream(new byte[FileUploadService.ChunkSize + 1])));
            Assert.True(error.Message.Contains("trop gros") || error.Message.Contains("too large"), error.Message);
            Assert.Equal(0, new FileInfo(Directory.GetFiles(UploadFolder).Single()).Length);
        }

        [Fact]
        public async Task Cancel_deletes_the_partial_file()
        {
            var session = _uploads.Start("films", "Films", "d.bin", 1000);
            await _uploads.AppendAsync(session.Id, 0, new MemoryStream(new byte[500]));

            _uploads.Cancel(session.Id);

            Assert.False(Directory.Exists(UploadFolder));
            Assert.Empty(Directory.GetFiles(Path.Combine(_dir, "Films")));
            Assert.Equal(0, _uploads.ActiveCount);
            await Assert.ThrowsAsync<FileOperationException>(() => _uploads.AppendAsync(session.Id, 500, new MemoryStream(new byte[500])));
            _uploads.Cancel(session.Id); // deux fois : sans erreur
        }

        [Theory]
        [InlineData("Films", "../evil.txt")]
        [InlineData("Films", "a/b.txt")]
        [InlineData("Films", "")]
        [InlineData("Films", ".torry-envois")]
        [InlineData("", ".torry-corbeille")]
        [InlineData("..", "x.txt")]
        [InlineData(".torry-envois", "x.txt")]
        [InlineData(".torry-corbeille", "x.txt")]
        [InlineData("Absent", "x.txt")]
        public void Rejects_unsafe_names_and_folders(string folder, string name)
        {
            var error = Record.Exception(() => _uploads.Start("films", folder, name, 10));
            Assert.True(error is FileOperationException || error is UnsafePathException, error?.GetType().Name ?? "aucune exception");
            Assert.Equal(0, _uploads.ActiveCount);
        }

        [Fact]
        public async Task Rejects_unknown_roots_and_ids()
        {
            Assert.Throws<FileOperationException>(() => _uploads.Start("inconnu", string.Empty, "x.txt", 10));
            Assert.Throws<FileOperationException>(() => _uploads.Start("films", string.Empty, "x.txt", -1));
            await Assert.ThrowsAsync<FileOperationException>(() => _uploads.AppendAsync("../../etc", 0, new MemoryStream()));
            await Assert.ThrowsAsync<FileOperationException>(() => _uploads.CompleteAsync(new string('a', 32)));
        }

        [Fact]
        public void Upload_folder_is_hidden_and_unreachable_from_the_explorer()
        {
            _uploads.Start("films", "Films", "e.bin", 10);
            Assert.True(Directory.Exists(UploadFolder));

            var listing = FileBrowser.List(_root, string.Empty);
            Assert.DoesNotContain(listing.Entries, e => e.Name == FileBrowser.UploadFolderName);
            Assert.Throws<UnsafePathException>(() => FileBrowser.List(_root, FileBrowser.UploadFolderName));
            Assert.Throws<FileOperationException>(() => FileBrowser.CreateFolder(_root, string.Empty, FileBrowser.UploadFolderName));
        }

        [Fact]
        public void Clean_up_removes_orphaned_partial_files_but_keeps_active_ones()
        {
            var active = _uploads.Start("films", "Films", "f.bin", 10);
            var orphan = Path.Combine(UploadFolder, new string('b', 32) + ".part");
            File.WriteAllText(orphan, "reste d'un envoi interrompu");
            File.SetLastWriteTimeUtc(orphan, DateTime.UtcNow.AddHours(-2));
            File.SetLastWriteTimeUtc(Path.Combine(UploadFolder, active.Id + ".part"), DateTime.UtcNow.AddHours(-2));

            _uploads.CleanUp();

            Assert.False(File.Exists(orphan));
            Assert.True(File.Exists(Path.Combine(UploadFolder, active.Id + ".part")));
            Assert.Equal(1, _uploads.ActiveCount);
        }
    }
}
