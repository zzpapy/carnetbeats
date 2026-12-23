/* Carnet de beats - Copyright (c) 2026 Pace Gregory. Tous droits réservés. */
'use strict';

// Fichier MIDI standard : une mesure de 16 pas, batterie sur le canal 10.
(function (root) {
    const TICKS = 96;          // par noire
    const STEP = TICKS / 4;    // une case = une double croche

    function varLength(value) {
        const bytes = [value & 0x7f];
        while ((value >>= 7) > 0) {
            bytes.unshift((value & 0x7f) | 0x80);
        }
        return bytes;
    }

    function uint32(n) {
        return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
    }

    function chunk(type, data) {
        return [...type].map((c) => c.charCodeAt(0)).concat(uint32(data.length), data);
    }

    // tracks : [{ note: 36, steps: [true, false, …] }]
    function buildMidi(tempo, tracks) {
        const events = [];
        tracks.forEach(({ note, steps }) => {
            steps.forEach((on, i) => {
                if (on) {
                    events.push({ tick: i * STEP, data: [0x99, note, 100] });
                    events.push({ tick: (i + 1) * STEP, data: [0x89, note, 0] });
                }
            });
        });
        // à instant égal, les fins de note passent avant les débuts
        events.sort((a, b) => a.tick - b.tick || a.data[0] - b.data[0]);

        const mpqn = Math.round(60000000 / tempo);
        const data = [0, 0xff, 0x51, 3, (mpqn >> 16) & 255, (mpqn >> 8) & 255, mpqn & 255];
        let last = 0;
        events.forEach((e) => {
            data.push(...varLength(e.tick - last), ...e.data);
            last = e.tick;
        });
        data.push(...varLength(16 * STEP - last), 0xff, 0x2f, 0);

        return new Uint8Array(chunk('MThd', [0, 0, 0, 1, 0, TICKS]).concat(chunk('MTrk', data)));
    }

    root.buildMidi = buildMidi;
}(typeof window !== 'undefined' ? window : globalThis));
