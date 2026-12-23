/* Carnet de beats - Copyright (c) 2026 Pace Gregory. Tous droits réservés. */
'use strict';

(function () {
    const STEPS = 16;
    const STORE = 'carnetbeats.v1';
    const DRAFT = 'carnetbeats.brouillon';
    const INSTRUMENTS = [
        { id: 'kick', label: 'Kick', note: 36 },
        { id: 'clap', label: 'Clap', note: 39 },
        { id: 'hihat', label: 'Hi-hat', note: 42 },
        { id: 'snare', label: 'Snare', note: 38 },
    ];

    const $ = (id) => document.getElementById(id);
    const grid = $('grid');
    const tempoInput = $('tempo');
    const nameInput = $('name');

    let pattern = emptyPattern();
    let cells = {};
    let audio = null;
    let noise = null;
    let timer = null;
    let nextTime = 0;
    let step = 0;

    function emptyPattern() {
        return Object.fromEntries(INSTRUMENTS.map((i) => [i.id, Array(STEPS).fill(false)]));
    }

    function read(key, fallback) {
        try {
            return JSON.parse(localStorage.getItem(key)) || fallback;
        } catch (e) {
            return fallback;
        }
    }

    function write(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            return false;
        }
    }

    function say(text) {
        $('message').textContent = text;
    }

    function saveDraft() {
        write(DRAFT, { name: nameInput.value, tempo: Number(tempoInput.value), pattern });
    }

    function load(beat) {
        pattern = emptyPattern();
        INSTRUMENTS.forEach((i) => {
            (beat.pattern[i.id] || []).slice(0, STEPS).forEach((on, n) => { pattern[i.id][n] = !!on; });
        });
        nameInput.value = beat.name || '';
        tempoInput.value = beat.tempo || 130;
        $('tempo-value').textContent = tempoInput.value;
        paint();
    }

    function paint() {
        INSTRUMENTS.forEach((i) => {
            cells[i.id].forEach((cell, n) => cell.setAttribute('aria-pressed', String(pattern[i.id][n])));
        });
    }

    function buildGrid() {
        INSTRUMENTS.forEach((inst) => {
            const row = document.createElement('div');
            row.className = 'row';
            const label = document.createElement('span');
            label.textContent = inst.label;
            const steps = document.createElement('div');
            steps.className = 'steps';
            cells[inst.id] = [];
            for (let n = 0; n < STEPS; n++) {
                const cell = document.createElement('button');
                cell.type = 'button';
                cell.className = 'cell' + (Math.floor(n / 4) % 2 ? ' alt' : '');
                cell.setAttribute('aria-label', inst.label + ', case ' + (n + 1));
                cell.addEventListener('click', () => {
                    pattern[inst.id][n] = !pattern[inst.id][n];
                    paint();
                    saveDraft();
                });
                cells[inst.id].push(cell);
                steps.appendChild(cell);
            }
            row.append(label, steps);
            grid.appendChild(row);
        });
    }

    // ---- Sons (synthétisés, aucun fichier audio) ----

    function initAudio() {
        if (!audio) {
            audio = new (window.AudioContext || window.webkitAudioContext)();
            noise = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate);
            const data = noise.getChannelData(0);
            for (let i = 0; i < data.length; i++) {
                data[i] = Math.random() * 2 - 1;
            }
        }
        audio.resume();
    }

    function envelope(time, level, duration) {
        const gain = audio.createGain();
        gain.gain.setValueAtTime(level, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        gain.connect(audio.destination);
        return gain;
    }

    function burst(time, type, frequency, level, duration) {
        const source = audio.createBufferSource();
        source.buffer = noise;
        const filter = audio.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = frequency;
        source.connect(filter).connect(envelope(time, level, duration));
        source.start(time);
        source.stop(time + duration);
    }

    function tone(time, from, to, level, duration) {
        const osc = audio.createOscillator();
        osc.frequency.setValueAtTime(from, time);
        osc.frequency.exponentialRampToValueAtTime(to, time + duration);
        osc.connect(envelope(time, level, duration));
        osc.start(time);
        osc.stop(time + duration);
    }

    const SOUNDS = {
        kick: (t) => tone(t, 150, 45, 0.9, 0.35),
        clap: (t) => [0, 0.012, 0.024].forEach((d) => burst(t + d, 'bandpass', 1500, 0.5, 0.12)),
        hihat: (t) => burst(t, 'highpass', 7000, 0.3, 0.05),
        snare: (t) => { burst(t, 'highpass', 1800, 0.45, 0.18); tone(t, 220, 160, 0.4, 0.1); },
    };

    // ---- Lecture ----

    function schedule() {
        while (nextTime < audio.currentTime + 0.12) {
            const current = step;
            const time = nextTime;
            INSTRUMENTS.forEach((i) => {
                if (pattern[i.id][current]) {
                    SOUNDS[i.id](time);
                }
            });
            setTimeout(() => highlight(current), Math.max(0, (time - audio.currentTime) * 1000));
            nextTime += 60 / Number(tempoInput.value) / 4;
            step = (step + 1) % STEPS;
        }
    }

    function highlight(current) {
        INSTRUMENTS.forEach((i) => {
            cells[i.id].forEach((cell, n) => cell.classList.toggle('now', timer !== null && n === current));
        });
    }

    function togglePlay() {
        if (timer !== null) {
            clearInterval(timer);
            timer = null;
            highlight(-1);
            $('play').textContent = '▶ Lecture';
            return;
        }
        initAudio();
        step = 0;
        nextTime = audio.currentTime + 0.05;
        timer = setInterval(schedule, 25);
        $('play').textContent = '■ Stop';
    }

    // ---- Beats enregistrés ----

    function currentName() {
        return nameInput.value.trim() || 'mon beat';
    }

    function renderList() {
        const list = $('beats');
        const beats = read(STORE, []);
        list.textContent = '';
        if (!beats.length) {
            const li = document.createElement('li');
            li.textContent = 'Aucun beat enregistré.';
            list.appendChild(li);
            return;
        }
        beats.forEach((beat) => {
            const li = document.createElement('li');
            const open = document.createElement('button');
            open.type = 'button';
            open.className = 'open';
            open.textContent = beat.name + ' · ' + beat.tempo;
            open.addEventListener('click', () => {
                load(beat);
                saveDraft();
                say('« ' + beat.name + ' » ouvert.');
            });
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.textContent = '✕';
            remove.setAttribute('aria-label', 'Supprimer ' + beat.name);
            remove.addEventListener('click', () => {
                if (confirm('Supprimer « ' + beat.name + ' » ?')) {
                    write(STORE, read(STORE, []).filter((b) => b.name !== beat.name));
                    renderList();
                }
            });
            li.append(open, remove);
            list.appendChild(li);
        });
    }

    function save() {
        const name = currentName();
        const beats = read(STORE, []);
        const index = beats.findIndex((b) => b.name === name);
        if (index >= 0 && !confirm('Remplacer « ' + name + ' » ?')) {
            return;
        }
        const beat = { name, tempo: Number(tempoInput.value), pattern };
        if (index >= 0) {
            beats[index] = beat;
        } else {
            beats.unshift(beat);
        }
        const ok = write(STORE, JSON.parse(JSON.stringify(beats)));
        say(ok ? '« ' + name + ' » enregistré sur cet appareil.' : 'Enregistrement impossible sur cet appareil.');
        renderList();
    }

    async function exportMidi() {
        const tracks = INSTRUMENTS.map((i) => ({ note: i.note, steps: pattern[i.id] }));
        if (!tracks.some((t) => t.steps.includes(true))) {
            say('Cochez au moins une case avant d\'exporter.');
            return;
        }
        const blob = new Blob([window.buildMidi(Number(tempoInput.value), tracks)], { type: 'audio/midi' });
        const filename = currentName().replace(/[\\/:*?"<>|]+/g, '-') + '.mid';

        // fenêtre « Enregistrer sous » : on choisit l'emplacement
        if (window.showSaveFilePicker) {
            try {
                const handle = await window.showSaveFilePicker({
                    suggestedName: filename,
                    types: [{ description: 'Fichier MIDI', accept: { 'audio/midi': ['.mid'] } }]
                });
                const stream = await handle.createWritable();
                await stream.write(blob);
                await stream.close();
                say('Fichier ' + handle.name + ' enregistré.');
            } catch (e) {
                if (e.name !== 'AbortError') {
                    say('Enregistrement impossible : ' + e.message);
                }
            }
            return;
        }

        // navigateur sans fenêtre de choix : téléchargement
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        say('Fichier ' + link.download + ' exporté.');
    }

    buildGrid();
    load(read(DRAFT, { pattern: {} }));
    renderList();

    $('play').addEventListener('click', togglePlay);
    $('save').addEventListener('click', save);
    $('export').addEventListener('click', exportMidi);
    $('clear').addEventListener('click', () => {
        if (confirm('Effacer toutes les cases ?')) {
            pattern = emptyPattern();
            paint();
            saveDraft();
        }
    });
    tempoInput.addEventListener('input', () => {
        $('tempo-value').textContent = tempoInput.value;
        saveDraft();
    });
    nameInput.addEventListener('input', saveDraft);
}());
