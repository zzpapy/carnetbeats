/* Carnet de beats - Copyright (c) 2026 Pace Gregory. Tous droits réservés. */
'use strict';

(function () {
    const ROOT = '/dav/';
    const KEY = 'carnetbeats.cloud';
    const $ = (id) => document.getElementById(id);
    const dialog = $('cloud');

    let file = null;
    let folder = ROOT;
    let names = [];
    let authorization = null;

    try {
        authorization = localStorage.getItem(KEY);
    } catch (e) {
        authorization = null;
    }

    function info(text) {
        $('cloud-info').textContent = text;
    }

    function forget() {
        authorization = null;
        try {
            localStorage.removeItem(KEY);
        } catch (e) {
            // stockage indisponible
        }
    }

    function basic(email, password) {
        const bytes = new TextEncoder().encode(email + ':' + password);
        return 'Basic ' + btoa(String.fromCharCode(...bytes));
    }

    function request(method, path, headers, body) {
        // credentials « omit » : pas de popup de mot de passe du navigateur
        return fetch(path, {
            method,
            body,
            credentials: 'omit',
            cache: 'no-store',
            headers: Object.assign({ Authorization: authorization }, headers)
        });
    }

    function showLogin(text) {
        $('cloud-login').hidden = false;
        $('cloud-browse').hidden = true;
        info(text);
    }

    function decode(part) {
        try {
            return decodeURIComponent(part);
        } catch (e) {
            return part;
        }
    }

    function entries(xml, path) {
        const current = decode(path).replace(/\/+$/, '');
        const found = [];
        const responses = new DOMParser().parseFromString(xml, 'application/xml').getElementsByTagNameNS('DAV:', 'response');
        for (const response of responses) {
            const href = response.getElementsByTagNameNS('DAV:', 'href')[0];
            if (!href) {
                continue;
            }
            const pathname = new URL(href.textContent.trim(), location.origin).pathname.replace(/\/+$/, '');
            if (decode(pathname) === current) {
                continue;
            }
            found.push({
                name: decode(pathname.split('/').pop()),
                path: pathname + '/',
                folder: response.getElementsByTagNameNS('DAV:', 'collection').length > 0
            });
        }
        return found;
    }

    async function open(path) {
        $('cloud-login').hidden = true;
        $('cloud-browse').hidden = true;
        info('Ouverture de Mon cloud…');
        let response;
        try {
            response = await request('PROPFIND', path, { Depth: '1' });
        } catch (e) {
            info('Mon cloud est injoignable.');
            return;
        }
        if (response.status === 401 || response.status === 403) {
            forget();
            showLogin('E-mail ou mot de passe refusé.');
            return;
        }
        if (response.status !== 207) {
            info('Mon cloud a répondu : erreur ' + response.status + '.');
            return;
        }
        const items = entries(await response.text(), path);
        folder = path;
        names = items.filter((i) => !i.folder).map((i) => i.name);

        const list = $('cloud-folders');
        list.textContent = '';
        const add = (label, target) => {
            const li = document.createElement('li');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'open';
            button.textContent = label;
            button.addEventListener('click', () => open(target));
            li.appendChild(button);
            list.appendChild(li);
        };
        if (path !== ROOT) {
            add('⬅ Retour', path.replace(/[^/]+\/$/, ''));
        }
        items.filter((i) => i.folder)
            .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
            .forEach((i) => add('📁 ' + i.name, i.path));

        const here = path === ROOT ? 'Mon cloud' : decode(path.replace(/\/$/, '').split('/').pop());
        $('cloud-path').textContent = here + ' — ' + file.name;
        $('cloud-browse').hidden = false;
        info('');
    }

    async function save() {
        if (names.includes(file.name) && !confirm('« ' + file.name + ' » existe déjà ici. Le remplacer ?')) {
            info('Non enregistré. Changez le nom du beat pour garder les deux.');
            return;
        }
        info('Enregistrement…');
        $('cloud-save').disabled = true;
        try {
            const response = await request('PUT', folder + encodeURIComponent(file.name),
                { 'Content-Type': file.blob.type }, file.blob);
            if (response.ok) {
                dialog.close();
                $('message').textContent = file.name + ' enregistré sur Mon cloud.';
            } else {
                info('Enregistrement refusé : erreur ' + response.status + '.');
            }
        } catch (e) {
            info('Mon cloud est injoignable.');
        }
        $('cloud-save').disabled = false;
    }

    $('export-cloud').addEventListener('click', async () => {
        file = await window.beatMidi();
        if (!file) {
            return;
        }
        dialog.showModal();
        if (authorization) {
            open(ROOT);
        } else {
            showLogin('');
        }
    });

    $('cloud-login').addEventListener('submit', (event) => {
        event.preventDefault();
        authorization = basic($('cloud-email').value.trim(), $('cloud-password').value);
        $('cloud-password').value = '';
        try {
            localStorage.setItem(KEY, authorization);
        } catch (e) {
            // stockage indisponible : la connexion sera redemandée
        }
        open(ROOT);
    });

    $('cloud-save').addEventListener('click', save);
    $('cloud-close').addEventListener('click', () => dialog.close());
    $('cloud-logout').addEventListener('click', () => {
        forget();
        showLogin('Compte oublié sur cet appareil.');
    });
}());
