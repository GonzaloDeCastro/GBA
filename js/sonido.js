// PAMPA SALVAJE (web) - musica sintetizada (mismas melodias que el original) y efectos.
'use strict';

const Snd = (() => {
    let ac = null, master = null, musicGain = null, sfxGain = null;
    const buffers = new Map();
    let song = null, timer = null, nextTime = 0, row = 0, orderPos = 0;
    const channels = [null, null, null, null];
    let muted = false;

    const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
    function freq(name) {
        const oct = +name.slice(-1), n = NOTE[name.slice(0, -1)];
        return 440 * Math.pow(2, (oct - 4) + (n - 9) / 12);
    }

    // Cuerda pulsada (Karplus-Strong), como los instrumentos del original
    function pluck(f, dur, damp, smooth, bright) {
        const sr = ac.sampleRate, n = Math.floor(sr * dur);
        const N = Math.max(2, Math.round(sr / f));
        let buf = new Float32Array(N);
        for (let i = 0; i < N; i++) buf[i] = Math.random() * 2 - 1;
        for (let s = 0; s < smooth; s++) {
            const b2 = new Float32Array(N);
            for (let i = 0; i < N; i++) b2[i] = (buf[i] + buf[(i + 1) % N]) / 2;
            buf = b2;
        }
        const out = ac.createBuffer(1, n, sr), d = out.getChannelData(0);
        let peak = 0;
        for (let i = 0; i < n; i++) {
            const a = buf[i % N], b = buf[(i + 1) % N];
            d[i] = a * bright + (a + b) / 2 * (1 - bright);
            buf[i % N] = (a + b) / 2 * damp;
            peak = Math.max(peak, Math.abs(d[i]));
        }
        const fade = Math.floor(sr * 0.02);
        for (let i = 0; i < n; i++) {
            d[i] /= peak || 1;
            if (i > n - fade) d[i] *= (n - i) / fade;
        }
        return out;
    }

    function bombo() {
        const sr = ac.sampleRate, n = Math.floor(sr * 0.5);
        const out = ac.createBuffer(1, n, sr), d = out.getChannelData(0);
        let ph = 0;
        for (let i = 0; i < n; i++) {
            const t = i / sr;
            const f = 42 + 95 * Math.exp(-t / 0.05);
            ph += 2 * Math.PI * f / sr;
            let v = Math.sin(ph) * Math.exp(-t / 0.12);
            if (t < 0.008) v += (Math.random() * 2 - 1) * (1 - t / 0.008) * 0.5;
            d[i] = v;
        }
        return out;
    }

    function sample(inst, note) {
        const key = inst + note;
        if (!buffers.has(key)) {
            let b;
            if (inst === 'bombo') b = bombo();
            else if (inst === 'guitarra') b = pluck(freq(note), 1.4, 0.996, 1, 0);
            else if (inst === 'charango') b = pluck(freq(note), 0.9, 0.995, 0, 0.35);
            else b = pluck(freq(note), 1.4, 0.994, 3, 0);
            buffers.set(key, b);
        }
        return buffers.get(key);
    }

    // ---------------------------------------------------------- canciones
    const CHORDS = {
        Am: { tones: ['A3', 'C4', 'E4'], root: 'A2', fifth: 'E3' },
        Dm: { tones: ['D4', 'F4', 'A3'], root: 'D2', fifth: 'A2' },
        E: { tones: ['E3', 'G#3', 'B3'], root: 'E2', fifth: 'B2' },
        C: { tones: ['C4', 'E4', 'G4'], root: 'C3', fifth: 'G2' },
        G: { tones: ['G3', 'B3', 'D4'], root: 'G2', fifth: 'D3' },
        Em: { tones: ['E3', 'G3', 'B3'], root: 'E2', fifth: 'B2' },
        D: { tones: ['D4', 'F#4', 'A4'], root: 'D2', fifth: 'A2' },
    };

    function pattern(chords, melody, picking, bomboRows, melVol = 60) {
        const toks = melody.trim().split(/\s+/);
        const rows = [];
        chords.forEach((name, bar) => {
            const ch = CHORDS[name];
            for (let r = 0; r < 6; r++) {
                const cells = [null, null, null, null];
                const tok = toks[bar * 6 + r];
                if (tok !== '-') cells[0] = ['charango', tok, melVol];
                const pk = picking[r];
                if (pk !== null) cells[1] = ['guitarra', ch.tones[pk], r === 0 ? 56 : 42];
                if (r === 0) cells[2] = ['bajo', ch.root, 64];
                else if (r === 3) cells[2] = ['bajo', ch.fifth, 52];
                if (bomboRows[r] !== undefined) cells[3] = ['bombo', 'C3', bomboRows[r]];
                rows.push(cells);
            }
        });
        return rows;
    }

    const SONGS = {
        chacarera: (() => {
            const picking = [0, null, 1, 2, 1, null];
            const bomboRows = { 0: 64, 3: 48, 5: 32 };
            const a = 'E4 - E4 D4 C4 D4  E4 - C4 - A3 -  D4 - F4 E4 D4 C4  B3 - - E4 - -  ' +
                      'E4 - E4 D4 C4 D4  F4 - E4 D4 C4 B3  G#3 - B3 - E4 -  A3 - - - - -';
            const b = 'E4 - G4 - E4 -  C4 - E4 D4 C4 -  D4 - G4 F4 D4 -  B3 - D4 - G3 -  ' +
                      'F4 - A4 - F4 -  E4 - B3 - G#3 -  A3 - C4 - E4 -  A4 - - E4 - -';
            const pa = pattern(['Am', 'Am', 'Dm', 'E', 'Am', 'Dm', 'E', 'Am'], a, picking, bomboRows);
            const pb = pattern(['C', 'C', 'G', 'G', 'Dm', 'E', 'Am', 'Am'], b, picking, bomboRows);
            return { rowDur: 6 * 2.5 / 75, patterns: [pa, pb], order: [0, 1, 0, 1] };
        })(),
        malambo: (() => {
            const picking = [0, 1, 2, 1, 2, 1];
            const bomboRows = { 0: 64, 1: 28, 2: 36, 3: 56, 4: 28, 5: 44 };
            const m = 'B4 G4 E4 G4 B4 G4  E4 G4 B4 - A4 G4  G4 E4 C4 E4 G4 E4  A4 F#4 D4 F#4 A4 F#4  ' +
                      'B4 G4 E4 G4 B4 G4  G4 E4 C4 - D4 E4  F#4 A4 D4 - F#4 A4  E4 - - B3 - -';
            const p = pattern(['Em', 'Em', 'C', 'D', 'Em', 'C', 'D', 'Em'], m, picking, bomboRows, 62);
            return { rowDur: 6 * 2.5 / 112, patterns: [p], order: [0, 0] };
        })(),
    };

    function playCell(ch, cell, t) {
        const prev = channels[ch];
        if (prev) {                     // la nota nueva corta a la anterior del mismo canal
            prev.g.gain.setTargetAtTime(0, t, 0.008);
            prev.src.stop(t + 0.06);
        }
        const [inst, note, vol] = cell;
        const src = ac.createBufferSource();
        src.buffer = sample(inst, note);
        const g = ac.createGain();
        const mix = { charango: 0.32, guitarra: 0.22, bajo: 0.34, bombo: 0.42 }[inst];
        g.gain.value = (vol / 64) * mix;
        src.connect(g).connect(musicGain);
        src.start(t);
        channels[ch] = { src, g };
    }

    function tick() {
        if (!song) return;
        while (nextTime < ac.currentTime + 0.15) {
            const pat = song.patterns[song.order[orderPos]];
            const cells = pat[row];
            cells.forEach((cell, ch) => { if (cell) playCell(ch, cell, nextTime); });
            nextTime += song.rowDur;
            if (++row >= pat.length) { row = 0; orderPos = (orderPos + 1) % song.order.length; }
        }
    }

    function init() {
        if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ac.destination);
        musicGain = ac.createGain(); musicGain.connect(master);
        sfxGain = ac.createGain(); sfxGain.gain.value = 0.5; sfxGain.connect(master);
    }

    function play(name, volume) {
        if (!ac) return;
        stopMusic();
        song = SONGS[name];
        musicGain.gain.value = volume;
        row = 0; orderPos = 0;
        nextTime = ac.currentTime + 0.05;
        tick();
        timer = setInterval(tick, 25);
    }

    function stopMusic() {
        if (timer) clearInterval(timer);
        timer = null; song = null;
        if (!ac) return;
        for (let i = 0; i < 4; i++) {
            const ch = channels[i];
            if (ch) { ch.g.gain.setTargetAtTime(0, ac.currentTime, 0.02); ch.src.stop(ac.currentTime + 0.1); }
            channels[i] = null;
        }
    }

    // ---------------------------------------------------------- efectos
    function tone(f0, f1, dur, type = 'square', vol = 0.25, delay = 0) {
        if (!ac) return;
        const t = ac.currentTime + delay;
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(sfxGain);
        o.start(t); o.stop(t + dur + 0.02);
    }

    function noise(dur, vol, filterF, delay = 0) {
        if (!ac) return;
        const t = ac.currentTime + delay;
        const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
        const src = ac.createBufferSource(); src.buffer = b;
        const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterF;
        const g = ac.createGain(); g.gain.value = vol;
        src.connect(f).connect(g).connect(sfxGain);
        src.start(t);
    }

    const SFX = {
        cursor: () => tone(880, 880, 0.04, 'square', 0.08),
        ok: () => { tone(660, 660, 0.05, 'square', 0.1); tone(990, 990, 0.07, 'square', 0.1, 0.05); },
        back: () => tone(500, 300, 0.08, 'square', 0.1),
        hit: () => { noise(0.18, 0.7, 1800); tone(180, 60, 0.18, 'triangle', 0.5); },
        throw: () => noise(0.4, 0.25, 3000),
        shake: () => tone(300, 260, 0.08, 'triangle', 0.3),
        caught: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'square', 0.12, i * 0.1)),
        broke: () => { noise(0.25, 0.5, 2500); tone(400, 150, 0.25, 'sawtooth', 0.12); },
        faint: () => tone(440, 90, 0.5, 'triangle', 0.3),
        heal: () => [523, 784, 659, 1047].forEach((f, i) => tone(f, f, 0.14, 'sine', 0.2, i * 0.12)),
        encounter: () => { for (let i = 0; i < 6; i++) tone(300 + i * 120, 300 + i * 120, 0.06, 'square', 0.1, i * 0.05); },
        bump: () => tone(120, 90, 0.07, 'triangle', 0.25),
        door: () => { tone(330, 220, 0.12, 'triangle', 0.25); tone(220, 330, 0.12, 'triangle', 0.2, 0.12); },
        win: () => [784, 784, 784, 1047].forEach((f, i) => tone(f, f, i === 3 ? 0.4 : 0.1, 'square', 0.12, i * 0.12)),
    };

    return {
        init, play, stopMusic,
        sfx: (name) => { if (ac && SFX[name]) SFX[name](); },
        toggleMute: () => { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.9; return muted; },
        get muted() { return muted; },
    };
})();
