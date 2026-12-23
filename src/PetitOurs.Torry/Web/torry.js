define(['baseView', 'loading', 'globalize', 'emby-scroller'], function (BaseView, loading, globalize) {
    'use strict';

    // Torry for Emby — page d'administration (navigateur uniquement).
    // Toutes les chaînes issues des torrents sont échappées avant affichage.

    var POLL_MS = 2000;

    // ---- langue (français ou anglais)
    // Réglage « auto » : langue de l'interface Emby. Le serveur renvoie la langue effective dans chaque statut.

    var lang = 'fr';

    function L(fr, en) {
        return lang === 'en' ? en : fr;
    }

    function locale() {
        return lang === 'en' ? 'en-US' : 'fr-FR';
    }

    // Mot à saisir pour confirmer une suppression définitive (le serveur accepte les deux).
    function confirmWord() {
        return L('SUPPRIMER', 'DELETE');
    }

    function languageOf(culture) {
        return String(culture || '').toLowerCase().indexOf('fr') === 0 ? 'fr' : 'en';
    }

    function embyCulture() {
        try {
            var g = (globalize && globalize.default) || globalize;
            return g && g.getCurrentLocale ? g.getCurrentLocale() : null;
        } catch (e) {
            return null;
        }
    }

    // Textes fixes de la page (torry.html, rédigée en français) et leur traduction anglaise.
    var STATIC_EN = {
        'Téléchargements BitTorrent sur le serveur Emby': 'BitTorrent downloads on the Emby server',
        'Téléchargements': 'Downloads',
        'Fichiers': 'Files',
        'Réglages': 'Settings',
        'Ajouter un lien magnet': 'Add a magnet link',
        'Ajouter': 'Add',
        'ou': 'or',
        'Importer un fichier .torrent': 'Import a .torrent file',
        'Analyse tout de suite le dossier des téléchargements terminés. Sinon, Emby le fait automatiquement environ 90 secondes après chaque téléchargement.':
            'Scans the completed downloads folder right away. Otherwise Emby does it automatically about 90 seconds after each download.',
        'Actualiser la bibliothèque': 'Refresh library',
        'Dossier': 'Folder',
        'Nouveau dossier': 'New folder',
        'Corbeille': 'Trash',
        'Actualiser': 'Refresh',
        "Remonter d'un niveau": 'Up one level',
        'Dossier parent': 'Parent folder',
        'Emplacement :': 'Location:',
        'Tout sélectionner': 'Select all',
        'Désélectionner': 'Clear selection',
        'Déplacer la sélection…': 'Move selection…',
        'Supprimer…': 'Delete…',
        'Retour aux fichiers': 'Back to files',
        'Vider la corbeille…': 'Empty trash…',
        'Seuls le dossier des téléchargements terminés et les dossiers de destination (onglet Réglages) sont accessibles. Les fichiers en cours de partage peuvent être déplacés : leur partage est alors arrêté.':
            'Only the completed downloads folder and the destination folders (Settings tab) are accessible. Files being seeded can be moved: seeding then stops.',
        'Déplacements': 'Moves',
        'Envoyer des fichiers': 'Upload files',
        'Copie des fichiers de votre ordinateur dans le dossier affiché. Vous pouvez aussi les glisser sur la liste.':
            'Copies files from your computer into the folder shown. You can also drag them onto the list.',
        "« Envoyer des fichiers » copie des fichiers de votre ordinateur dans le dossier affiché (ou glissez-les sur la liste). Ils n'apparaissent qu'une fois l'envoi terminé, et rien n'est jamais écrasé.":
            '“Upload files” copies files from your computer into the folder shown (or drag them onto the list). They only appear once the upload is finished, and nothing is ever overwritten.',
        'Aucun déplacement récent.': 'No recent moves.',
        'Langue': 'Language',
        "Langue de l'interface": 'Interface language',
        "Automatique (langue d'Emby)": 'Automatic (Emby language)',
        "En automatique, Torry suit la langue d'affichage choisie dans Emby.": 'In automatic mode, Torry follows the display language chosen in Emby.',
        'Dossiers': 'Folders',
        'Téléchargements en cours': 'Incomplete downloads',
        'Chemin vu par le conteneur Emby. Ne doit pas être dans une bibliothèque.': 'Path as seen by the Emby container. Must not be inside a library.',
        'Téléchargements terminés': 'Completed downloads',
        'Ajoutez ce dossier (ou un parent) à une bibliothèque Emby. Idéalement sur le même volume que le dossier « en cours » : le déplacement final est alors instantané.':
            'Add this folder (or a parent) to an Emby library. Ideally on the same volume as the “incomplete” folder: the final move is then instant.',
        'Réseau': 'Network',
        "Port d'écoute BitTorrent (TCP + UDP)": 'BitTorrent listening port (TCP + UDP)',
        "Distinct du port web d'Emby (8096). À publier dans Docker et à ouvrir sur le pare-feu.": "Separate from Emby's web port (8096). Publish it in Docker and open it in the firewall.",
        'Connexions maximales': 'Maximum connections',
        'Activer le DHT (recommandé pour les liens magnet publics)': 'Enable DHT (recommended for public magnet links)',
        'Redirection de port automatique UPnP / NAT-PMP (inutile en réseau Docker « bridge »)': 'Automatic UPnP / NAT-PMP port forwarding (useless on a Docker “bridge” network)',
        'Limites': 'Limits',
        'Débit descendant max (Kio/s, 0 = illimité)': 'Max download rate (KiB/s, 0 = unlimited)',
        'Débit montant max (Kio/s, 0 = illimité)': 'Max upload rate (KiB/s, 0 = unlimited)',
        'Téléchargements simultanés': 'Simultaneous downloads',
        'Partage après téléchargement': 'Seeding after download',
        'Continuer à partager une fois le téléchargement terminé': 'Keep seeding once the download is complete',
        'Arrêter au ratio (0 = sans limite)': 'Stop at ratio (0 = no limit)',
        'Arrêter après (minutes, 0 = sans limite)': 'Stop after (minutes, 0 = no limit)',
        "Le partage s'arrête dès que l'une des limites est atteinte. Si les deux valent 0, il continue jusqu'à arrêt manuel.":
            'Seeding stops as soon as one of the limits is reached. If both are 0, it continues until stopped manually.',
        'Dossiers de destination': 'Destination folders',
        "Un dossier par type de contenu Emby (Films, Séries, Musique…). Au choix des fichiers, Torry propose la destination adaptée ; l'onglet Fichiers permet ensuite de déplacer. Chemins vus par le conteneur Emby. Pour des déplacements instantanés, placez-les sur le même volume Docker que le dossier « en cours ».":
            'One folder per Emby content type (Movies, TV Shows, Music…). When you choose the files, Torry suggests the right destination; the Files tab lets you move things afterwards. Paths as seen by the Emby container. For instant moves, put them on the same Docker volume as the “incomplete” folder.',
        'Préparer les bibliothèques automatiquement': 'Prepare libraries automatically',
        'Recommandé, surtout si un dossier de bibliothèque affiche « Permissions insuffisantes ». Pour chaque bibliothèque Emby, Torry crée son propre dossier dans':
            'Recommended, especially if a library folder shows “Insufficient permissions”. For each Emby library, Torry creates its own folder in',
        ", à côté du dossier « en cours » : il y a donc toujours les droits, et les déplacements sont instantanés. Il l'ajoute comme emplacement supplémentaire de la bibliothèque et l'utilise comme destination. Vos dossiers existants ne sont pas modifiés.":
            ', next to the “incomplete” folder: it always has the permissions, and moves are instant. It adds it as an extra location of the library and uses it as the destination. Your existing folders are not changed.',
        'Préparer les bibliothèques': 'Prepare libraries',
        'Ajouter un dossier': 'Add a folder',
        'Importer les bibliothèques Emby': 'Import Emby libraries',
        'Bibliothèque et automatismes': 'Library and automation',
        "Demander l'actualisation de la bibliothèque quand des fichiers sont disponibles": 'Request a library refresh when files are available',
        'Démarrer automatiquement avec tous les fichiers (sans écran de sélection)': 'Start automatically with all files (no selection screen)',
        'Vider automatiquement après (jours, 0 = jamais)': 'Empty automatically after (days, 0 = never)',
        "Les éléments mis à la corbeille depuis l'onglet Fichiers restent sur le disque, invisibles pour Emby, jusqu'à cette échéance.":
            'Items moved to the trash from the Files tab stay on disk, hidden from Emby, until then.',
        'Enregistrer': 'Save',
        'Torry for Emby est une extension communautaire indépendante, sans affiliation officielle avec Emby. Vous êtes responsable des contenus que vous téléchargez et partagez.':
            'Torry for Emby is an independent community plugin, not officially affiliated with Emby. You are responsible for the content you download and share.',
        'Choisir les fichiers': 'Choose files',
        'Tout cocher': 'Check all',
        'Tout décocher': 'Uncheck all',
        'Vidéos uniquement': 'Videos only',
        'Destination': 'Destination',
        'Plus tard': 'Later',
        'Démarrer le téléchargement': 'Start download',
        'Déplacer': 'Move',
        'Aucun dossier de destination n\'est configuré : seul « Téléchargements terminés » est disponible. Pour envoyer vers vos bibliothèques (Films, Séries, Musique…), utilisez « Préparer les bibliothèques » dans les réglages.':
            'No destination folder is configured: only “Completed downloads” is available. To send items to your libraries (Movies, TV Shows, Music…), use “Prepare libraries” in the settings.',
        'Configurer les dossiers de destination': 'Configure destination folders',
        "Bibliothèque ou dossier d'arrivée": 'Target library or folder',
        'Sous-dossier': 'Subfolder',
        '(facultatif)': '(optional)',
        'Vous êtes dans :': 'You are in:',
        "Nom à l'arrivée": 'Name at destination',
        'Annuler': 'Cancel',
        'Supprimer définitivement': 'Delete permanently',
        'Action': 'Action',
        'Mettre à la corbeille (restaurable)': 'Move to trash (restorable)',
        'Supprimer définitivement (irréversible)': 'Delete permanently (irreversible)',
        'Action irréversible : les fichiers seront effacés du disque et disparaîtront de la bibliothèque Emby. Le partage des torrents concernés sera arrêté.':
            'Irreversible: the files will be erased from disk and will disappear from the Emby library. Seeding of the affected torrents will stop.',
        'Pour confirmer, saisissez': 'To confirm, type',
        'SUPPRIMER': 'DELETE',
        'Supprimer': 'Delete',
        'Valider': 'OK',
        'Supprimer la tâche': 'Delete task',
        'Par défaut, les fichiers téléchargés sont': 'By default, downloaded files are',
        'conservés': 'kept',
        'sur le serveur.': 'on the server.',
        'Supprimer aussi les fichiers téléchargés': 'Also delete the downloaded files',
        'Action irréversible : les fichiers de cette tâche seront effacés du disque, y compris s\'ils sont déjà dans la bibliothèque.':
            'Irreversible: the files of this task will be erased from disk, even if they are already in the library.'
    };

    // Zones remplies par le script : jamais retraduites (noms de torrents, de fichiers…).
    var DYNAMIC_SELECTOR = '.torry-engine, .torry-notice, .torry-tasks, .torry-fs-list, .torry-fs-uploads, .torry-trash-list, .torry-trash-summary, '
        + '.torry-fs-ops, .torry-dests, .torry-files, .torry-crumbs, .torry-move-items, .torry-fsdel-items, .torry-fs-message, '
        + '.torry-prepare-result, .torry-settings-message, .torry-move-result, .torry-move-summary, .torry-move-hint, '
        + '.torry-fsdel-summary, .torry-fsdel-trashnote, .torry-files-summary, .torry-delete-name, .torry-fs-selcount, '
        + '.torry-fs-root, .torry-files-destination, .torry-move-root, .torry-prompt-title, .torry-files-title, '
        + '.torry-move-title, .torry-fsdel-title, .torry-move-ok, .torry-delete-ok, .torry-fsdel-ok, .torry-fs-move-sel, .torry-fs-delete-sel';

    var TRANSLATED_ATTRIBUTES = ['title', 'placeholder', 'aria-label'];

    function translateText(original) {
        var key = original.replace(/\s+/g, ' ').trim();
        if (lang !== 'en' || !key || !Object.prototype.hasOwnProperty.call(STATIC_EN, key)) {
            return original;
        }
        var lead = /^\s*/.exec(original)[0];
        var trail = /\s*$/.exec(original)[0];
        return (lead ? ' ' : '') + STATIC_EN[key] + (trail ? ' ' : '');
    }

    // Traduit (ou remet en français) les textes fixes de la page. Les originaux sont mémorisés sur les nœuds.
    function translateStatic(root) {
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
            acceptNode: function (node) {
                if (node.nodeType === 1) {
                    if (node.matches(DYNAMIC_SELECTOR)) {
                        // Contenu redessiné par le script ; seule l'étiquette d'accessibilité vient de la page.
                        translateAttribute(node, 'aria-label');
                        return NodeFilter.FILTER_REJECT;
                    }
                    return node.tagName === 'STYLE' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
                }
                return NodeFilter.FILTER_ACCEPT;
            }
        });
        var node = walker.currentNode;
        while (node) {
            if (node.nodeType === 3) {
                if (node.torryFr === undefined) {
                    node.torryFr = node.nodeValue;
                }
                node.nodeValue = translateText(node.torryFr);
            } else {
                for (var i = 0; i < TRANSLATED_ATTRIBUTES.length; i++) {
                    translateAttribute(node, TRANSLATED_ATTRIBUTES[i]);
                }
            }
            node = walker.nextNode();
        }
    }

    function translateAttribute(element, name) {
        var store = 'torryFr_' + name;
        if (element[store] === undefined && element.hasAttribute(name)) {
            element[store] = element.getAttribute(name);
        }
        if (element[store] !== undefined) {
            element.setAttribute(name, translateText(element[store]));
        }
    }

    var CONTENT_TYPES = [
        ['movies', 'Films', 'Movies'], ['tvshows', 'Séries', 'TV Shows'], ['music', 'Musique', 'Music'],
        ['musicvideos', 'Clips musicaux', 'Music Videos'], ['homevideos', 'Vidéos personnelles et photos', 'Home Videos & Photos'],
        ['photos', 'Photos', 'Photos'], ['books', 'Livres', 'Books'], ['audiobooks', 'Livres audio', 'Audiobooks'],
        ['mixed', 'Contenu mixte', 'Mixed Content']
    ];

    var ICONS = { folder: 'folder', video: 'movie', audio: 'music_note', image: 'image', book: 'menu_book', subtitle: 'subtitles', other: 'description' };

    function contentTypeLabel(type) {
        for (var i = 0; i < CONTENT_TYPES.length; i++) {
            if (CONTENT_TYPES[i][0] === type) {
                return L(CONTENT_TYPES[i][1], CONTENT_TYPES[i][2]);
            }
        }
        return L('Contenu mixte', 'Mixed Content');
    }

    function joinPath(a, b) {
        return a ? (b ? a + '/' + b : a) : (b || '');
    }

    function parentPath(path) {
        var i = (path || '').lastIndexOf('/');
        return i < 0 ? '' : path.substring(0, i);
    }

    var CATEGORY_LABELS = {
        video: ['vidéo', 'video'], audio: ['audio', 'audio'], image: ['image', 'image'],
        book: ['livre', 'book'], subtitle: ['sous-titre', 'subtitle'], other: ['autre', 'other']
    };

    function categoryLabel(key) {
        var labels = CATEGORY_LABELS[key];
        return labels ? L(labels[0], labels[1]) : key;
    }

    function categoryCounts(analysis) {
        return Object.keys(analysis.Categories || {}).filter(function (k) { return k !== 'other'; }).map(function (k) {
            return analysis.Categories[k] + ' ' + categoryLabel(k);
        });
    }

    function detectedType(analysis) {
        return analysis.SuggestedContentTypeLabel
            ? L('type détecté : ', 'detected type: ') + analysis.SuggestedContentTypeLabel
            : L('type non reconnu', 'type not recognized');
    }

    function describeAnalysis(analysis, entry) {
        if (!analysis) {
            return entry.IsDirectory ? L('Dossier', 'Folder') : L('Fichier', 'File');
        }
        var parts = [];
        if (analysis.IsDirectory) {
            var counts = categoryCounts(analysis);
            parts.push(L('Dossier · ', 'Folder · ') + analysis.FileCount + L(' fichier(s)', ' file(s)')
                + (counts.length ? L(' dont ', ' including ') + counts.join(', ') : '')
                + (analysis.Truncated ? L(' (analyse partielle)', ' (partial analysis)') : ''));
        } else {
            parts.push(L('Fichier ', 'File ') + (analysis.DominantCategory ? categoryLabel(analysis.DominantCategory) : ''));
        }
        parts.push(formatBytes(analysis.TotalBytes));
        parts.push(detectedType(analysis));
        return parts.join(' · ');
    }

    function mergeAnalyses(list, count) {
        if (!list.length) {
            return null;
        }
        if (list.length === 1 && count === 1) {
            return list[0];
        }
        var merged = { IsDirectory: true, FileCount: 0, TotalBytes: 0, Categories: {}, CompatibleContentTypes: null };
        var votes = {};
        var types = {};
        list.forEach(function (a) {
            merged.FileCount += a.FileCount || 0;
            merged.TotalBytes += a.TotalBytes || 0;
            Object.keys(a.Categories || {}).forEach(function (k) { merged.Categories[k] = (merged.Categories[k] || 0) + a.Categories[k]; });
            if (a.SuggestedRootId) {
                votes[a.SuggestedRootId] = (votes[a.SuggestedRootId] || 0) + 1;
            }
            if (a.SuggestedContentType) {
                types[a.SuggestedContentType] = a.SuggestedContentTypeLabel;
            }
            // Bibliothèques compatibles avec TOUS les éléments.
            merged.CompatibleContentTypes = merged.CompatibleContentTypes === null
                ? (a.CompatibleContentTypes || []).slice()
                : merged.CompatibleContentTypes.filter(function (t) { return (a.CompatibleContentTypes || []).indexOf(t) >= 0; });
        });
        var best = Object.keys(votes).sort(function (x, y) { return votes[y] - votes[x]; })[0];
        merged.SuggestedRootId = best || null;
        var typeKeys = Object.keys(types);
        merged.SuggestedContentTypeLabel = typeKeys.length === 1 ? types[typeKeys[0]] : (typeKeys.length > 1 ? L('types variés', 'mixed types') : null);
        merged.CompatibleContentTypes = merged.CompatibleContentTypes || [];
        return merged;
    }

    function describeSelection(analysis, count) {
        if (!analysis) {
            return count + L(' éléments', ' items');
        }
        var counts = categoryCounts(analysis);
        return count + L(' éléments · ', ' items · ') + analysis.FileCount + L(' fichier(s)', ' file(s)')
            + (counts.length ? L(' dont ', ' including ') + counts.join(', ') : '')
            + ' · ' + formatBytes(analysis.TotalBytes)
            + ' · ' + detectedType(analysis);
    }

    function newId() {
        return Math.random().toString(36).substring(2, 10) + Date.now().toString(36).substring(4);
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    var numberFormat = {
        format: function (value) {
            return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1, minimumFractionDigits: 0 }).format(value);
        }
    };

    function formatBytes(bytes) {
        if (bytes == null || isNaN(bytes)) {
            return '—';
        }
        var units = lang === 'en' ? ['B', 'KiB', 'MiB', 'GiB', 'TiB'] : ['o', 'Kio', 'Mio', 'Gio', 'Tio'];
        var value = Number(bytes);
        var unit = 0;
        while (value >= 1024 && unit < units.length - 1) {
            value /= 1024;
            unit++;
        }
        return numberFormat.format(value) + ' ' + units[unit];
    }

    function formatRate(bytesPerSecond) {
        return formatBytes(bytesPerSecond || 0) + '/s';
    }

    function formatDuration(seconds) {
        if (seconds == null || seconds < 0) {
            return '';
        }
        seconds = Math.round(seconds);
        var d = Math.floor(seconds / 86400);
        var h = Math.floor((seconds % 86400) / 3600);
        var m = Math.floor((seconds % 3600) / 60);
        var s = seconds % 60;
        if (d > 0) {
            return d + L(' j ', ' d ') + h + ' h';
        }
        if (h > 0) {
            return h + ' h ' + (m < 10 ? '0' : '') + m + ' min';
        }
        if (m > 0) {
            return m + ' min ' + (s < 10 ? '0' : '') + s + ' s';
        }
        return s + ' s';
    }

    function api(method, path, body) {
        var options = {
            type: method,
            url: ApiClient.getUrl(path),
            dataType: 'json'
        };
        if (body !== undefined) {
            options.data = JSON.stringify(body);
            options.contentType = 'application/json';
        }
        return ApiClient.ajax(options);
    }

    function readError(err) {
        if (err && typeof err.text === 'function') {
            var status = err.status;
            return err.text().then(function (text) {
                text = (text || '').trim();
                if (text.charAt(0) === '{') {
                    try {
                        var parsed = JSON.parse(text);
                        text = parsed.Message || parsed.message || text;
                    } catch (e) {
                        // texte brut
                    }
                }
                if (status === 401) {
                    return L('Session expirée : reconnectez-vous.', 'Session expired: please sign in again.');
                }
                if (status === 403) {
                    return L('Accès réservé aux administrateurs.', 'Administrators only.');
                }
                return text || (L('Erreur HTTP ', 'HTTP error ') + status);
            }, function () {
                return L('Erreur HTTP ', 'HTTP error ') + status;
            });
        }
        return Promise.resolve((err && err.message) || L('Erreur inconnue.', 'Unknown error.'));
    }

    // ---- envoi de fichiers (corps binaire brut, hors ApiClient.ajax qui sérialise les objets)

    function accessToken() {
        try {
            if (typeof ApiClient.accessToken === 'function') {
                return ApiClient.accessToken();
            }
        } catch (e) {
            // ancien client
        }
        return (ApiClient._serverInfo && ApiClient._serverInfo.AccessToken) || '';
    }

    function uploadChunk(id, offset, blob, signal) {
        var url = ApiClient.getUrl('Torry/Upload/' + encodeURIComponent(id) + '/Chunk', { Offset: offset });
        return fetch(url, {
            method: 'POST',
            headers: { 'X-Emby-Token': accessToken(), 'Content-Type': 'application/octet-stream', 'Accept': 'application/json' },
            body: blob,
            signal: signal
        }).then(function (response) {
            if (!response.ok) {
                throw response;
            }
            return response.json();
        });
    }

    function delay(ms) {
        return new Promise(function (resolve) { setTimeout(resolve, ms); });
    }

    // Coupure réseau ou erreur passagère du serveur : le morceau peut être renvoyé à la même position.
    function isRetryable(err) {
        if (err && err.name === 'AbortError') {
            return false;
        }
        if (err && typeof err.status === 'number') {
            return err.status >= 500 || err.status === 408 || err.status === 429;
        }
        return true;
    }

    var UPLOAD_RETRIES = 4;

    function badgeClass(state) {
        if (state === 'Error') {
            return 'torry-badge torry-badge-err';
        }
        if (state === 'Seeding' || state === 'Completed') {
            return 'torry-badge torry-badge-ok';
        }
        return 'torry-badge';
    }

    function renderTask(task) {
        var html = '<div class="torry-task" data-id="' + escapeHtml(task.Id) + '">';
        html += '<div class="torry-task-head"><div class="torry-task-name">' + escapeHtml(task.Name) + '</div>';
        html += '<span class="' + badgeClass(task.State) + '">' + escapeHtml(task.StateLabel) + '</span></div>';

        var progress = Math.max(0, Math.min(100, task.Progress || 0));
        html += '<div class="torry-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + progress.toFixed(0) + '"><div style="width:' + progress.toFixed(1) + '%"></div></div>';

        var meta = [];
        if (task.State === 'FetchingMetadata') {
            meta.push(L('Recherche de pairs pour obtenir la liste des fichiers…', 'Looking for peers to get the file list…'));
            meta.push(task.Peers + L(' pair(s) connecté(s)', ' peer(s) connected'));
        } else {
            meta.push(numberFormat.format(progress) + ' %');
            meta.push(formatBytes(task.DoneBytes) + ' / ' + formatBytes(task.SelectedBytes));
            if (task.SelectedFileCount !== task.FileCount) {
                meta.push(task.SelectedFileCount + L(' fichier(s) sur ', ' of ') + task.FileCount + L('', ' file(s)'));
            } else if (task.FileCount) {
                meta.push(task.FileCount + L(' fichier(s)', ' file(s)'));
            }
        }
        if (task.State === 'Downloading' || task.State === 'Checking' || task.State === 'Seeding') {
            meta.push('↓ ' + formatRate(task.DownloadRate));
            meta.push('↑ ' + formatRate(task.UploadRate));
            meta.push(task.Peers + L(' pair(s)', ' peer(s)'));
        }
        if (task.EtaSeconds != null) {
            meta.push(L('reste ', 'remaining ') + formatDuration(task.EtaSeconds));
        }
        if (task.State === 'Seeding' || task.State === 'Completed') {
            meta.push('ratio ' + numberFormat.format(task.Ratio));
            if (task.SeedingSeconds) {
                meta.push(L('partagé ', 'seeded ') + formatDuration(task.SeedingSeconds));
            }
        }
        if (task.IsPrivate) {
            meta.push(L('tracker privé', 'private tracker'));
        }
        if (task.DestinationName) {
            meta.push('→ ' + task.DestinationName);
        }
        html += '<div class="torry-meta">' + meta.map(function (m) { return '<span>' + escapeHtml(m) + '</span>'; }).join('') + '</div>';

        if (task.ErrorMessage) {
            html += '<div class="torry-error">' + escapeHtml(task.ErrorMessage) + '</div>';
        }
        if (task.FinalFolder) {
            html += '<div class="torry-note">' + L('Dossier : ', 'Folder: ') + escapeHtml(task.FinalFolder) + '</div>';
        }
        if (task.LibraryNote) {
            html += '<div class="torry-note">' + escapeHtml(task.LibraryNote) + '</div>';
        }

        html += '<div class="torry-actions">';
        if (task.NeedsSelection) {
            html += '<button type="button" class="torry-btn torry-btn-primary torry-btn-small" data-action="select">' + L('Choisir les fichiers', 'Choose files') + '</button>';
        }
        if (task.CanPause) {
            html += '<button type="button" class="torry-btn torry-btn-small" data-action="pause">' + L('Pause', 'Pause') + '</button>';
        }
        if (task.CanResume) {
            html += '<button type="button" class="torry-btn torry-btn-small" data-action="resume">' + L('Reprendre', 'Resume') + '</button>';
        }
        if (task.CanCancel) {
            html += '<button type="button" class="torry-btn torry-btn-small" data-action="cancel">' + L('Annuler', 'Cancel') + '</button>';
        }
        if (task.CanStopSeeding) {
            html += '<button type="button" class="torry-btn torry-btn-small" data-action="stopseed">' + L('Arrêter le partage', 'Stop seeding') + '</button>';
        }
        html += '<button type="button" class="torry-btn torry-btn-small" data-action="delete">' + L('Supprimer…', 'Delete…') + '</button>';
        html += '</div></div>';
        return html;
    }

    function renderEngine(engine) {
        var html = '';
        if (engine.StartupError) {
            html += '<div class="torry-error">' + escapeHtml(engine.StartupError) + '</div>';
        }
        (engine.Warnings || []).forEach(function (w) {
            html += '<div class="torry-warn">' + escapeHtml(w) + '</div>';
        });
        var parts = [];
        parts.push(L('Port BitTorrent ', 'BitTorrent port ') + engine.ListenPort + (engine.Listening
            ? L(' : en écoute', ': listening')
            : L(' : fermé tant qu\'aucun torrent n\'est actif', ': closed while no torrent is active')));
        parts.push(engine.DhtEnabled ? (L('DHT : ', 'DHT: ') + engine.DhtNodes + L(' nœud(s)', ' node(s)')) : L('DHT désactivé', 'DHT disabled'));
        parts.push('↓ ' + formatRate(engine.DownloadRate));
        parts.push('↑ ' + formatRate(engine.UploadRate));
        if (engine.IncompleteFreeBytes != null) {
            parts.push(L('Libre (en cours) : ', 'Free (incomplete): ') + formatBytes(engine.IncompleteFreeBytes));
        }
        if (engine.CompletedFreeBytes != null) {
            parts.push(L('Libre (terminés) : ', 'Free (completed): ') + formatBytes(engine.CompletedFreeBytes));
        }
        html += '<div class="torry-status" style="margin-bottom:1em;">' + parts.map(function (p) { return '<span>' + escapeHtml(p) + '</span>'; }).join('') + '</div>';
        return html;
    }

    function View(view, params) {
        BaseView.apply(this, arguments);
        var instance = this;
        this.lastStatusJson = null;
        this.timer = null;
        this.files = [];
        this.selectTaskId = null;
        this.deleteTaskId = null;
        this.setLanguage(languageOf(embyCulture()), true);

        view.querySelectorAll('.torry-tab').forEach(function (tab) {
            tab.addEventListener('click', function () {
                instance.showTab(tab.getAttribute('data-tab'));
            });
        });

        view.querySelector('.torry-add-form').addEventListener('submit', function (e) {
            e.preventDefault();
            instance.addMagnet();
        });

        var fileInput = view.querySelector('.torry-file-input');
        view.querySelector('.torry-btn-import').addEventListener('click', function () {
            fileInput.value = '';
            fileInput.click();
        });
        fileInput.addEventListener('change', function () {
            if (fileInput.files && fileInput.files[0]) {
                instance.importTorrent(fileInput.files[0]);
            }
        });

        view.querySelector('.torry-btn-refresh-library').addEventListener('click', function () {
            instance.refreshLibrary();
        });

        view.querySelector('.torry-tasks').addEventListener('click', function (e) {
            var button = e.target.closest('button[data-action]');
            if (!button) {
                return;
            }
            var taskElement = button.closest('.torry-task');
            instance.onTaskAction(button.getAttribute('data-action'), taskElement.getAttribute('data-id'));
        });

        view.querySelector('.torry-settings-form').addEventListener('submit', function (e) {
            e.preventDefault();
            instance.saveSettings();
        });

        // Sélection des fichiers
        var filesModal = view.querySelector('.torry-files-modal');
        view.querySelector('.torry-files-close').addEventListener('click', function () { filesModal.hidden = true; });
        view.querySelector('.torry-sel-all').addEventListener('click', function () { instance.setSelection(function () { return true; }); });
        view.querySelector('.torry-sel-none').addEventListener('click', function () { instance.setSelection(function () { return false; }); });
        view.querySelector('.torry-sel-video').addEventListener('click', function () { instance.setSelection(function (f) { return f.IsVideo; }); });
        view.querySelector('.torry-files').addEventListener('change', function () { instance.updateSelectionSummary(); });
        view.querySelector('.torry-files-start').addEventListener('click', function () { instance.startSelected(); });

        // Suppression
        var deleteModal = view.querySelector('.torry-delete-modal');
        var deleteFiles = view.querySelector('.torry-delete-files');
        var deleteConfirm = view.querySelector('.torry-delete-confirm');
        deleteFiles.addEventListener('change', function () { instance.updateDeleteState(); });
        deleteConfirm.addEventListener('input', function () { instance.updateDeleteState(); });
        view.querySelector('.torry-delete-cancel').addEventListener('click', function () { deleteModal.hidden = true; });
        view.querySelector('.torry-delete-ok').addEventListener('click', function () { instance.confirmDelete(); });

        // Explorateur de fichiers
        this.fs = { root: null, path: '' };
        view.querySelector('.torry-fs-root').addEventListener('change', function (e) {
            instance.browse(e.target.value, '');
        });
        view.querySelector('.torry-fs-reload').addEventListener('click', function () { instance.browse(instance.fs.root, instance.fs.path); });
        view.querySelector('.torry-fs-mkdir').addEventListener('click', function () { instance.createFolder(); });

        // Envoi de fichiers : bouton, ou glisser-déposer sur la liste
        this.uploads = [];
        var uploadInput = view.querySelector('.torry-fs-upload-input');
        view.querySelector('.torry-fs-upload').addEventListener('click', function () {
            uploadInput.value = '';
            uploadInput.click();
        });
        uploadInput.addEventListener('change', function () {
            instance.enqueueUploads(Array.prototype.slice.call(uploadInput.files || []), 0);
            uploadInput.value = '';
        });
        view.querySelector('.torry-fs-uploads').addEventListener('click', function (e) {
            var b = e.target.closest('button[data-upload]');
            if (!b) {
                return;
            }
            if (b.getAttribute('data-upload') === 'cancel') {
                instance.cancelUpload(b.getAttribute('data-key'));
            } else if (b.getAttribute('data-upload') === 'clear') {
                instance.clearUploads();
            }
        });
        var hasFiles = function (e) {
            return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0;
        };
        var dropZone = view.querySelector('.torry-fs-list');
        dropZone.addEventListener('dragover', function (e) {
            if (hasFiles(e) && instance.fs.root) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                dropZone.classList.add('is-drop');
            }
        });
        dropZone.addEventListener('dragleave', function (e) {
            if (!dropZone.contains(e.relatedTarget)) {
                dropZone.classList.remove('is-drop');
            }
        });
        dropZone.addEventListener('drop', function (e) {
            dropZone.classList.remove('is-drop');
            if (!hasFiles(e)) {
                return;
            }
            e.preventDefault();
            // Les dossiers ne sont pas envoyés (le navigateur ne fournit pas leur contenu par ce biais).
            var files = [];
            var skipped = 0;
            var items = e.dataTransfer.items;
            Array.prototype.forEach.call(e.dataTransfer.files || [], function (file, i) {
                var entry = items && items[i] && items[i].webkitGetAsEntry ? items[i].webkitGetAsEntry() : null;
                if (entry && entry.isDirectory) {
                    skipped++;
                } else {
                    files.push(file);
                }
            });
            instance.enqueueUploads(files, skipped);
        });
        this.beforeUnload = function (e) {
            if (instance.uploadsActive()) {
                e.preventDefault();
                e.returnValue = '';
                return '';
            }
        };
        view.querySelector('.torry-fs-crumbs').addEventListener('click', function (e) {
            var b = e.target.closest('button[data-path]');
            if (b) {
                instance.browse(instance.fs.root, b.getAttribute('data-path'));
            }
        });
        var fsList = view.querySelector('.torry-fs-list');
        fsList.addEventListener('click', function (e) {
            if (e.target.closest('.torry-fs-check')) {
                return; // géré par « change »
            }
            var b = e.target.closest('button[data-fs]');
            if (b) {
                var path = b.getAttribute('data-path');
                var action = b.getAttribute('data-fs');
                if (action === 'open') {
                    instance.browse(instance.fs.root, path);
                } else if (action === 'move') {
                    instance.openMove([path]);
                } else if (action === 'rename') {
                    instance.renameEntry(path);
                } else if (action === 'delete') {
                    instance.openDeleteFiles([path]);
                }
                return;
            }
            // Clic n'importe où sur la ligne d'un dossier : on l'ouvre.
            var row = e.target.closest('.torry-fs-dir');
            if (row) {
                instance.browse(instance.fs.root, row.getAttribute('data-path'));
            }
        });
        fsList.addEventListener('change', function (e) {
            var box = e.target.closest('.torry-fs-check');
            if (box) {
                instance.toggleSelection(box.getAttribute('data-path'), box.checked);
            }
        });
        view.querySelector('.torry-fs-all').addEventListener('change', function (e) {
            instance.selectAll(e.target.checked);
        });
        view.querySelector('.torry-fs-clear-sel').addEventListener('click', function () { instance.selectAll(false); });
        view.querySelector('.torry-fs-move-sel').addEventListener('click', function () {
            var paths = Object.keys(instance.fs.selected || {});
            if (paths.length) {
                instance.openMove(paths);
            }
        });
        view.querySelector('.torry-fs-delete-sel').addEventListener('click', function () {
            var paths = Object.keys(instance.fs.selected || {});
            if (paths.length) {
                instance.openDeleteFiles(paths);
            }
        });
        var fsDelModal = view.querySelector('.torry-fsdel-modal');
        view.querySelector('.torry-fsdel-cancel').addEventListener('click', function () { fsDelModal.hidden = true; });
        view.querySelector('.torry-fsdel-confirm').addEventListener('input', function () { instance.updateDeleteMode(); });
        view.querySelector('.torry-fsdel-mode').addEventListener('change', function () { instance.updateDeleteMode(); });
        view.querySelector('.torry-fs-trash-open').addEventListener('click', function () { instance.showTrash(true); });
        view.querySelector('.torry-trash-back').addEventListener('click', function () { instance.showTrash(false); });
        view.querySelector('.torry-trash-empty').addEventListener('click', function () { instance.emptyTrash(); });
        view.querySelector('.torry-trash-list').addEventListener('click', function (e) {
            var b = e.target.closest('button[data-trash]');
            if (b) {
                instance.onTrashAction(b.getAttribute('data-trash'), b.getAttribute('data-id'));
            }
        });
        view.querySelector('.torry-fsdel-ok').addEventListener('click', function () { instance.confirmDeleteFiles(); });
        view.querySelector('.torry-fs-up').addEventListener('click', function () {
            if (instance.fs.path) {
                instance.browse(instance.fs.root, parentPath(instance.fs.path));
            }
        });

        // Fenêtre de déplacement
        var moveModal = view.querySelector('.torry-move-modal');
        view.querySelector('.torry-move-cancel').addEventListener('click', function () { moveModal.hidden = true; });
        view.querySelector('.torry-move-root').addEventListener('change', function (e) { instance.browseMoveTarget(e.target.value, ''); });
        view.querySelector('.torry-move-crumbs').addEventListener('click', function (e) {
            var b = e.target.closest('button[data-path]');
            if (b) {
                instance.browseMoveTarget(instance.move.root, b.getAttribute('data-path'));
            }
        });
        view.querySelector('.torry-move-folders').addEventListener('click', function (e) {
            var b = e.target.closest('button[data-path]');
            if (b) {
                instance.browseMoveTarget(instance.move.root, b.getAttribute('data-path'));
            }
        });
        view.querySelector('.torry-move-name').addEventListener('input', function () { instance.updateMoveTarget(); });
        view.querySelector('.torry-move-ok').addEventListener('click', function () { instance.confirmMove(); });
        view.querySelector('.torry-move-configure').addEventListener('click', function () {
            moveModal.hidden = true;
            instance.showTab('settings');
            var dests = view.querySelector('.torry-dests');
            if (dests && dests.scrollIntoView) {
                dests.scrollIntoView({ block: 'center' });
            }
        });

        // Fenêtre de saisie
        var promptModal = view.querySelector('.torry-prompt-modal');
        view.querySelector('.torry-prompt-cancel').addEventListener('click', function () { instance.closePrompt(null); });
        view.querySelector('.torry-prompt-ok').addEventListener('click', function () {
            instance.closePrompt(view.querySelector('.torry-prompt-input').value);
        });
        view.querySelector('.torry-prompt-input').addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                instance.closePrompt(e.target.value);
            }
        });

        // Dossiers de destination (réglages)
        view.querySelector('.torry-dest-add').addEventListener('click', function () {
            instance.addDestinationRow({ Id: newId(), Name: '', ContentType: 'movies', Path: '' });
        });
        view.querySelector('.torry-dest-import').addEventListener('click', function () { instance.importLibraries(); });
        view.querySelector('.torry-dest-prepare').addEventListener('click', function () { instance.prepareLibraries(); });
        view.querySelector('.torry-dests').addEventListener('click', function (e) {
            var b = e.target.closest('button[data-dest-remove]');
            if (b) {
                b.closest('.torry-dest-row').remove();
            }
        });

        view.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                filesModal.hidden = true;
                deleteModal.hidden = true;
                moveModal.hidden = true;
                fsDelModal.hidden = true;
                if (!promptModal.hidden) {
                    instance.closePrompt(null);
                }
            }
        });
    }

    Object.assign(View.prototype, BaseView.prototype);

    // Applique la langue (« fr » ou « en ») : textes fixes, puis contenu dynamique redessiné.
    View.prototype.setLanguage = function (value, force) {
        value = value === 'en' ? 'en' : 'fr';
        if (value === lang && !force) {
            return;
        }
        lang = value;
        var view = this.view;
        translateStatic(view);
        if (this.fs) {
            this.lastStatusJson = null;
            this.lastOpsJson = null;
            if (view.querySelector('.torry-dest-row')) {
                this.renderDestinationRows(this.collectDestinations());
            }
            this.updateSelectionUi();
            if (this.lastStatus) {
                this.renderStatus(this.lastStatus);
            }
            if (this.activeTab === 'files') {
                this.renderRootSelect(view.querySelector('.torry-fs-root'), this.fs.root);
                if (this.trashVisible) {
                    this.loadTrash();
                } else if (this.listing) {
                    this.renderCrumbs(view.querySelector('.torry-fs-crumbs'), this.listing.RootName, this.listing.Path);
                    this.renderListing(this.listing);
                }
                this.refreshOperations();
            }
            this.renderUploads();
        }
    };

    View.prototype.onResume = function (options) {
        BaseView.prototype.onResume.apply(this, arguments);
        var instance = this;
        this.refresh();
        this.loadSettings();
        if (!this.timer) {
            this.timer = setInterval(function () { instance.refresh(); }, POLL_MS);
        }
    };

    View.prototype.onPause = function () {
        BaseView.prototype.onPause.apply(this, arguments);
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
    };

    View.prototype.destroy = function () {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        (this.uploads || []).forEach(function (u) {
            if (u.state === 'pending' || u.state === 'running') {
                u.state = 'canceled';
                if (u.controller) {
                    u.controller.abort();
                }
                if (u.id) {
                    api('POST', 'Torry/Upload/' + encodeURIComponent(u.id) + '/Cancel', {}).catch(function () { });
                }
            }
        });
        window.removeEventListener('beforeunload', this.beforeUnload);
        BaseView.prototype.destroy.apply(this, arguments);
    };

    View.prototype.showTab = function (name) {
        var view = this.view;
        view.querySelectorAll('.torry-tab').forEach(function (tab) {
            tab.setAttribute('aria-selected', tab.getAttribute('data-tab') === name ? 'true' : 'false');
        });
        view.querySelectorAll('.torry-panel').forEach(function (panel) {
            panel.hidden = panel.getAttribute('data-panel') !== name;
        });
        this.activeTab = name;
        if (name === 'files') {
            this.renderRootSelect(this.view.querySelector('.torry-fs-root'), this.fs.root);
            this.browse(this.fs.root || (this.roots && this.roots[0] && this.roots[0].Id), this.fs.path || '');
            this.refreshOperations();
        }
    };

    View.prototype.notify = function (message, isError) {
        var engine = this.view.querySelector('.torry-engine');
        var box = this.view.querySelector('.torry-notice');
        if (!box) {
            box = document.createElement('div');
            box.className = 'torry-notice';
            engine.parentNode.insertBefore(box, engine);
        }
        box.innerHTML = '<div class="' + (isError ? 'torry-error' : 'torry-warn') + '">' + escapeHtml(message) + '</div>';
        clearTimeout(this.noticeTimer);
        this.noticeTimer = setTimeout(function () { box.innerHTML = ''; }, isError ? 12000 : 5000);
    };

    View.prototype.refresh = function () {
        var instance = this;
        return api('GET', 'Torry/Status').then(function (status) {
            instance.roots = status.Roots || [];
            if (status.Language) {
                instance.setLanguage(status.Language);
            }
            if (instance.activeTab === 'files') {
                instance.refreshOperations();
            }
            var json = JSON.stringify(status);
            if (json === instance.lastStatusJson) {
                return status;
            }
            instance.lastStatusJson = json;
            instance.renderStatus(status);
            return status;
        }, function (err) {
            return readError(err).then(function (message) {
                instance.view.querySelector('.torry-engine').innerHTML = '<div class="torry-error">' + escapeHtml(message) + '</div>';
            });
        });
    };

    View.prototype.renderStatus = function (status) {
        this.lastStatus = status;
        this.view.querySelector('.torry-engine').innerHTML = renderEngine(status.Engine || {});
        var tasks = status.Tasks || [];
        this.view.querySelector('.torry-tasks').innerHTML = tasks.length
            ? tasks.map(renderTask).join('')
            : '<div class="torry-empty">' + escapeHtml(L('Aucun téléchargement. Collez un lien magnet ou importez un fichier .torrent.',
                'No downloads. Paste a magnet link or import a .torrent file.')) + '</div>';
    };

    View.prototype.addMagnet = function () {
        var instance = this;
        var input = this.view.querySelector('.torry-magnet');
        var magnet = input.value.trim();
        if (!magnet) {
            return;
        }
        loading.show();
        api('POST', 'Torry/Tasks/Magnet', { Magnet: magnet }).then(function () {
            input.value = '';
            instance.notify(L('Lien ajouté. Récupération de la liste des fichiers auprès des pairs…', 'Link added. Fetching the file list from peers…'));
            return instance.refresh();
        }, function (err) {
            return readError(err).then(function (m) { instance.notify(m, true); });
        }).then(function () { loading.hide(); });
    };

    View.prototype.importTorrent = function (file) {
        var instance = this;
        if (file.size > 10 * 1024 * 1024) {
            this.notify(L('Fichier .torrent trop volumineux (10 Mio maximum).', 'The .torrent file is too large (10 MiB maximum).'), true);
            return;
        }
        var reader = new FileReader();
        reader.onload = function () {
            loading.show();
            api('POST', 'Torry/Tasks/TorrentFile', { Data: reader.result }).then(function (task) {
                instance.notify(L('Torrent importé : choisissez les fichiers à télécharger.', 'Torrent imported: choose the files to download.'));
                return instance.refresh().then(function () {
                    if (task && task.NeedsSelection) {
                        instance.openSelection(task.Id, task.Name);
                    }
                });
            }, function (err) {
                return readError(err).then(function (m) { instance.notify(m, true); });
            }).then(function () { loading.hide(); });
        };
        reader.onerror = function () {
            instance.notify(L('Lecture du fichier impossible.', 'Could not read the file.'), true);
        };
        reader.readAsDataURL(file);
    };

    View.prototype.refreshLibrary = function () {
        var instance = this;
        var button = this.view.querySelector('.torry-btn-refresh-library');
        button.disabled = true;
        loading.show();
        api('POST', 'Torry/Library/Refresh', {}).then(function (result) {
            instance.notify((result && result.Message) || L('Actualisation demandée.', 'Refresh requested.'), !(result && result.Refreshed));
        }, function (err) {
            return readError(err).then(function (m) { instance.notify(m, true); });
        }).then(function () {
            loading.hide();
            // Évite les demandes en rafale : le bouton est réactivé après quelques secondes.
            setTimeout(function () { button.disabled = false; }, 5000);
        });
    };

    View.prototype.onTaskAction = function (action, id) {
        var instance = this;
        var task = this.findTask(id);
        if (action === 'select') {
            this.openSelection(id, task ? task.Name : '');
            return;
        }
        if (action === 'delete') {
            this.openDelete(id, task ? task.Name : '');
            return;
        }
        var routes = { pause: 'Pause', resume: 'Resume', cancel: 'Cancel', stopseed: 'Cancel' };
        if (!routes[action]) {
            return;
        }
        loading.show();
        api('POST', 'Torry/Tasks/' + encodeURIComponent(id) + '/' + routes[action], {}).then(function () {
            return instance.refresh();
        }, function (err) {
            return readError(err).then(function (m) { instance.notify(m, true); });
        }).then(function () { loading.hide(); });
    };

    View.prototype.findTask = function (id) {
        try {
            var status = JSON.parse(this.lastStatusJson || '{}');
            return (status.Tasks || []).filter(function (t) { return t.Id === id; })[0];
        } catch (e) {
            return null;
        }
    };

    // ---- sélection des fichiers

    View.prototype.openSelection = function (id, name) {
        var instance = this;
        loading.show();
        api('GET', 'Torry/Tasks/' + encodeURIComponent(id) + '/Files').then(function (result) {
            instance.selectTaskId = id;
            instance.files = (result && result.Files) || [];
            instance.renderDestinationSelect(result && result.SuggestedDestinationId, result && result.SuggestedContentType);
            instance.view.querySelector('.torry-files-title').textContent = L('Choisir les fichiers — ', 'Choose files — ') + (name || '');
            instance.view.querySelector('.torry-files').innerHTML = instance.files.map(function (f) {
                return '<label class="torry-file"><input type="checkbox" data-index="' + f.Index + '"' + (f.Selected ? ' checked' : '') + ' />'
                    + '<span class="torry-file-path">' + escapeHtml(f.Path) + '</span>'
                    + '<span class="torry-file-size">' + escapeHtml(formatBytes(f.Length)) + '</span></label>';
            }).join('');
            instance.updateSelectionSummary();
            instance.view.querySelector('.torry-files-modal').hidden = false;
        }, function (err) {
            return readError(err).then(function (m) { instance.notify(m, true); });
        }).then(function () { loading.hide(); });
    };

    View.prototype.setSelection = function (predicate) {
        var files = this.files;
        this.view.querySelectorAll('.torry-files input[type=checkbox]').forEach(function (box) {
            var index = parseInt(box.getAttribute('data-index'), 10);
            var file = files.filter(function (f) { return f.Index === index; })[0];
            box.checked = !!(file && predicate(file));
        });
        this.updateSelectionSummary();
    };

    View.prototype.selectedIndices = function () {
        var result = [];
        this.view.querySelectorAll('.torry-files input[type=checkbox]').forEach(function (box) {
            if (box.checked) {
                result.push(parseInt(box.getAttribute('data-index'), 10));
            }
        });
        return result;
    };

    View.prototype.updateSelectionSummary = function () {
        var selected = this.selectedIndices();
        var total = 0;
        this.files.forEach(function (f) {
            if (selected.indexOf(f.Index) >= 0) {
                total += f.Length;
            }
        });
        this.view.querySelector('.torry-files-summary').textContent = selected.length + L(' fichier(s) sélectionné(s) · ', ' file(s) selected · ') + formatBytes(total);
        this.view.querySelector('.torry-files-start').disabled = selected.length === 0;
    };

    View.prototype.startSelected = function () {
        var instance = this;
        var indices = this.selectedIndices();
        if (!indices.length || !this.selectTaskId) {
            return;
        }
        loading.show();
        var destination = this.view.querySelector('.torry-files-destination').value || '';
        api('POST', 'Torry/Tasks/' + encodeURIComponent(this.selectTaskId) + '/Start', { SelectedFiles: indices.join(','), DestinationId: destination }).then(function () {
            instance.view.querySelector('.torry-files-modal').hidden = true;
            return instance.refresh();
        }, function (err) {
            return readError(err).then(function (m) { instance.notify(m, true); });
        }).then(function () { loading.hide(); });
    };

    // ---- suppression

    View.prototype.openDelete = function (id, name) {
        this.deleteTaskId = id;
        this.view.querySelector('.torry-delete-name').textContent = L('« ', '“') + (name || '') + L(' »', '”');
        this.view.querySelector('.torry-delete-files').checked = false;
        this.view.querySelector('.torry-delete-confirm').value = '';
        this.updateDeleteState();
        this.view.querySelector('.torry-delete-modal').hidden = false;
    };

    View.prototype.updateDeleteState = function () {
        var withFiles = this.view.querySelector('.torry-delete-files').checked;
        var typed = this.view.querySelector('.torry-delete-confirm').value.trim().toUpperCase();
        this.view.querySelector('.torry-delete-confirm-zone').hidden = !withFiles;
        var ok = this.view.querySelector('.torry-delete-ok');
        ok.disabled = withFiles && typed !== confirmWord();
        ok.textContent = withFiles ? L('Supprimer la tâche et les fichiers', 'Delete task and files') : L('Supprimer la tâche (garder les fichiers)', 'Delete task (keep files)');
    };

    View.prototype.confirmDelete = function () {
        var instance = this;
        var id = this.deleteTaskId;
        var withFiles = this.view.querySelector('.torry-delete-files').checked;
        if (withFiles && this.view.querySelector('.torry-delete-confirm').value.trim().toUpperCase() !== confirmWord()) {
            return;
        }
        loading.show();
        api('POST', 'Torry/Tasks/' + encodeURIComponent(id) + '/Delete', {
            DeleteFiles: withFiles,
            Confirmation: withFiles ? id : ''
        }).then(function (result) {
            instance.view.querySelector('.torry-delete-modal').hidden = true;
            var message = withFiles
                ? L('Tâche supprimée, ', 'Task deleted, ') + (result && result.DeletedFiles || 0) + L(' fichier(s) effacé(s).', ' file(s) erased.')
                : L('Tâche supprimée, fichiers conservés.', 'Task deleted, files kept.');
            if (result && result.Messages && result.Messages.length) {
                message += ' ' + result.Messages.join(' ');
            }
            instance.notify(message);
            return instance.refresh();
        }, function (err) {
            return readError(err).then(function (m) { instance.notify(m, true); });
        }).then(function () { loading.hide(); });
    };

    // ---- réglages

    View.prototype.loadSettings = function () {
        var form = this.view.querySelector('.torry-settings-form');
        var instance = this;
        return api('GET', 'Torry/Settings').then(function (settings) {
            instance.renderDestinationRows(settings.Destinations || []);
            instance.trashRetention = settings.TrashRetentionDays;
            Object.keys(settings).forEach(function (key) {
                var field = form.elements[key];
                if (!field) {
                    return;
                }
                if (field.type === 'checkbox') {
                    field.checked = !!settings[key];
                } else {
                    field.value = settings[key] == null ? '' : settings[key];
                }
            });
        });
    };

    View.prototype.saveSettings = function () {
        var instance = this;
        var form = this.view.querySelector('.torry-settings-form');
        var message = this.view.querySelector('.torry-settings-message');
        var body = {};
        Array.prototype.forEach.call(form.elements, function (field) {
            if (!field.name) {
                return;
            }
            if (field.type === 'checkbox') {
                body[field.name] = field.checked;
            } else if (field.type === 'number') {
                body[field.name] = Number(field.value);
            } else {
                body[field.name] = field.value.trim();
            }
        });
        body.DestinationsJson = JSON.stringify(this.collectDestinations());
        loading.show();
        api('POST', 'Torry/Settings', body).then(function () {
            instance.lastStatusJson = null;
            // Après le statut : la langue a pu changer avec ces réglages.
            return instance.refresh().then(function () {
                message.innerHTML = '<div class="torry-warn">' + escapeHtml(L('Réglages enregistrés et appliqués.', 'Settings saved and applied.')) + '</div>';
            });
        }, function (err) {
            return readError(err).then(function (m) {
                message.innerHTML = '<div class="torry-error">' + escapeHtml(m) + '</div>';
            });
        }).then(function () { loading.hide(); });
    };

    // ---- destinations (sélection des fichiers)

    View.prototype.destinationRoots = function () {
        return (this.roots || []).filter(function (r) { return r.Id !== 'complete'; });
    };

    View.prototype.renderDestinationSelect = function (suggestedId, suggestedType) {
        var select = this.view.querySelector('.torry-files-destination');
        var html = '<option value="">' + escapeHtml(L('Téléchargements terminés', 'Completed downloads')) + '</option>';
        this.destinationRoots().forEach(function (r) {
            html += '<option value="' + escapeHtml(r.Id) + '">' + escapeHtml(r.Name + ' (' + (r.ContentTypeLabel || '') + ')') + '</option>';
        });
        select.innerHTML = html;
        select.value = suggestedId || '';
        select.title = suggestedType ? L('Type détecté : ', 'Detected type: ') + contentTypeLabel(suggestedType) : '';
    };

    View.prototype.renderRootSelect = function (select, selected) {
        var html = '';
        (this.roots || []).forEach(function (r) {
            var label = r.Name + (r.ContentTypeLabel ? ' (' + r.ContentTypeLabel + ')' : '') + (r.Available ? '' : L(' — introuvable', ' — not found'));
            html += '<option value="' + escapeHtml(r.Id) + '">' + escapeHtml(label) + '</option>';
        });
        select.innerHTML = html;
        if (selected) {
            select.value = selected;
        }
    };

    // ---- explorateur de fichiers

    View.prototype.browse = function (rootId, path) {
        var instance = this;
        if (!rootId) {
            return Promise.resolve();
        }
        var changed = rootId !== this.fs.root || (path || '') !== this.fs.path;
        this.fs.root = rootId;
        this.fs.path = path || '';
        if (changed || !this.fs.selected) {
            this.fs.selected = {};
        }
        this.view.querySelector('.torry-fs-root').value = rootId;
        this.view.querySelector('.torry-fs-up').disabled = !this.fs.path;
        var message = this.view.querySelector('.torry-fs-message');
        return api('GET', 'Torry/Files?Root=' + encodeURIComponent(rootId) + '&Path=' + encodeURIComponent(this.fs.path)).then(function (listing) {
            message.innerHTML = '';
            instance.listing = listing;
            // Après un rafraîchissement, on ne garde sélectionnés que les éléments encore présents.
            var present = {};
            (listing.Entries || []).forEach(function (e) { present[e.Path] = true; });
            Object.keys(instance.fs.selected).forEach(function (p) {
                if (!present[p]) {
                    delete instance.fs.selected[p];
                }
            });
            instance.renderCrumbs(instance.view.querySelector('.torry-fs-crumbs'), listing.RootName, listing.Path);
            instance.renderListing(listing);
        }, function (err) {
            return readError(err).then(function (m) {
                message.innerHTML = '<div class="torry-error">' + escapeHtml(m) + '</div>';
                instance.view.querySelector('.torry-fs-list').innerHTML = '';
                instance.updateSelectionUi();
            });
        });
    };

    View.prototype.renderCrumbs = function (container, rootName, path) {
        var html = '<button type="button" data-path="">' + escapeHtml(rootName) + '</button>';
        var acc = '';
        (path ? path.split('/') : []).forEach(function (part) {
            acc = joinPath(acc, part);
            html += '<span>›</span><button type="button" data-path="' + escapeHtml(acc) + '">' + escapeHtml(part) + '</button>';
        });
        container.innerHTML = html;
    };

    View.prototype.renderListing = function (listing) {
        var selected = this.fs.selected || {};
        var html = '';
        (listing.Entries || []).forEach(function (e) {
            var isSel = !!selected[e.Path];
            var meta = e.IsDirectory ? L('Dossier', 'Folder') : formatBytes(e.Size);
            html += '<div class="torry-fs-row' + (e.IsDirectory ? ' torry-fs-dir' : '') + (isSel ? ' is-selected' : '') + '" data-path="' + escapeHtml(e.Path) + '"'
                + (e.IsDirectory ? ' title="' + escapeHtml(L('Ouvrir le dossier', 'Open folder')) + '"' : '') + '>'
                + '<input type="checkbox" class="torry-fs-check" data-path="' + escapeHtml(e.Path) + '"' + (isSel ? ' checked' : '')
                + ' aria-label="' + escapeHtml(L('Sélectionner ', 'Select ') + e.Name) + '" />'
                + '<i class="md-icon torry-fs-icon">' + (ICONS[e.Category] || 'description') + '</i>'
                + '<div class="torry-fs-name">' + escapeHtml(e.Name) + '</div>'
                + '<div class="torry-fs-meta">' + escapeHtml(meta) + '</div>'
                + '<button type="button" class="torry-btn torry-btn-small" data-fs="move" data-path="' + escapeHtml(e.Path) + '">' + L('Déplacer…', 'Move…') + '</button>'
                + '<button type="button" class="torry-btn torry-btn-small" data-fs="rename" data-path="' + escapeHtml(e.Path) + '">' + L('Renommer…', 'Rename…') + '</button>'
                + '<button type="button" class="torry-btn torry-btn-small" data-fs="delete" data-path="' + escapeHtml(e.Path) + '" title="' + escapeHtml(L('Supprimer', 'Delete')) + '">' + L('Supprimer…', 'Delete…') + '</button>'
                + '<i class="md-icon torry-fs-chevron">' + (e.IsDirectory ? 'chevron_right' : '') + '</i>'
                + '</div>';
        });
        if (!(listing.Entries || []).length) {
            html += '<div class="torry-empty" style="padding:1em;">' + L('Dossier vide.', 'Empty folder.') + '</div>';
        }
        if (listing.Truncated) {
            html += '<div class="torry-note" style="padding:.5em .7em;">' + L('Liste tronquée (2000 éléments maximum).', 'List truncated (2000 items maximum).') + '</div>';
        }
        this.view.querySelector('.torry-fs-list').innerHTML = html;
        this.updateSelectionUi();
    };

    View.prototype.openDeleteFiles = function (paths) {
        var instance = this;
        paths = (paths || []).slice();
        var entries = paths.map(function (p) {
            return instance.findEntry(p) || { Name: p.split('/').pop(), Path: p, IsDirectory: false };
        });
        this.fsDelete = { root: this.fs.root, paths: paths };
        this.view.querySelector('.torry-fsdel-title').textContent = paths.length === 1
            ? L('Supprimer « ' + entries[0].Name + ' »', 'Delete “' + entries[0].Name + '”')
            : L('Supprimer ' + paths.length + ' éléments', 'Delete ' + paths.length + ' items');
        this.view.querySelector('.torry-fsdel-items').innerHTML = entries.map(function (e) {
            return '<div>• ' + escapeHtml(e.Name) + (e.IsDirectory ? ' <span class="torry-fs-meta">' + L('(dossier et tout son contenu)', '(folder and all its contents)') + '</span>' : '') + '</div>';
        }).join('');
        this.view.querySelector('.torry-fsdel-summary').textContent = L('Calcul de la taille…', 'Calculating size…');
        var input = this.view.querySelector('.torry-fsdel-confirm');
        input.value = '';
        this.view.querySelector('.torry-fsdel-mode').value = 'trash';
        this.updateDeleteMode();
        this.view.querySelector('.torry-fsdel-modal').hidden = false;
        Promise.all(paths.slice(0, 30).map(function (p) {
            return api('GET', 'Torry/Files/Analyze?Root=' + encodeURIComponent(instance.fs.root) + '&Path=' + encodeURIComponent(p))
                .then(function (a) { return a; }, function () { return null; });
        })).then(function (results) {
            var list = results.filter(function (a) { return !!a; });
            var files = list.reduce(function (n, a) { return n + (a.FileCount || 0); }, 0);
            var bytes = list.reduce(function (n, a) { return n + (a.TotalBytes || 0); }, 0);
            instance.view.querySelector('.torry-fsdel-summary').textContent = files + L(' fichier(s) · ', ' file(s) · ') + formatBytes(bytes);
        });
    };

    View.prototype.updateDeleteMode = function () {
        var toTrash = this.view.querySelector('.torry-fsdel-mode').value === 'trash';
        var days = this.trashRetention;
        this.view.querySelector('.torry-fsdel-definitive').hidden = toTrash;
        var note = this.view.querySelector('.torry-fsdel-trashnote');
        note.hidden = !toTrash;
        note.textContent = L('Les éléments disparaîtront de la bibliothèque Emby et resteront restaurables depuis la corbeille de l\'onglet Fichiers'
            + (days > 0 ? ' pendant ' + days + ' jour(s).' : '.') + ' Ils occupent toujours de la place sur le disque.',
            'The items will disappear from the Emby library and can be restored from the trash in the Files tab'
            + (days > 0 ? ' for ' + days + ' day(s).' : '.') + ' They still take up disk space.');
        var ok = this.view.querySelector('.torry-fsdel-ok');
        ok.textContent = toTrash ? L('Mettre à la corbeille', 'Move to trash') : L('Supprimer définitivement', 'Delete permanently');
        ok.className = 'torry-btn ' + (toTrash ? 'torry-btn-primary' : 'torry-btn-danger') + ' torry-fsdel-ok';
        ok.disabled = !toTrash && this.view.querySelector('.torry-fsdel-confirm').value.trim().toUpperCase() !== confirmWord();
        if (!toTrash) {
            var input = this.view.querySelector('.torry-fsdel-confirm');
            setTimeout(function () { input.focus(); }, 50);
        }
    };

    // ---- corbeille

    View.prototype.showTrash = function (on) {
        this.trashVisible = !!on;
        var view = this.view;
        view.querySelector('.torry-trash-panel').hidden = !on;
        ['.torry-fs-location', '.torry-fs-toolbar', '.torry-fs-list', '.torry-fs-mkdir', '.torry-fs-trash-open'].forEach(function (sel) {
            view.querySelectorAll(sel).forEach(function (el) {
                if (!el.closest('.torry-trash-panel')) {
                    el.hidden = !!on;
                }
            });
        });
        if (on) {
            this.loadTrash();
        } else {
            this.browse(this.fs.root, this.fs.path);
        }
    };

    View.prototype.loadTrash = function () {
        var instance = this;
        return api('GET', 'Torry/Trash').then(function (trash) {
            instance.trash = trash;
            instance.trashRetention = trash.RetentionDays;
            var entries = trash.Entries || [];
            instance.view.querySelector('.torry-trash-summary').textContent = entries.length
                ? entries.length + L(' élément(s) · ', ' item(s) · ') + formatBytes(trash.TotalBytes) + (trash.RetentionDays > 0
                    ? L(' · vidage automatique après ', ' · emptied automatically after ') + trash.RetentionDays + L(' jour(s)', ' day(s)')
                    : L(' · jamais vidée automatiquement', ' · never emptied automatically'))
                : '';
            instance.view.querySelector('.torry-trash-empty').disabled = entries.length === 0;
            var html = entries.map(function (e) {
                var origin = e.RootName + (e.OriginalPath ? ' › ' + e.OriginalPath.split('/').join(' › ') : '');
                var dates = L('supprimé le ', 'deleted on ') + new Date(e.DeletedUtc).toLocaleString(locale())
                    + (e.ExpiresUtc ? L(' · effacé le ', ' · erased on ') + new Date(e.ExpiresUtc).toLocaleDateString(locale()) : '');
                return '<div class="torry-fs-row">'
                    + '<i class="md-icon torry-fs-icon">' + (e.IsDirectory ? 'folder' : 'description') + '</i>'
                    + '<div class="torry-fs-name"><div>' + escapeHtml(e.Name) + '</div>'
                    + '<div class="torry-fs-meta" style="white-space:normal;">' + L('Origine : ', 'Origin: ') + escapeHtml(origin) + '<br>' + escapeHtml(dates) + '</div></div>'
                    + '<div class="torry-fs-meta">' + escapeHtml(e.FileCount + L(' fichier(s) · ', ' file(s) · ') + formatBytes(e.Bytes)) + '</div>'
                    + '<button type="button" class="torry-btn torry-btn-small" data-trash="restore" data-id="' + escapeHtml(e.Id) + '"'
                    + (e.CanRestore ? '' : ' disabled title="' + escapeHtml(L('Le dossier d\'origine n\'est plus configuré', 'The original folder is no longer configured')) + '"')
                    + '>' + L('Restaurer', 'Restore') + '</button>'
                    + '<button type="button" class="torry-btn torry-btn-small" data-trash="purge" data-id="' + escapeHtml(e.Id) + '">' + L('Supprimer…', 'Delete…') + '</button>'
                    + '</div>';
            }).join('');
            instance.view.querySelector('.torry-trash-list').innerHTML = html || '<div class="torry-empty" style="padding:1em;">' + L('La corbeille est vide.', 'The trash is empty.') + '</div>';
        }, function (err) {
            return readError(err).then(function (m) { instance.notifyFiles(m, true); });
        });
    };

    View.prototype.onTrashAction = function (action, id) {
        var instance = this;
        var entry = ((this.trash && this.trash.Entries) || []).filter(function (e) { return e.Id === id; })[0];
        if (!entry) {
            return;
        }
        if (action === 'restore') {
            api('POST', 'Torry/Trash/' + encodeURIComponent(id) + '/Restore', {}).then(function () {
                instance.notifyFiles(L('Restauration de « ' + entry.Name + ' » lancée.', 'Restoring “' + entry.Name + '”.'));
                instance.refreshOperations();
            }, function (err) {
                return readError(err).then(function (m) { instance.notifyFiles(m, true); });
            });
            return;
        }
        this.prompt(L('Supprimer définitivement « ' + entry.Name + ' » ? Saisissez SUPPRIMER', 'Permanently delete “' + entry.Name + '”? Type DELETE'), '').then(function (value) {
            if (!value) {
                return;
            }
            api('POST', 'Torry/Trash/' + encodeURIComponent(id) + '/Purge', { Confirmation: value.toUpperCase() }).then(function () {
                instance.notifyFiles(L('Suppression définitive de « ' + entry.Name + ' » lancée.', 'Permanently deleting “' + entry.Name + '”.'));
                instance.refreshOperations();
            }, function (err) {
                return readError(err).then(function (m) { instance.notifyFiles(m, true); });
            });
        });
    };

    View.prototype.emptyTrash = function () {
        var instance = this;
        this.prompt(L('Vider la corbeille ? Tout sera effacé définitivement. Saisissez SUPPRIMER', 'Empty the trash? Everything will be permanently erased. Type DELETE'), '').then(function (value) {
            if (!value) {
                return;
            }
            api('POST', 'Torry/Trash/Empty', { Confirmation: value.toUpperCase() }).then(function () {
                instance.notifyFiles(L('Vidage de la corbeille lancé.', 'Emptying the trash.'));
                instance.refreshOperations();
            }, function (err) {
                return readError(err).then(function (m) { instance.notifyFiles(m, true); });
            });
        });
    };

    View.prototype.confirmDeleteFiles = function () {
        var instance = this;
        var d = this.fsDelete;
        var toTrash = this.view.querySelector('.torry-fsdel-mode').value === 'trash';
        var confirmation = this.view.querySelector('.torry-fsdel-confirm').value.trim().toUpperCase();
        if (!d || (!toTrash && confirmation !== confirmWord())) {
            return;
        }
        this.view.querySelector('.torry-fsdel-modal').hidden = true;
        loading.show();
        var errors = [];
        var chain = Promise.resolve();
        d.paths.forEach(function (p) {
            chain = chain.then(function () {
                return (toTrash
                    ? api('POST', 'Torry/Files/Trash', { Root: d.root, Path: p })
                    : api('POST', 'Torry/Files/Delete', { Root: d.root, Path: p, Confirmation: confirmation }))
                    .then(null, function (err) {
                        return readError(err).then(function (msg) { errors.push(p.split('/').pop() + L(' : ', ': ') + msg); });
                    });
            });
        });
        chain.then(function () {
            loading.hide();
            var launched = d.paths.length - errors.length;
            instance.notifyFiles(launched + (toTrash
                    ? L(' élément(s) envoyé(s) à la corbeille.', ' item(s) moved to the trash.')
                    : L(' suppression(s) définitive(s) lancée(s).', ' permanent deletion(s) started.'))
                + (errors.length ? L(' Refusés : ', ' Rejected: ') + errors.join(L(' ; ', '; ')) : ''), errors.length > 0);
            instance.selectAll(false);
            instance.refreshOperations();
        });
    };

    View.prototype.toggleSelection = function (path, on) {
        if (on) {
            this.fs.selected[path] = true;
        } else {
            delete this.fs.selected[path];
        }
        this.updateSelectionUi();
    };

    View.prototype.selectAll = function (on) {
        var instance = this;
        this.fs.selected = {};
        if (on) {
            ((this.listing && this.listing.Entries) || []).forEach(function (e) { instance.fs.selected[e.Path] = true; });
        }
        this.view.querySelectorAll('.torry-fs-list .torry-fs-check').forEach(function (box) {
            box.checked = !!on;
        });
        this.updateSelectionUi();
    };

    View.prototype.updateSelectionUi = function () {
        var selected = this.fs.selected || {};
        var count = Object.keys(selected).length;
        var total = ((this.listing && this.listing.Entries) || []).length;
        this.view.querySelectorAll('.torry-fs-list .torry-fs-row[data-path]').forEach(function (row) {
            row.classList.toggle('is-selected', !!selected[row.getAttribute('data-path')]);
        });
        var all = this.view.querySelector('.torry-fs-all');
        all.checked = total > 0 && count === total;
        all.indeterminate = count > 0 && count < total;
        all.disabled = total === 0;
        this.view.querySelector('.torry-fs-selcount').textContent = count ? count + L(' élément(s) sélectionné(s)', ' item(s) selected') : '';
        var move = this.view.querySelector('.torry-fs-move-sel');
        move.disabled = count === 0;
        move.textContent = count > 1 ? L('Déplacer les ' + count + ' éléments…', 'Move ' + count + ' items…') : L('Déplacer la sélection…', 'Move selection…');
        this.view.querySelector('.torry-fs-clear-sel').disabled = count === 0;
        var del = this.view.querySelector('.torry-fs-delete-sel');
        del.disabled = count === 0;
        del.textContent = count > 1 ? L('Supprimer (' + count + ')…', 'Delete (' + count + ')…') : L('Supprimer…', 'Delete…');
    };

    View.prototype.findEntry = function (path) {
        return ((this.listing && this.listing.Entries) || []).filter(function (e) { return e.Path === path; })[0];
    };

    View.prototype.prompt = function (title, value) {
        var instance = this;
        var modal = this.view.querySelector('.torry-prompt-modal');
        var input = this.view.querySelector('.torry-prompt-input');
        this.view.querySelector('.torry-prompt-title').textContent = title;
        input.value = value || '';
        modal.hidden = false;
        setTimeout(function () { input.focus(); input.select(); }, 50);
        return new Promise(function (resolve) { instance.promptResolve = resolve; });
    };

    View.prototype.closePrompt = function (value) {
        this.view.querySelector('.torry-prompt-modal').hidden = true;
        var resolve = this.promptResolve;
        this.promptResolve = null;
        if (resolve) {
            resolve(value == null ? null : String(value).trim());
        }
    };

    View.prototype.createFolder = function () {
        var instance = this;
        this.prompt(L('Nouveau dossier', 'New folder'), '').then(function (name) {
            if (!name) {
                return;
            }
            api('POST', 'Torry/Files/Folder', { Root: instance.fs.root, Path: instance.fs.path, Name: name }).then(function () {
                return instance.browse(instance.fs.root, instance.fs.path);
            }, function (err) {
                return readError(err).then(function (m) { instance.notifyFiles(m, true); });
            });
        });
    };

    View.prototype.renameEntry = function (path) {
        var instance = this;
        var entry = this.findEntry(path);
        var current = entry ? entry.Name : path.split('/').pop();
        this.prompt(L('Renommer « ' + current + ' »', 'Rename “' + current + '”'), current).then(function (name) {
            if (!name || name === current) {
                return;
            }
            instance.submitMove(instance.fs.root, path, instance.fs.root, parentPath(path), name);
        });
    };

    View.prototype.notifyFiles = function (message, isError) {
        var box = this.view.querySelector('.torry-fs-message');
        box.innerHTML = '<div class="' + (isError ? 'torry-error' : 'torry-warn') + '">' + escapeHtml(message) + '</div>';
        clearTimeout(this.fsNoticeTimer);
        this.fsNoticeTimer = setTimeout(function () { box.innerHTML = ''; }, isError ? 12000 : 6000);
    };

    View.prototype.openMove = function (paths) {
        var instance = this;
        paths = (paths || []).slice();
        var entries = paths.map(function (p) {
            return instance.findEntry(p) || { Name: p.split('/').pop(), Path: p, IsDirectory: true };
        });
        var single = paths.length === 1;
        this.move = { sourceRoot: this.fs.root, sourcePaths: paths, entries: entries, root: null, path: '', analysis: null };
        this.view.querySelector('.torry-move-title').textContent = single
            ? L('Déplacer « ' + entries[0].Name + ' »', 'Move “' + entries[0].Name + '”')
            : L('Déplacer ' + paths.length + ' éléments', 'Move ' + paths.length + ' items');
        this.view.querySelector('.torry-move-name').value = single ? entries[0].Name : '';
        this.view.querySelector('.torry-move-name-step').hidden = !single;
        var items = this.view.querySelector('.torry-move-items');
        items.hidden = single;
        items.innerHTML = single ? '' : entries.map(function (e) {
            return '<div>• ' + escapeHtml(e.Name) + (e.IsDirectory ? ' <span class="torry-fs-meta">' + L('(dossier)', '(folder)') + '</span>' : '') + '</div>';
        }).join('');
        this.view.querySelector('.torry-move-summary').textContent = L('Analyse du contenu…', 'Analyzing contents…');
        this.view.querySelector('.torry-move-hint').textContent = '';
        this.view.querySelector('.torry-move-nodest').hidden = this.destinationRoots().length > 0;
        this.view.querySelector('.torry-move-modal').hidden = false;

        var analyze = function (p) {
            return api('GET', 'Torry/Files/Analyze?Root=' + encodeURIComponent(instance.fs.root) + '&Path=' + encodeURIComponent(p))
                .then(function (a) { return a; }, function () { return null; });
        };
        Promise.all(paths.slice(0, 30).map(analyze)).then(function (results) {
            var analysis = mergeAnalyses(results.filter(function (a) { return !!a; }), paths.length);
            instance.move.analysis = analysis;
            instance.view.querySelector('.torry-move-summary').textContent = single
                ? describeAnalysis(analysis, entries[0])
                : describeSelection(analysis, paths.length);
            instance.renderMoveRoots();
            var select = instance.view.querySelector('.torry-move-root');
            select.value = analysis && analysis.SuggestedRootId ? analysis.SuggestedRootId : instance.fs.root;
            if (!select.value && select.options.length) {
                select.selectedIndex = 0;
            }
            // Destination conseillée : on part de sa racine ; sinon du dossier courant.
            var startPath = (analysis && analysis.SuggestedRootId) ? '' : (select.value === instance.fs.root ? instance.fs.path : '');
            instance.browseMoveTarget(select.value, startPath);
        });
    };

    View.prototype.browseMoveTarget = function (rootId, path) {
        var instance = this;
        this.move.root = rootId;
        this.move.path = path || '';
        this.view.querySelector('.torry-move-root').value = rootId;
        this.renderMoveHint();
        var container = this.view.querySelector('.torry-move-folders');
        return api('GET', 'Torry/Files?Root=' + encodeURIComponent(rootId) + '&Path=' + encodeURIComponent(this.move.path)).then(function (listing) {
            instance.move.rootName = listing.RootName;
            instance.renderCrumbs(instance.view.querySelector('.torry-move-crumbs'), listing.RootName, listing.Path);
            var html = '';
            if (listing.Path) {
                html += '<div class="torry-fs-row"><i class="md-icon torry-fs-icon">arrow_upward</i><div class="torry-fs-name"><button type="button" data-path="'
                    + escapeHtml(parentPath(listing.Path)) + '">' + L('Remonter d\'un niveau', 'Up one level') + '</button></div></div>';
            }
            var folders = (listing.Entries || []).filter(function (e) { return e.IsDirectory; });
            folders.forEach(function (e) {
                var isSelf = instance.move.sourceRoot === rootId && instance.move.sourcePaths.some(function (p) {
                    return e.Path === p || e.Path.indexOf(p + '/') === 0;
                });
                html += '<div class="torry-fs-row"><i class="md-icon torry-fs-icon">folder</i><div class="torry-fs-name">'
                    + (isSelf ? escapeHtml(e.Name) + ' <span class="torry-fs-meta">' + L('(élément déplacé)', '(item being moved)') + '</span>'
                        : '<button type="button" data-path="' + escapeHtml(e.Path) + '">' + escapeHtml(e.Name) + '</button>')
                    + '</div>' + (isSelf ? '' : '<span class="torry-fs-meta">' + L('ouvrir ›', 'open ›') + '</span>') + '</div>';
            });
            if (!folders.length) {
                html += '<div class="torry-note" style="padding:.6em .7em;">' + (instance.move.sourcePaths.length > 1
                    ? L('Aucun sous-dossier : les éléments seront placés directement ici.', 'No subfolders: the items will be placed directly here.')
                    : L('Aucun sous-dossier : l\'élément sera placé directement ici.', 'No subfolders: the item will be placed directly here.')) + '</div>';
            }
            container.innerHTML = html;
            instance.updateMoveTarget();
        }, function (err) {
            return readError(err).then(function (m) {
                container.innerHTML = '<div class="torry-error">' + escapeHtml(m) + '</div>';
                instance.view.querySelector('.torry-move-ok').disabled = true;
            });
        });
    };

    View.prototype.renderMoveRoots = function () {
        var analysis = this.move.analysis;
        var compatible = (analysis && analysis.CompatibleContentTypes) || [];
        var html = '';
        (this.roots || []).forEach(function (r) {
            var label = r.Name + (r.ContentTypeLabel ? ' (' + r.ContentTypeLabel + ')' : '');
            if (analysis && r.Id === analysis.SuggestedRootId) {
                label += L(' — conseillé', ' — suggested');
            } else if (r.ContentType && compatible.length && compatible.indexOf(r.ContentType) < 0) {
                label += L(' — type différent', ' — different type');
            }
            if (!r.Available) {
                label += L(' — introuvable', ' — not found');
            }
            html += '<option value="' + escapeHtml(r.Id) + '">' + escapeHtml(label) + '</option>';
        });
        this.view.querySelector('.torry-move-root').innerHTML = html;
    };

    View.prototype.renderMoveHint = function () {
        var analysis = this.move.analysis;
        var root = (this.roots || []).filter(function (r) { return r.Id === this.move.root; }, this)[0];
        var hint = '';
        if (root && analysis && root.ContentType && analysis.CompatibleContentTypes && analysis.CompatibleContentTypes.length
            && analysis.CompatibleContentTypes.indexOf(root.ContentType) < 0) {
            hint = L('Attention : « ' + root.Name + ' » est une bibliothèque ' + (root.ContentTypeLabel || '') + ' ; Emby risque de ne pas afficher ce contenu.',
                'Warning: “' + root.Name + '” is a ' + (root.ContentTypeLabel || '') + ' library; Emby may not display this content.');
        } else if (root && root.Id === 'complete') {
            hint = L('Dossier des téléchargements terminés de Torry.', 'Torry\'s completed downloads folder.');
        }
        this.view.querySelector('.torry-move-hint').textContent = hint;
    };

    View.prototype.updateMoveTarget = function () {
        var single = this.move.sourcePaths.length === 1;
        var name = this.view.querySelector('.torry-move-name').value.trim();
        var folders = [this.move.rootName || ''].concat(this.move.path ? this.move.path.split('/') : []);
        var result = this.view.querySelector('.torry-move-result');
        result.innerHTML = escapeHtml(single ? L('Sera déplacé dans : ', 'Will be moved to: ')
                : this.move.sourcePaths.length + L(' éléments seront déplacés dans : ', ' items will be moved to: '))
            + '<strong>' + escapeHtml(folders.join(' › ')) + '</strong>'
            + (single && name ? '<span class="torry-fs-meta">' + escapeHtml(L('sous le nom « ' + name + ' »', 'as “' + name + '”')) + '</span>' : '');
        var ok = this.view.querySelector('.torry-move-ok');
        ok.disabled = single && !name;
        ok.textContent = L('Déplacer dans « ' + folders[folders.length - 1] + ' »', 'Move to “' + folders[folders.length - 1] + '”');
    };

    View.prototype.confirmMove = function () {
        var instance = this;
        var m = this.move;
        var single = m.sourcePaths.length === 1;
        var name = this.view.querySelector('.torry-move-name').value.trim();
        this.view.querySelector('.torry-move-modal').hidden = true;
        if (single) {
            this.submitMove(m.sourceRoot, m.sourcePaths[0], m.root, m.path, name === m.entries[0].Name ? '' : name);
            return;
        }
        // Plusieurs éléments : un déplacement par élément, exécutés l'un après l'autre côté serveur.
        loading.show();
        var errors = [];
        var chain = Promise.resolve();
        m.sourcePaths.forEach(function (p) {
            chain = chain.then(function () {
                return api('POST', 'Torry/Files/Move', { SourceRoot: m.sourceRoot, SourcePath: p, TargetRoot: m.root, TargetPath: m.path, NewName: '' })
                    .then(null, function (err) {
                        return readError(err).then(function (msg) { errors.push(p.split('/').pop() + L(' : ', ': ') + msg); });
                    });
            });
        });
        chain.then(function () {
            loading.hide();
            var launched = m.sourcePaths.length - errors.length;
            instance.notifyFiles(launched + L(' déplacement(s) lancé(s).', ' move(s) started.')
                + (errors.length ? L(' Refusés : ', ' Rejected: ') + errors.join(L(' ; ', '; ')) : L(' Suivez la progression ci-dessous.', ' Follow the progress below.')), errors.length > 0);
            instance.selectAll(false);
            instance.refreshOperations();
        });
    };

    View.prototype.submitMove = function (sourceRoot, sourcePath, targetRoot, targetPath, newName) {
        var instance = this;
        loading.show();
        api('POST', 'Torry/Files/Move', {
            SourceRoot: sourceRoot,
            SourcePath: sourcePath,
            TargetRoot: targetRoot,
            TargetPath: targetPath,
            NewName: newName || ''
        }).then(function () {
            instance.notifyFiles(L('Déplacement lancé. Suivez sa progression ci-dessous.', 'Move started. Follow its progress below.'));
            instance.refreshOperations();
        }, function (err) {
            return readError(err).then(function (m) { instance.notifyFiles(m, true); });
        }).then(function () { loading.hide(); });
    };

    View.prototype.refreshOperations = function () {
        var instance = this;
        return api('GET', 'Torry/Files/Operations').then(function (ops) {
            ops = ops || [];
            var json = JSON.stringify(ops);
            if (json === instance.lastOpsJson) {
                return;
            }
            var firstLoad = !instance.finishedOps;
            instance.finishedOps = instance.finishedOps || {};
            var newlyFinished = false;
            ops.forEach(function (o) {
                if ((o.State === 'Done' || o.State === 'Error') && !instance.finishedOps[o.Id]) {
                    instance.finishedOps[o.Id] = true;
                    newlyFinished = true;
                }
            });
            instance.lastOpsJson = json;
            instance.lastOps = ops;
            var html = ops.map(function (o) {
                var pct = o.BytesTotal > 0 ? Math.min(100, 100 * o.BytesDone / o.BytesTotal) : (o.State === 'Done' ? 100 : 0);
                var doneLabel = { delete: L('Supprimé', 'Deleted'), trash: L('À la corbeille', 'In trash'), restore: L('Restauré', 'Restored') }[o.Kind] || L('Terminé', 'Done');
                var label = {
                    Pending: L('En attente', 'Pending'),
                    Running: o.Copying ? L('Copie en cours', 'Copying') : L('En cours', 'In progress'),
                    Done: doneLabel,
                    Error: L('Erreur', 'Error')
                }[o.State] || o.State;
                return '<div class="torry-task"><div class="torry-task-head"><div class="torry-task-name">' + escapeHtml(o.Source) + '</div>'
                    + '<span class="' + (o.State === 'Error' ? 'torry-badge torry-badge-err' : (o.State === 'Done' ? 'torry-badge torry-badge-ok' : 'torry-badge')) + '">' + escapeHtml(label) + '</span></div>'
                    + (o.Kind === 'delete' ? '<div class="torry-note">' + escapeHtml(o.Target || L('Suppression définitive', 'Permanent deletion')) + '</div>' : '<div class="torry-note">→ ' + escapeHtml(o.Target) + '</div>')
                    + (o.State === 'Running' ? '<div class="torry-bar"><div style="width:' + pct.toFixed(1) + '%"></div></div><div class="torry-meta"><span>'
                        + escapeHtml(formatBytes(o.BytesDone) + ' / ' + formatBytes(o.BytesTotal)) + '</span></div>' : '')
                    + (o.Message ? '<div class="' + (o.State === 'Error' ? 'torry-error' : 'torry-note') + '">' + escapeHtml(o.Message) + '</div>' : '')
                    + '</div>';
            }).join('');
            instance.view.querySelector('.torry-fs-ops').innerHTML = html || '<div class="torry-empty" style="padding:.6em 0;">' + L('Aucun déplacement récent.', 'No recent moves.') + '</div>';
            if (newlyFinished && !firstLoad && instance.activeTab === 'files') {
                instance.browse(instance.fs.root, instance.fs.path);
                if (instance.trashVisible) {
                    instance.loadTrash();
                }
            }
        });
    };

    // ---- envoi de fichiers depuis l'ordinateur

    View.prototype.uploadsActive = function () {
        return (this.uploads || []).some(function (u) { return u.state === 'pending' || u.state === 'running'; });
    };

    // Met des fichiers en file : ils seront envoyés un par un dans le dossier affiché au moment du choix.
    View.prototype.enqueueUploads = function (files, skippedFolders) {
        var instance = this;
        if (skippedFolders) {
            this.notifyFiles(L('Les dossiers ne peuvent pas être envoyés : ouvrez-les et sélectionnez leurs fichiers.',
                'Folders cannot be uploaded: open them and select their files.'), true);
        }
        if (!files || !files.length) {
            return;
        }
        if (!this.fs.root) {
            this.notifyFiles(L('Choisissez d’abord un dossier.', 'Choose a folder first.'), true);
            return;
        }
        var root = (this.roots || []).filter(function (r) { return r.Id === instance.fs.root; })[0];
        var where = (root ? root.Name : '') + (this.fs.path ? ' › ' + this.fs.path.split('/').join(' › ') : '');
        files.forEach(function (file) {
            instance.uploads.push({
                key: newId(),
                file: file,
                root: instance.fs.root,
                path: instance.fs.path,
                where: where,
                state: 'pending',
                sent: 0
            });
        });
        window.addEventListener('beforeunload', this.beforeUnload);
        this.renderUploads();
        this.processUploads();
    };

    View.prototype.processUploads = function () {
        var instance = this;
        if (this.uploadRunning) {
            return;
        }
        var next = this.uploads.filter(function (u) { return u.state === 'pending'; })[0];
        if (!next) {
            window.removeEventListener('beforeunload', this.beforeUnload);
            return;
        }
        this.uploadRunning = true;
        this.uploadOne(next).then(function () {
            instance.uploadRunning = false;
            // Liste à jour si l'on regarde toujours le dossier qui vient de recevoir le fichier.
            if (next.state === 'done' && instance.activeTab === 'files' && !instance.trashVisible
                && instance.fs.root === next.root && instance.fs.path === next.path) {
                instance.browse(instance.fs.root, instance.fs.path);
            }
            instance.processUploads();
        });
    };

    View.prototype.uploadOne = function (u) {
        var instance = this;
        u.state = 'running';
        u.startedAt = Date.now();
        u.controller = typeof AbortController === 'function' ? new AbortController() : null;
        this.renderUploads();
        var signal = u.controller ? u.controller.signal : undefined;
        var chunkSize = 8 * 1024 * 1024;

        function sendFrom(offset, attempt) {
            if (u.state !== 'running') {
                return Promise.resolve();
            }
            if (offset >= u.file.size) {
                return api('POST', 'Torry/Upload/' + encodeURIComponent(u.id) + '/Complete', {});
            }
            var end = Math.min(u.file.size, offset + chunkSize);
            return uploadChunk(u.id, offset, u.file.slice(offset, end), signal).then(function (result) {
                u.sent = result.Received;
                instance.renderUploads();
                return sendFrom(result.Received, 0);
            }, function (err) {
                if (u.state === 'running' && attempt < UPLOAD_RETRIES && isRetryable(err)) {
                    u.retrying = true;
                    instance.renderUploads();
                    return delay(1000 * Math.pow(2, attempt)).then(function () {
                        u.retrying = false;
                        return sendFrom(offset, attempt + 1);
                    });
                }
                throw err;
            });
        }

        return api('POST', 'Torry/Upload/Start', { Root: u.root, Path: u.path, Name: u.file.name, Size: u.file.size }).then(function (session) {
            u.id = session.Id;
            chunkSize = session.ChunkSize || chunkSize;
            if (u.state !== 'running') {
                // Annulé pendant la préparation.
                return api('POST', 'Torry/Upload/' + encodeURIComponent(u.id) + '/Cancel', {});
            }
            return sendFrom(0, 0).then(function (done) {
                if (u.state !== 'running') {
                    return;
                }
                u.state = 'done';
                u.sent = u.file.size;
                u.message = (done && done.Message) || L('Envoyé.', 'Uploaded.');
            });
        }).catch(function (err) {
            if (u.state !== 'running') {
                return;
            }
            return readError(err).then(function (message) {
                u.state = 'error';
                u.message = message;
                if (u.id) {
                    api('POST', 'Torry/Upload/' + encodeURIComponent(u.id) + '/Cancel', {}).catch(function () { });
                }
            });
        }).then(function () {
            u.controller = null;
            u.file = u.state === 'done' || u.state === 'error' || u.state === 'canceled' ? { name: u.file.name, size: u.file.size } : u.file;
            instance.renderUploads();
        });
    };

    View.prototype.cancelUpload = function (key) {
        var u = (this.uploads || []).filter(function (x) { return x.key === key; })[0];
        if (!u || (u.state !== 'pending' && u.state !== 'running')) {
            return;
        }
        var wasRunning = u.state === 'running';
        u.state = 'canceled';
        u.message = L('Envoi annulé.', 'Upload canceled.');
        if (wasRunning) {
            if (u.controller) {
                u.controller.abort();
            }
            if (u.id) {
                api('POST', 'Torry/Upload/' + encodeURIComponent(u.id) + '/Cancel', {}).catch(function () { });
            }
        }
        this.renderUploads();
        if (!this.uploadsActive()) {
            window.removeEventListener('beforeunload', this.beforeUnload);
        }
    };

    View.prototype.clearUploads = function () {
        this.uploads = (this.uploads || []).filter(function (u) { return u.state === 'pending' || u.state === 'running'; });
        this.renderUploads();
    };

    View.prototype.renderUploads = function () {
        var box = this.view.querySelector('.torry-fs-uploads');
        var list = this.uploads || [];
        if (!box) {
            return;
        }
        if (!list.length) {
            box.hidden = true;
            box.innerHTML = '';
            return;
        }
        var html = list.map(function (u) {
            var size = u.file ? u.file.size : 0;
            var pct = size > 0 ? Math.min(100, 100 * u.sent / size) : (u.state === 'done' ? 100 : 0);
            var label = {
                pending: L('En attente', 'Waiting'),
                running: u.retrying ? L('Nouvel essai…', 'Retrying…') : L('Envoi en cours', 'Uploading'),
                done: L('Envoyé', 'Uploaded'),
                error: L('Erreur', 'Error'),
                canceled: L('Annulé', 'Canceled')
            }[u.state];
            var badge = u.state === 'error' ? 'torry-badge torry-badge-err' : (u.state === 'done' ? 'torry-badge torry-badge-ok' : 'torry-badge');
            var meta = [];
            if (u.state === 'running') {
                var elapsed = (Date.now() - u.startedAt) / 1000;
                var rate = elapsed > 0.5 ? u.sent / elapsed : 0;
                meta.push(formatBytes(u.sent) + ' / ' + formatBytes(size));
                if (rate > 0) {
                    meta.push(formatRate(rate));
                    meta.push(L('reste ', 'remaining ') + formatDuration((size - u.sent) / rate));
                }
            } else {
                meta.push(formatBytes(size));
            }
            return '<div class="torry-upload"><div class="torry-upload-head">'
                + '<i class="md-icon torry-fs-icon">file_upload</i>'
                + '<div class="torry-upload-name">' + escapeHtml(u.file ? u.file.name : '') + '</div>'
                + '<span class="' + badge + '">' + escapeHtml(label) + '</span>'
                + (u.state === 'pending' || u.state === 'running'
                    ? '<button type="button" class="torry-btn torry-btn-small" data-upload="cancel" data-key="' + escapeHtml(u.key) + '">' + L('Annuler', 'Cancel') + '</button>'
                    : '')
                + '</div>'
                + '<div class="torry-note">→ ' + escapeHtml(u.where) + '</div>'
                + (u.state === 'running' ? '<div class="torry-bar"><div style="width:' + pct.toFixed(1) + '%"></div></div>' : '')
                + '<div class="torry-meta">' + meta.map(function (m) { return '<span>' + escapeHtml(m) + '</span>'; }).join('') + '</div>'
                + (u.message ? '<div class="' + (u.state === 'error' ? 'torry-error' : 'torry-note') + '">' + escapeHtml(u.message) + '</div>' : '')
                + '</div>';
        }).join('');
        var active = list.filter(function (u) { return u.state === 'pending' || u.state === 'running'; }).length;
        html += '<div class="torry-uploads-foot"><span class="torry-note" style="margin:0;">'
            + escapeHtml(active
                ? L('Gardez cette page ouverte pendant l’envoi.', 'Keep this page open while uploading.')
                : L('Envois terminés.', 'Uploads finished.'))
            + '</span>'
            + (active < list.length ? '<button type="button" class="torry-btn torry-btn-small" data-upload="clear">' + L('Effacer les envois terminés', 'Clear finished uploads') + '</button>' : '')
            + '</div>';
        box.innerHTML = html;
        box.hidden = false;
    };

    // ---- réglages : dossiers de destination

    View.prototype.renderDestinationRows = function (destinations) {
        this.view.querySelector('.torry-dests').innerHTML = '';
        destinations.forEach(this.addDestinationRow, this);
    };

    View.prototype.addDestinationRow = function (d) {
        var row = document.createElement('div');
        row.className = 'torry-dest-row';
        row.setAttribute('data-id', d.Id || newId());
        var options = CONTENT_TYPES.map(function (t) {
            return '<option value="' + t[0] + '"' + (t[0] === d.ContentType ? ' selected' : '') + '>' + escapeHtml(L(t[1], t[2])) + '</option>';
        }).join('');
        row.innerHTML = '<input class="torry-input" data-dest="Name" type="text" placeholder="' + escapeHtml(L('Nom (ex. Films)', 'Name (e.g. Movies)')) + '" value="' + escapeHtml(d.Name || '') + '" />'
            + '<select class="torry-input" data-dest="ContentType">' + options + '</select>'
            + '<input class="torry-input" data-dest="Path" type="text" placeholder="/media/films" spellcheck="false" value="' + escapeHtml(d.Path || '') + '" />'
            + '<button type="button" class="torry-btn torry-btn-small" data-dest-remove="1">' + L('Retirer', 'Remove') + '</button>';
        this.view.querySelector('.torry-dests').appendChild(row);
    };

    View.prototype.collectDestinations = function () {
        var result = [];
        this.view.querySelectorAll('.torry-dest-row').forEach(function (row) {
            var name = row.querySelector('[data-dest="Name"]').value.trim();
            var path = row.querySelector('[data-dest="Path"]').value.trim();
            if (!name && !path) {
                return;
            }
            result.push({
                Id: row.getAttribute('data-id'),
                Name: name,
                ContentType: row.querySelector('[data-dest="ContentType"]').value,
                Path: path
            });
        });
        return result;
    };

    View.prototype.prepareLibraries = function () {
        var instance = this;
        var ok = window.confirm(L('Torry va créer un dossier par bibliothèque Emby (dans « bibliotheques », à côté du dossier « en cours ») '
            + 'et l\'ajouter comme emplacement supplémentaire de chaque bibliothèque. Vos dossiers existants ne sont pas modifiés. Continuer ?',
            'Torry will create one folder per Emby library (in “bibliotheques”, next to the “incomplete” folder) '
            + 'and add it as an extra location of each library. Your existing folders are not changed. Continue?'));
        if (!ok) {
            return;
        }
        var box = this.view.querySelector('.torry-prepare-result');
        box.innerHTML = '';
        loading.show();
        api('POST', 'Torry/Libraries/Prepare', {}).then(function (result) {
            var html = '<div class="torry-warn" style="margin-top:.8em;">' + escapeHtml(result.Message || L('Terminé.', 'Done.')) + '<ul style="margin:.4em 0 0;padding-left:1.2em;">';
            (result.Libraries || []).forEach(function (l) {
                var status = l.Error ? L('erreur : ', 'error: ') + l.Error
                    : (l.Attached ? L('emplacement ajouté à la bibliothèque', 'location added to the library')
                        : (l.AlreadyAttached ? L('déjà prête', 'already ready') : L('prête', 'ready')));
                html += '<li><strong>' + escapeHtml(l.Name) + '</strong> (' + escapeHtml(l.ContentTypeLabel || '') + ') → <code>'
                    + escapeHtml(l.Path || '') + '</code>' + L(' : ', ': ') + escapeHtml(status) + '</li>';
            });
            html += '</ul>';
            if ((result.RemovedDestinations || []).length) {
                html += '<div style="margin-top:.4em;">' + escapeHtml(L('Destinations retirées (Torry ne pouvait pas y écrire) : ', 'Destinations removed (Torry could not write to them): ')
                    + result.RemovedDestinations.join(', ')) + '.</div>';
            }
            box.innerHTML = html + '</div>';
            instance.view.querySelector('.torry-settings-message').innerHTML = '';
            instance.lastStatusJson = null;
            return Promise.all([instance.loadSettings(), instance.refresh()]);
        }, function (err) {
            return readError(err).then(function (m) {
                box.innerHTML = '<div class="torry-error" style="margin-top:.8em;">' + escapeHtml(m) + '</div>';
            });
        }).then(function () { loading.hide(); });
    };

    View.prototype.importLibraries = function () {
        var instance = this;
        api('GET', 'Torry/Libraries').then(function (libraries) {
            var existing = instance.collectDestinations().map(function (d) { return d.Path; });
            var names = instance.collectDestinations().map(function (d) { return d.Name.toLowerCase(); });
            var added = 0;
            (libraries || []).forEach(function (lib) {
                (lib.Locations || []).forEach(function (location, i) {
                    if (existing.indexOf(location) >= 0) {
                        return;
                    }
                    var name = lib.Name + ((lib.Locations || []).length > 1 ? ' ' + (i + 1) : '');
                    while (names.indexOf(name.toLowerCase()) >= 0) {
                        name += L(' bis', ' 2');
                    }
                    names.push(name.toLowerCase());
                    var type = CONTENT_TYPES.some(function (t) { return t[0] === lib.ContentType; }) ? lib.ContentType : 'mixed';
                    instance.addDestinationRow({ Id: newId(), Name: name, ContentType: type, Path: location });
                    added++;
                });
            });
            var message = instance.view.querySelector('.torry-settings-message');
            message.innerHTML = '<div class="torry-warn">' + escapeHtml(added
                ? added + L(' bibliothèque(s) ajoutée(s). Vérifiez puis cliquez sur « Enregistrer ».', ' library(ies) added. Check them, then click “Save”.')
                : L('Aucune nouvelle bibliothèque à importer.', 'No new library to import.')) + '</div>';
        }, function (err) {
            return readError(err).then(function (m) { instance.notify(m, true); });
        });
    };

    return View;
});
