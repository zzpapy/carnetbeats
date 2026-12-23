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

    const button = document.getElementById('install-btn');
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    let waiting = null;

    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        prompt = event;
        if (!closed) {
            banner.hidden = false;
        }
        if (waiting) {
            waiting();
        }
    });

    window.addEventListener('appinstalled', () => { banner.hidden = true; });

    async function install() {
        const event = prompt;
        prompt = null;
        await event.prompt();
        await event.userChoice;
    }

    button.addEventListener('click', async () => {
        if (ios) {
            // iOS ne permet pas à un site de lancer l'installation
            text.textContent = 'Dans Safari : bouton Partager, puis « Sur l\'écran d\'accueil ».';
            return;
        }
        button.disabled = true;
        if (!prompt) {
            // Chrome n'a pas encore fourni l'invite : on l'attend quelques secondes
            await new Promise((resolve) => {
                waiting = resolve;
                setTimeout(resolve, 4000);
            });
            waiting = null;
        }
        if (prompt) {
            await install();
        } else {
            text.textContent = 'Installation non proposée : l\'appli est peut-être déjà installée.';
        }
        button.disabled = false;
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
