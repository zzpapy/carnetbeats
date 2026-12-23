/* Carnet de beats - Copyright (c) 2026 Pace Gregory. Tous droits réservés. */
'use strict';

(function () {
    const banner = document.getElementById('install');
    const text = document.getElementById('install-text');
    const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    let prompt = null;
    let closed = false;

    try {
        closed = sessionStorage.getItem('carnetbeats.bandeau') === 'ferme';
    } catch (e) {
        closed = false;
    }

    // affiché dès l'ouverture sur téléphone, sans attendre Chrome
    if (phone && !installed && !closed) {
        banner.hidden = false;
    }

    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        prompt = event;
        if (!closed) {
            banner.hidden = false;
        }
    });

    window.addEventListener('appinstalled', () => { banner.hidden = true; });

    document.getElementById('install-btn').addEventListener('click', async () => {
        if (prompt) {
            prompt.prompt();
            await prompt.userChoice;
            prompt = null;
            return;
        }
        text.textContent = /iPhone|iPad|iPod/i.test(navigator.userAgent)
            ? 'Dans Safari : bouton Partager, puis « Sur l\'écran d\'accueil ».'
            : 'Menu ⋮ du navigateur, puis « Installer l\'application » ou « Ajouter à l\'écran d\'accueil ».';
    });

    document.getElementById('install-close').addEventListener('click', () => {
        banner.hidden = true;
        closed = true;
        try {
            sessionStorage.setItem('carnetbeats.bandeau', 'ferme');
        } catch (e) {
            // stockage indisponible : le bandeau reviendra
        }
    });

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js').catch(() => {});
    }
}());
