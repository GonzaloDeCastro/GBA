// PAMPA SALVAJE (web) - logica del juego. Misma forma de jugar que la version de GBA:
// recorre una Argentina estilizada, habla con la gente, entra a las casas y arma tu equipo de fauna autoctona.
'use strict';

const M = window.MUNDO;
const W = 960, H = 640;
const canvas = document.getElementById('pantalla');
const ctx = canvas.getContext('2d');
const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

// ------------------------------------------------------------ teclado (misma distribucion que el emulador)
const KEYS = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    KeyX: 'a', Space: 'a', KeyZ: 'b', Escape: 'b', Backspace: 'b',
    Enter: 'start', NumpadEnter: 'start', KeyM: 'select', KeyA: 'l', KeyH: 'l', KeyS: 'r',
};
const held = {}, queued = {};
let P = {};
addEventListener('keydown', e => {
    Snd.init();
    if (e.code === 'KeyN' && !e.repeat) { Snd.toggleMute(); return; }
    const k = KEYS[e.code];
    if (!k) return;
    e.preventDefault();
    if (!e.repeat) queued[k] = true;
    held[k] = true;
});
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) held[k] = false; });
addEventListener('blur', () => { for (const k in held) held[k] = false; });

const pr = k => !!P[k];
const hd = k => !!held[k];
const confirm = () => pr('a') || pr('start');

// ------------------------------------------------------------ datos
const NORTE = 0, PAMPA = 1, PATAGONIA = 2, COSTA = 3, ANDES = 4;
const ZONE_NAMES = ['NORTE · Chaco y NOA', 'PAMPA HÚMEDA', 'PATAGONIA', 'COSTA ATLÁNTICA', 'CORDILLERA DE LOS ANDES'];

// f = femenino (para decir "una vizcacha")
const SPECIES = [
    { name: 'Hornero', hp: 30, atk: 6 },
    { name: 'Carpincho', hp: 40, atk: 5 },
    { name: 'Ñandú', hp: 34, atk: 7 },
    { name: 'Guanaco', hp: 38, atk: 6 },
    { name: 'Yaguareté', hp: 46, atk: 10 },
    { name: 'Zorro pampeano', hp: 28, atk: 7 },
    { name: 'Pingüino', hp: 32, atk: 5 },
    { name: 'Cóndor', hp: 44, atk: 9 },
    { name: 'Vizcacha', hp: 30, atk: 6, f: true },
    { name: 'Tero', hp: 24, atk: 5 },
    // compañeros iniciales (los da la veterinaria)
    { name: 'Perro', hp: 40, atk: 8, desc: ['Fiel y aguantador.', 'Mucha vida.'] },
    { name: 'Gato', hp: 34, atk: 10, desc: ['Ágil y filoso.', 'Pega más fuerte.'] },
    { name: 'Cotorra', hp: 37, atk: 9, f: true, desc: ['Charlatana y astuta.', 'Bien equilibrada.'] },
];
const SPECIES_COUNT = 10, MAX_TEAM = 6;
const STARTERS = [10, 11, 12];
const un = id => (SPECIES[id].f ? 'una ' : 'un ') + SPECIES[id].name;
const el = id => (SPECIES[id].f ? 'la ' : 'el ') + SPECIES[id].name;
const ENCOUNTERS = [
    [0, 1, 4, 9, 4],    // NORTE
    [0, 2, 5, 8, 9],    // PAMPA
    [2, 3, 5, 8, 3],    // PATAGONIA
    [6, 9, 6, 1, 6],    // COSTA
    [3, 7, 7, 3, 8],    // ANDES
];

const NPCS = [
    { name: 'Don Segundo', spr: 'npc0' },
    { name: 'Guardaparque Lila', spr: 'npc1' },
    { name: 'Pescador Beto', spr: 'npc2' },
    { name: 'Gaucho Tomás', spr: 'npc3' },
    { name: 'Profe Ana', spr: 'npc4' },
    { name: 'Wara', spr: 'npc5' },
];
const VET_NPC = { name: 'Dra. Lucía', spr: 'npc6' };
const RESIDENTS = [
    { name: 'Abuela Rosa', spr: 'npc7' },
    { name: 'Tomi', spr: 'npc8' },
    { name: 'Don Anselmo', spr: 'npc9' },
];

const START_TX = 32, START_TY = 30;
const DIR_DX = [0, 0, -1, 1], DIR_DY = [1, -1, 0, 0];
const OPPOSITE = [1, 0, 3, 2];
const rand = n => Math.floor(Math.random() * n);

// ------------------------------------------------------------ partida
const SAVE_KEY = 'pampa-salvaje-partida';
let g;

function newGame() {
    return {
        captured: new Array(SPECIES_COUNT).fill(false),
        duelWon: false,
        starter: -1,            // compañero elegido en la veterinaria (-1: todavia ninguno)
        team: [],
        tx: START_TX, ty: START_TY,
        dogTx: START_TX - 1, dogTy: START_TY,
    };
}
function saveGame() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(g)); } catch (e) { /* sin guardado */ }
}
function loadGame() {
    try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; }
}

const healAll = () => { for (const m of g.team) m.hp = SPECIES[m.id].hp; };
const firstAlive = () => g.team.findIndex(m => m.hp > 0);
const capturedCount = () => g.captured.filter(Boolean).length;

// ------------------------------------------------------------ mundo
const npcAt = (x, y) => { for (let i = 0; i < NPCS.length; i++) if (M.npc_tx[i] === x && M.npc_ty[i] === y) return i; return -1; };
const tileAt = (x, y) => (x < 0 || y < 0 || x >= M.width || y >= M.height) ? T_ROCA : M.tiles[y * M.width + x];
const walkable = (x, y) => { const t = tileAt(x, y); return t !== T_AGUA && t !== T_ARBOL && t !== T_ROCA && t !== T_CASA && t !== T_VET && npcAt(x, y) < 0; };
const tallGrass = t => t === T_ALTO || t === T_ESTEPA;
const provinceAt = (x, y) => M.province_of[y * M.width + x];
const provinceName = i => M.provinces[i] ? M.provinces[i].name : M.province_names[i];
function zoneAt(x, y) {
    if (x <= 9) return ANDES;
    if (x >= 54) return COSTA;
    if (y < 22) return NORTE;
    if (y < 44) return PAMPA;
    return PATAGONIA;
}
const tileCenter = (x, y) => ({ x: x * T + T / 2, y: y * T + T / 2 });

// ------------------------------------------------------------ vista (lo que se dibuja)
const V = {
    screen: 'title',       // title | world | interior | battle | list | help | map
    dialog: null,          // cuadro de dialogo {name, l1, l2, arrow, choice}
    banner: null, bannerTimer: 0,
    hint: false, hintTimer: 0,
    fade: 0,               // negro sobre toda la pantalla (0..1)
    flash: 0,              // blanco (transicion a combate)
    wipe: 0,               // cortina de combate (0..1)
};
let frameCount = 0;

const wv = {               // mundo
    pos: { x: 0, y: 0 }, dir: 0, frame: 0,
    dogPos: { x: 0, y: 0 }, dogDir: 3, dogFrame: 0,
    npcDir: M.npc_dir.slice(),
    rustle: new Map(),
};
let iv = null;             // interior
let bv = null;             // combate
let lv = null;             // listas (equipo, fauna, elegir)
let hv = null;             // ayuda
let mv = null;             // mapa
let tv = null;             // titulo

// ------------------------------------------------------------ utilidades de espera
function* frames(n) { for (let i = 0; i < n; i++) yield; }

function* fadeTo(target, n = 12) {
    const from = V.fade;
    for (let i = 1; i <= n; i++) { V.fade = from + (target - from) * i / n; yield; }
}

// ------------------------------------------------------------ cuadro de dialogo
function* dialogPage(box, l1, l2 = '') {
    const total = l1.length + l2.length;
    let shown = 0, blink = 0;
    box.choice = null;
    const render = () => {
        box.l1 = l1.slice(0, Math.min(shown, l1.length));
        box.l2 = shown > l1.length ? l2.slice(0, shown - l1.length) : '';
    };
    render();
    while (true) {
        if (shown < total) {
            shown = Math.min(total, shown + 2);
            render();
            box.arrow = false;
        } else {
            box.arrow = Math.floor(blink++ / 20) % 2 === 0;
        }
        yield;
        if (confirm()) {
            if (shown < total) { shown = total; render(); }
            else { Snd.sfx('cursor'); break; }
        }
    }
    box.arrow = false;
}

function* dialogChoose(box, prompt, o0, o1) {
    box.l1 = ''; box.l2 = '';
    box.choice = { prompt, opts: [o0, o1], sel: 0, blink: 0 };
    let blink = 0;
    while (true) {
        box.choice.blink = Math.floor(blink++ / 15) % 2;
        yield;
        if (pr('up') && box.choice.sel !== 0) { box.choice.sel = 0; Snd.sfx('cursor'); }
        if (pr('down') && box.choice.sel !== 1) { box.choice.sel = 1; Snd.sfx('cursor'); }
        if (confirm()) { Snd.sfx('ok'); break; }
        if (pr('b')) { box.choice.sel = 1; Snd.sfx('back'); break; }
    }
    const sel = box.choice.sel;
    box.choice = null;
    return sel;
}

// ------------------------------------------------------------ listas: elegir animal y menu de pausa
function* pickMember(mustPick) {
    const prev = V.screen;
    V.screen = 'list';
    lv = { mode: 'pick', sel: Math.max(0, firstAlive()), blink: 0, footer: mustPick ? 'X: elegir' : 'X: elegir    Z: volver' };
    let res;
    while (true) {
        lv.blink++;
        yield;
        if (pr('up') && lv.sel > 0) { lv.sel--; Snd.sfx('cursor'); }
        if (pr('down') && lv.sel < g.team.length - 1) { lv.sel++; Snd.sfx('cursor'); }
        if (confirm() && g.team[lv.sel].hp > 0) { res = lv.sel; Snd.sfx('ok'); break; }
        if (!mustPick && pr('b')) { res = -1; Snd.sfx('back'); break; }
    }
    V.screen = prev;
    lv = null;
    return res;
}

function* pauseMenu() {
    const prev = V.screen;
    V.screen = 'list';
    lv = { mode: 'team', sel: 0, blink: 0 };
    Snd.sfx('ok');
    while (true) {
        lv.blink++;
        yield;
        if (pr('b')) { Snd.sfx('back'); break; }
        if (pr('left') || pr('right') || pr('l') || pr('r')) {
            lv.mode = lv.mode === 'team' ? 'fauna' : 'team';
            Snd.sfx('cursor');
        } else if (lv.mode === 'team') {
            if (pr('up') && lv.sel > 0) { lv.sel--; Snd.sfx('cursor'); }
            if (pr('down') && lv.sel < g.team.length - 1) { lv.sel++; Snd.sfx('cursor'); }
            if (confirm() && lv.sel > 0 && g.team.length > 1) {
                const tmp = g.team[0]; g.team[0] = g.team[lv.sel]; g.team[lv.sel] = tmp;
                lv.sel = 0;
                Snd.sfx('ok');
                saveGame();
            }
        }
    }
    V.screen = prev;
    lv = null;
}

// ------------------------------------------------------------ eleccion del compañero inicial
let sv = null;
function* starterPick() {
    sv = { sel: sv ? sv.sel : 0, blink: 0 };
    while (true) {
        sv.blink++;
        yield;
        if (pr('left') && sv.sel > 0) { sv.sel--; Snd.sfx('cursor'); }
        if (pr('right') && sv.sel < 2) { sv.sel++; Snd.sfx('cursor'); }
        if (confirm()) { Snd.sfx('ok'); break; }
    }
    sv.picked = true;
    sv.pickedAt = frameCount;
    return STARTERS[sv.sel];
}

function drawStarterPick() {
    if (!sv || g.starter >= 0) return;
    ctx.fillStyle = 'rgba(10,14,26,0.6)'; ctx.fillRect(0, 0, W, H);
    if (!sv.picked) text('ELEGÍ TU COMPAÑERO', W / 2, 64, 34, '#ffe680', 'center');
    STARTERS.forEach((id, i) => {
        const x = 40 + i * 300, y = 90, sel = i === sv.sel;
        const lift = sel ? -10 : 0;
        panel(x, y + lift, 280, 330, sel ? 'rgba(250,246,232,0.98)' : 'rgba(210,214,226,0.92)', sel ? '#ffd84a' : '#2b1d2a', 18);
        ctx.globalAlpha = 0.2; ell(ctx, x + 140, y + 226 + lift, 70, 12, '#000', 0, 0); ctx.globalAlpha = 1;
        const bob = sel ? Math.abs(Math.sin(frameCount / 10)) * -8 : 0;
        drawCreature(ctx, id, x + 140, y + 224 + lift + bob, { sx: 0.85, sy: 0.85 });
        text(SPECIES[id].name, x + 140, y + 268 + lift, 30, '#2b1d2a', 'center', 'bold', false);
        text(`PS ${SPECIES[id].hp}  ·  Ataque ${SPECIES[id].atk}`, x + 140, y + 296 + lift, 18, '#8c5c38', 'center', 'bold', false);
        text(SPECIES[id].desc[0], x + 140, y + 318 + lift, 17, '#4a3a40', 'center', 'normal', false);
    });
    if (!sv.picked) {
        text('◀ ▶ elegir    X: aceptar', W / 2, 470, 22, '#fff', 'center');
        arrowDown(40 + sv.sel * 300 + 140, 76 + Math.sin(frameCount / 6) * 3);
    }
}

// ------------------------------------------------------------ ayuda
const HELP = [
    ['Flechas: moverse', 'Z (mantener): correr', 'X o Espacio: hablar / aceptar', 'Enter: equipo y fauna', 'M: mapa de Argentina', 'A: esta ayuda'],
    ['Combate (flechas + X):', 'Atacar · Capturar', 'Cambiar · Huir', 'Capturar sale mejor cuando', 'al rival le queda poca vida.'],
    ['Entrá a las casas por la puerta.', 'La Veterinaria (techo azul)', 'cura a todo tu equipo.', 'Máximo 6 animales en el equipo:', 'el resto va al corral.'],
    ['TECLADO:', 'X / Espacio = aceptar · Z / Esc = volver', 'Enter = equipo · M = mapa', 'A o H = ayuda · N = sonido', 'La partida se guarda sola.'],
];

function* helpScreen() {
    const prev = V.screen;
    V.screen = 'help';
    hv = { page: 0 };
    Snd.sfx('ok');
    while (true) {
        yield;
        if (pr('l') || pr('b')) { Snd.sfx('back'); break; }
        else if ((pr('right') || pr('a')) && hv.page < HELP.length - 1) { hv.page++; Snd.sfx('cursor'); }
        else if (pr('left') && hv.page > 0) { hv.page--; Snd.sfx('cursor'); }
    }
    V.screen = prev;
    hv = null;
}

function* mapScreen(zone, province) {
    const prev = V.screen;
    V.screen = 'map';
    mv = { blink: 0, zone, province };
    Snd.sfx('ok');
    while (true) {
        mv.blink++;
        yield;
        if (pr('select') || pr('b')) { Snd.sfx('back'); break; }
    }
    V.screen = prev;
    mv = null;
}

// ------------------------------------------------------------ combate
const WILD_HOME = { x: 704, y: 300 };
const MINE_HOME = { x: 256, y: 452 };
const CENTER_UP = 90;          // del pie al centro del animal

function barIndex(hp, max) {
    if (hp <= 0) return 0;
    const i = Math.floor((hp * 28 + max - 1) / max);
    return i > 28 ? 28 : i;
}

function* message(l1, l2 = '') {
    bv.msg = { l1, l2, arrow: true };
    let blink = 0;
    while (true) {
        bv.msg.arrow = Math.floor(blink++ / 20) % 2 === 0;
        yield;
        if (confirm()) { Snd.sfx('cursor'); break; }
    }
    bv.msg = null;
}

function* drainBar(which, target) {
    while (bv[which] !== target) {
        bv[which] += target > bv[which] ? 1 : -1;
        yield;
    }
}

function* animEnter() {
    for (let f = 20; f >= 0; f--) {
        const off = f * f / 4 * 4;
        bv.wild.x = WILD_HOME.x + off;
        bv.mine.x = MINE_HOME.x - off;
        yield;
    }
}

function* animAttack(attacker, homeA, dir, target, homeT, dmg) {
    bv.hit = { x: homeT.x, y: homeT.y - CENTER_UP, f: 0, vis: false };
    for (let f = 1; f <= 8; f++) { attacker.x = homeA.x + dir * f * 16; yield; }
    const num = { x: homeT.x, y: homeT.y - CENTER_UP - 100, txt: '-' + dmg };
    bv.numbers.push(num);
    bv.hit.vis = true;
    Snd.sfx('hit');
    for (let f = 0; f < 24; f++) {
        if (f < 9) bv.hit.f = Math.floor(f / 3); else bv.hit.vis = false;
        const shake = f < 16 ? ((f % 4) < 2 ? 1 : -1) * (16 - f) : 0;
        target.x = homeT.x + shake;
        target.flash = (f < 12 && Math.floor(f / 2) % 2 === 0) ? 0.8 : 0;
        if (f >= 4 && f < 12) attacker.x = homeA.x + dir * (32 - (f - 3) * 4) * 4;
        num.y -= 2.4;
        yield;
    }
    attacker.x = homeA.x; target.x = homeT.x; target.flash = 0;
    bv.hit = null;
    bv.numbers = [];
}

function* animFaint(s) {
    Snd.sfx('faint');
    for (let f = 1; f <= 20; f++) {
        const k = f / 22;
        s.sy = 1 - k;
        s.flash = f / 20;
        yield;
    }
    s.vis = false;
}

function* animCapture(from, shakes, success) {
    const wild = bv.wild;
    const homeCenter = WILD_HOME.y - CENTER_UP;
    const land = { x: WILD_HOME.x, y: homeCenter + 56 };
    const deg = Math.PI / 180;
    bv.bolas = { x: from.x, y: from.y, rot: 0, vis: true };
    Snd.sfx('throw');
    for (let f = 1; f <= 28; f++) {                      // lanzamiento en arco
        const t = f / 28, arc = 4 * 42 * t * (1 - t) * 4;
        bv.bolas.x = from.x + (land.x - from.x) * t;
        bv.bolas.y = from.y + (land.y - from.y) * t - arc;
        bv.bolas.rot = f * 36 * deg;
        yield;
    }
    const setScale = s => {
        wild.sx = wild.sy = s;
        wild.y = homeCenter + (1 - s) * 104 + CENTER_UP * s;
    };
    for (let f = 1; f <= 16; f++) {                      // el animal queda envuelto y se achica
        setScale(1 - f * 0.053);
        wild.flash = f / 16;
        bv.bolas.rot = f * 22 * deg;
        yield;
    }
    wild.vis = false;
    bv.bolas.rot = 0;
    for (let k = 0; k < shakes; k++) {                   // sacudidas
        Snd.sfx('shake');
        for (let f = 0; f < 24; f++) { bv.bolas.rot = Math.sin(f * 15 * deg) * 28 * deg; yield; }
        bv.bolas.rot = 0;
        yield* frames(16);
    }
    if (success) {                                       // chispas: queda capturado
        Snd.sfx('caught');
        bv.sparks = [];
        for (let i = 0; i < 8; i++) {
            const a = i * 45 * deg;
            bv.sparks.push({ x: land.x, y: land.y - 32, vx: Math.cos(a) * 8.8, vy: Math.sin(a) * 8.8 - 4, s: 1, vis: true, k: i % 2 });
        }
        for (let f = 0; f < 32; f++) {
            for (const sp of bv.sparks) {
                sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.4;
                sp.s = 1 + f / 16;
                sp.vis = f < 24 || f % 2 === 0;
            }
            if (f === 10) bv.bolas.vis = false;
            yield;
        }
        bv.sparks = [];
    } else {                                             // se rompe la red y el animal escapa
        Snd.sfx('broke');
        wild.vis = true;
        for (let f = 1; f <= 14; f++) {
            setScale(0.15 + 0.85 * f / 14);
            wild.flash = 1 - f / 14;
            bv.bolas.y -= 20;
            bv.bolas.rot = f * 50 * deg;
            yield;
        }
        setScale(1);
        wild.y = WILD_HOME.y;
        wild.flash = 0;
    }
    bv.bolas = null;
}

const WON = 'won', CAPTURED = 'captured', FLED = 'fled', FAINTED = 'fainted';

// trainer = true: duelo contra el animal de otra persona (no se captura ni se huye).
function* battle(id, zone, trainer = false, hpOverride = -1) {
    const sp = SPECIES[id];
    const wildMax = hpOverride > 0 ? hpOverride : sp.hp;
    bv = {
        zone, id, trainer, wildMax, wildHp: wildMax, active: firstAlive(),
        wild: { x: WILD_HOME.x, y: WILD_HOME.y, vis: true, sx: 1, sy: 1, flash: 0 },
        mine: { x: MINE_HOME.x, y: MINE_HOME.y, vis: true, sx: 1, sy: 1, flash: 0 },
        wbar: 0, mbar: 0, mhp: 0, menu: null, msg: null, hit: null, bolas: null, sparks: [], numbers: [],
    };
    const placeAll = () => {
        bv.wild = { x: WILD_HOME.x, y: WILD_HOME.y, vis: true, sx: 1, sy: 1, flash: 0 };
        bv.mine = { x: MINE_HOME.x, y: MINE_HOME.y, vis: true, sx: 1, sy: 1, flash: 0 };
        bv.wbar = barIndex(bv.wildHp, wildMax);
        const m = g.team[bv.active];
        bv.mbar = barIndex(m.hp, SPECIES[m.id].hp);
        bv.mhp = m.hp;
    };
    placeAll();
    V.screen = 'battle';
    for (let i = 1; i <= 16; i++) { V.wipe = 1 - i / 16; yield; }
    V.wipe = 0;

    let result = FLED;
    let sel = 0;     // 0 Atacar, 1 Capturar / 2 Cambiar, 3 Huir (cuadricula de 2x2)

    yield* animEnter();
    yield* message((trainer ? '¡Te desafían con ' : '¡Apareció ') + un(id) + '!');

    const chooseMember = function* (must) {
        const pick = yield* pickMember(must);
        if (pick >= 0) bv.active = pick;
        placeAll();
        return pick;
    };

    while (true) {
        // menu con flechita: flechas mueven, X o Enter eligen
        let choice = -1;
        bv.menu = { sel, blink: 0 };
        let blink = 0;
        while (choice < 0) {
            bv.menu.sel = sel;
            bv.menu.blink = Math.floor(blink++ / 15) % 2;
            yield;
            const col = sel % 2, row = Math.floor(sel / 2);
            const before = sel;
            if (pr('left') && col === 1) sel--;
            if (pr('right') && col === 0) sel++;
            if (pr('up') && row === 1) sel -= 2;
            if (pr('down') && row === 0) sel += 2;
            if (sel !== before) Snd.sfx('cursor');
            if (confirm()) { choice = sel; Snd.sfx('ok'); }
        }
        bv.menu = null;

        const mineSp = SPECIES[g.team[bv.active].id];

        if (choice === 0) {                  // Atacar
            const dmg = 4 + rand(mineSp.atk + 1);
            bv.wildHp = Math.max(0, bv.wildHp - dmg);
            const s = mineSp.name + ' ataca: -' + dmg;
            yield* animAttack(bv.mine, MINE_HOME, 1, bv.wild, WILD_HOME, dmg);
            yield* drainBar('wbar', barIndex(bv.wildHp, wildMax));
            if (bv.wildHp <= 0) {
                yield* animFaint(bv.wild);
                Snd.sfx('win');
                yield* message(s, '¡Ganaste el combate!');
                result = WON;
                break;
            }
            yield* message(s);
        } else if (choice === 1) {           // Capturar
            if (trainer) {
                yield* message('¡No podés capturar el animal', 'de otra persona!');
                continue;
            }
            const chance = 15 + Math.floor(75 * (wildMax - bv.wildHp) / wildMax);
            const ok = rand(100) < chance;
            yield* animCapture({ x: MINE_HOME.x + 120, y: MINE_HOME.y - CENTER_UP - 32 }, ok ? 3 : 1 + rand(2), ok);
            if (ok) {
                g.captured[id] = true;
                const s = '¡Capturaste ' + un(id) + '!';
                if (g.team.length < MAX_TEAM) {
                    g.team.push({ id, hp: bv.wildHp });
                    yield* message(s, sp.name + ' se une a tu equipo.');
                } else {
                    yield* message(s, 'Equipo lleno: va al corral.');
                }
                result = CAPTURED;
                break;
            }
            yield* message('¡Se escapó de las boleadoras!');
        } else if (choice === 2) {           // Cambiar de animal
            const previous = bv.active;
            const pick = yield* chooseMember(false);
            if (pick < 0 || pick === previous) continue;
            yield* message('¡Adelante, ' + SPECIES[g.team[bv.active].id].name + '!');
        } else {                             // Huir
            if (trainer) {
                yield* message('¡No podés huir de un duelo!');
                continue;
            }
            if (rand(100) < 65) {
                yield* message('Escapaste sin problemas.');
                result = FLED;
                break;
            }
            yield* message('¡No pudiste escapar!');
        }

        // Turno del rival
        const dmg = 2 + rand(sp.atk);
        const m = g.team[bv.active];
        m.hp = Math.max(0, m.hp - dmg);
        const s = sp.name + ' ataca: -' + dmg;
        yield* animAttack(bv.wild, WILD_HOME, -1, bv.mine, MINE_HOME, dmg);
        yield* drainBar('mbar', barIndex(m.hp, SPECIES[m.id].hp));
        bv.mhp = m.hp;
        if (m.hp <= 0) {
            yield* animFaint(bv.mine);
            yield* message(s, SPECIES[m.id].name + ' no puede más...');
            if (firstAlive() < 0) { result = FAINTED; break; }
            yield* chooseMember(true);       // hay que mandar a otro
            yield* message('¡Adelante, ' + SPECIES[g.team[bv.active].id].name + '!');
        } else {
            yield* message(s);
        }
    }
    yield* fadeTo(1, 12);
    bv = null;
    return result;
}

// ------------------------------------------------------------ titulo
function* titleScreen() {
    const saved = loadGame();
    V.screen = 'title';
    tv = { sel: 0, hasSave: !!saved, blink: 0 };
    while (true) {
        tv.blink++;
        yield;
        if (tv.hasSave) {
            if (pr('up') && tv.sel !== 0) { tv.sel = 0; Snd.sfx('cursor'); }
            if (pr('down') && tv.sel !== 1) { tv.sel = 1; Snd.sfx('cursor'); }
        }
        if (confirm()) { Snd.sfx('ok'); break; }
    }
    g = (tv.hasSave && tv.sel === 0) ? Object.assign(newGame(), saved) : newGame();
    if (g.starter < 0 && g.team.length > 0) g.starter = 10;     // partidas guardadas antes del cambio
    yield* fadeTo(1, 16);
}

// ------------------------------------------------------------ bucle principal (como main() del original)
function* game() {
    yield* titleScreen();
    saveGame();

    let pos = tileCenter(g.tx, g.ty);
    let dogPos = tileCenter(g.dogTx, g.dogTy);
    let dir = 0, moving = false, moveT = 0, stepLen = 16, stepPx = 4, turnDelay = 0, dx = 0, dy = 0;
    let dogDir = 3, dogFromX = g.dogTx, dogFromY = g.dogTy;
    let zone = zoneAt(g.tx, g.ty);
    let province = provinceAt(g.tx, g.ty);
    let bumpCooldown = 0;
    let waitRelease = false;     // despues del aviso del pasto alto, hay que soltar la flecha

    const sync = () => {
        wv.pos = pos; wv.dogPos = dogPos; wv.dir = dir; wv.dogDir = dogDir;
    };
    const showZoneBanner = () => {
        V.banner = { l1: provinceName(province), l2: ZONE_NAMES[zone] };
        V.bannerTimer = 150;
    };
    const clearBanners = () => { V.banner = null; V.bannerTimer = 0; V.hint = false; V.hintTimer = 0; };

    V.screen = 'world';
    wv.frame = 0; wv.dogFrame = 0;
    sync();
    showZoneBanner();
    V.hint = true; V.hintTimer = 360;
    Snd.play('chacarera', 0.55);
    yield* fadeTo(0, 16);
    if (g.starter < 0) {
        // como en el laboratorio: primero hay que ir a buscar a tu compañero
        V.hint = false; V.hintTimer = 0;
        const box = V.dialog = { name: 'Don Segundo', l1: '', l2: '', arrow: false, choice: null };
        yield* dialogPage(box, '¡Ey, pibe! Bienvenido a la pampa.', 'Para andar por el campo necesitás');
        yield* dialogPage(box, 'un compañero. La Dra. Lucía te', 'espera en la Veterinaria.');
        yield* dialogPage(box, 'Es la del techo azul, acá arriba', 'a la derecha. ¡Andá a verla!');
        V.dialog = null;
        V.hint = true; V.hintTimer = 240;
    }

    // Lanza un combate; si todo tu equipo cae, volves al inicio curado.
    const startBattle = function* (id, trainer, hpOverride) {
        clearBanners();
        Snd.sfx('encounter');
        Snd.play('malambo', 0.65);
        for (let i = 0; i < 18; i++) { V.flash = (Math.floor(i / 3) % 2 === 0) ? 0.85 : 0; yield; }
        V.flash = 0;
        for (let i = 1; i <= 18; i++) { V.wipe = i / 18; yield; }
        const r = yield* battle(id, zone, trainer, hpOverride);
        V.wipe = 0;
        V.screen = 'world';
        Snd.play('chacarera', 0.55);
        if (r === FAINTED) {
            healAll();
            g.tx = START_TX; g.ty = START_TY;
            g.dogTx = START_TX - 1; g.dogTy = START_TY;
            pos = tileCenter(g.tx, g.ty);
            dogPos = tileCenter(g.dogTx, g.dogTy);
            dogFromX = g.dogTx; dogFromY = g.dogTy;
            zone = zoneAt(g.tx, g.ty);
            province = provinceAt(g.tx, g.ty);
            sync();
            showZoneBanner();
        }
        saveGame();
        yield* fadeTo(0, 12);
        return r;
    };

    // Conversacion con un NPC del mapa
    const talkTo = function* (i) {
        clearBanners();
        wv.npcDir[i] = OPPOSITE[dir];          // el NPC te mira de frente
        const box = V.dialog = { name: NPCS[i].name, l1: '', l2: '', arrow: false, choice: null };
        switch (i) {
        case 0:     // Don Segundo
            yield* dialogPage(box, '¡Ey, pibe! Bienvenido a la pampa.', 'Acá el pasto alto está lleno');
            if (g.team.length === 0) yield* dialogPage(box, 'de bichos. Primero buscá tu', 'compañero en la Veterinaria.');
            else yield* dialogPage(box, 'de bichos. Tu ' + SPECIES[g.starter].name + ' te cuida las', 'espaldas. ¡Capturalos todos!');
            yield* dialogPage(box, 'En las casas con techo azul', 'curan a tus animales.');
            break;
        case 1:     // Lila
            yield* dialogPage(box, 'Soy Lila, guardaparque. Cuido', 'la fauna de esta zona.');
            yield* dialogPage(box, 'Se ve cansado tu equipo...', 'Descansen un ratito.');
            healAll(); Snd.sfx('heal');
            yield* dialogPage(box, 'Tus animales recuperaron', '¡toda su energía!');
            break;
        case 2:     // Beto
            yield* dialogPage(box, 'Yo pesco en la caleta. Si vas', 'a la costa vas a ver pingüinos.');
            yield* dialogPage(box, 'Son tiernos, pero ¡pican si', 'los apurás!');
            yield* dialogPage(box, '¿Cóndores? Solo en los Andes,', 'allá donde falta el aire.');
            break;
        case 3:     // Tomas, duelo
            if (g.duelWon) {
                yield* dialogPage(box, 'Ya me ganaste, pibe. Buen ojo', 'para la pelea. ¡Seguí así!');
                break;
            }
            if (g.team.length === 0) {
                yield* dialogPage(box, '¿Y tu animal, pibe? Volvé cuando', 'tengas un compañero y peleamos.');
                break;
            }
            yield* dialogPage(box, '¡Eh, vos! Me dijeron que tenés', 'un equipo guapo.');
            yield* dialogPage(box, 'Yo tengo un zorro pampeano', 'que nunca pierde.');
            if ((yield* dialogChoose(box, '¿Aceptás un duelo?', '¡Sí, vamos!', 'Ahora no')) === 0) {
                yield* dialogPage(box, '¡Dale! ¡Que gane el mejor!');
                V.dialog = null;
                const r = yield* startBattle(5, true, 44);
                V.dialog = box;
                if (r === WON) {
                    g.duelWon = true;
                    yield* dialogPage(box, '¡Bien peleado, pibe! Te debo', 'un mate. ¡Hasta la próxima!');
                }
            } else {
                yield* dialogPage(box, 'Cuando quieras, acá estoy.');
            }
            break;
        case 4: {   // Profe Ana
            const count = capturedCount();
            yield* dialogPage(box, 'Soy la Profe Ana. Estudio la', 'fauna autóctona argentina.');
            yield* dialogPage(box, `Capturaste ${count} de 10 animales.`,
                count === SPECIES_COUNT ? '¡Sos un verdadero guardián!' : 'Mirá con Enter tu lista.');
            break;
        }
        default:    // Wara
            yield* dialogPage(box, 'Los Andes: aire finito y vistas', 'de cine. ¡Cuidado con los cóndores!');
            healAll(); Snd.sfx('heal');
            yield* dialogPage(box, 'Tomen, mate caliente para', 'todo el equipo. ¡Curados!');
            break;
        }
        V.dialog = null;
        wv.npcDir[i] = M.npc_dir[i];           // vuelve a su posicion original
        saveGame();
    };

    // Conversacion con el habitante de una casa o la veterinaria
    const talkInside = function* (vet, rid) {
        const who = vet ? VET_NPC : RESIDENTS[rid];
        const box = V.dialog = { name: who.name, l1: '', l2: '', arrow: false, choice: null };
        if (vet && g.starter < 0) {
            yield* dialogPage(box, '¡Hola! Vos debés ser el nuevo', 'guardián de la fauna.');
            yield* dialogPage(box, 'Tengo tres animalitos que buscan', 'compañero: un perro, un gato y');
            yield* dialogPage(box, 'una cotorra. Elegí uno: va a ser', 'tu primer amigo de aventuras.');
            while (true) {
                V.dialog = null;
                if (sv) sv.picked = false;
                const id = yield* starterPick();
                V.dialog = box;
                if ((yield* dialogChoose(box, '¿Elegís ' + (SPECIES[id].f ? 'a la ' : 'al ') + SPECIES[id].name + '?', '¡Sí!', 'Mejor otro')) === 0) {
                    g.starter = id;
                    g.team = [{ id, hp: SPECIES[id].hp }];
                    Snd.sfx('caught');
                    const fem = SPECIES[id].f;
                    yield* dialogPage(box, '¡' + el(id)[0].toUpperCase() + el(id).slice(1) + ' ahora es tu',
                        fem ? 'compañera! Cuidala mucho.' : 'compañero! Cuidalo mucho.');
                    yield* dialogPage(box, 'Si se cansa, traelo acá o a', 'cualquier casa de techo azul.');
                    yield* dialogPage(box, 'Ahora sí: el pasto alto te espera.', '¡Capturá toda la fauna!');
                    break;
                }
            }
        } else if (vet) {
            yield* dialogPage(box, '¡Bienvenido a la Veterinaria!', 'Cuidamos a toda la fauna.');
            if ((yield* dialogChoose(box, '¿Curamos a tus animales?', 'Sí, por favor', 'No, gracias')) === 0) {
                yield* dialogPage(box, 'Un momentito...', 'Ya los reviso a todos.');
                healAll(); Snd.sfx('heal');
                yield* dialogPage(box, '¡Listo! Tus animales están', 'como nuevos. ¡Vuelvan pronto!');
            } else {
                yield* dialogPage(box, 'Cuando quieras. Acá estamos.');
            }
        } else if (rid === 0) {
            yield* dialogPage(box, '¡Pasá, pasá, mijo! ¿Te sirvo unos', 'mates con tortas fritas?');
            yield* dialogPage(box, 'Cuidá a tus animalitos, que el', 'campo es grande y bravo.');
        } else if (rid === 1) {
            yield* dialogPage(box, '¡Mirá! Vi un carpincho gigante', 'en el río. ¡Parecía un sillón!');
            yield* dialogPage(box, 'Cuando sea grande voy a ser', 'guardaparque como Lila.');
        } else {
            yield* dialogPage(box, 'Antes por acá pasaban tropas', 'de ganado. Ahora, puros bichos.');
            yield* dialogPage(box, '¿El yaguareté? Dicen que baja', 'al río cuando hace calor.');
        }
        V.dialog = null;
        saveGame();
    };

    // Entrar a un edificio: cuarto de 15x10 casilleros, se sale por el felpudo de abajo
    const enterBuilding = function* (vet, doorX, doorY) {
        clearBanners();
        Snd.sfx('door');
        yield* fadeTo(1, 10);
        const rid = (doorX * 7 + doorY * 3) % RESIDENTS.length;
        const grid = vet ? M.vet_grid : M.house_grid;
        const [nx, ny] = vet ? M.vet_npc : M.house_npc;
        const who = vet ? VET_NPC : RESIDENTS[rid];
        const center = (x, y) => ({ x: x * T + T / 2, y: y * T + T / 2 });
        let ix = M.spawn[0], iy = M.spawn[1], idir = 1, imoving = false, it = 0, idx = 0, idy = 0;
        iv = { vet, who, nx, ny, pos: center(ix, iy), dir: idir, frame: 0 };
        V.screen = 'interior';
        yield* fadeTo(0, 10);

        while (true) {
            if (!imoving) {
                const want = heldDirection();
                if (want >= 0) {
                    if (want !== idir) {
                        idir = want;
                    } else {
                        idx = DIR_DX[idir]; idy = DIR_DY[idir];
                        const tx2 = ix + idx, ty2 = iy + idy;
                        if (tx2 >= 0 && ty2 >= 0 && tx2 < 15 && ty2 < 10 && !(tx2 === nx && ty2 === ny)) {
                            const cell = grid[ty2 * 15 + tx2];
                            if (cell === 0 || cell === 3) { imoving = true; it = 0; }
                        }
                    }
                } else if (pr('a')) {
                    const fx = ix + DIR_DX[idir], fy = iy + DIR_DY[idir];
                    let canTalk = fx === nx && fy === ny;
                    if (!canTalk && fx >= 0 && fy >= 0 && fx < 15 && fy < 10 && grid[fy * 15 + fx] === 2) {
                        canTalk = fx + DIR_DX[idir] === nx && fy + DIR_DY[idir] === ny;   // a traves del mostrador
                    }
                    if (canTalk) yield* talkInside(vet, rid);
                }
            }
            iv.frame = 0;
            if (imoving) {
                it++;
                const c = center(ix, iy);
                iv.pos = { x: c.x + idx * 8 * it, y: c.y + idy * 8 * it };
                iv.frame = Math.min(3, Math.floor(it * 4 / 8));
                if (it === 8) {
                    ix += idx; iy += idy;
                    imoving = false;
                    iv.pos = center(ix, iy);
                    iv.frame = 0;
                    if (grid[iy * 15 + ix] === 3) { iv.dir = idir; break; }   // salio por el felpudo
                }
            }
            iv.dir = idir;
            yield;
        }

        Snd.sfx('door');
        yield* fadeTo(1, 10);
        iv = null;
        // Volver a la calle: frente a la puerta, mirando hacia abajo
        g.tx = doorX; g.ty = doorY + 1;
        g.dogTx = doorX; g.dogTy = doorY;
        dir = 0;
        pos = tileCenter(g.tx, g.ty);
        dogPos = tileCenter(g.dogTx, g.dogTy);
        dogFromX = g.dogTx; dogFromY = g.dogTy;
        dogDir = 0;
        wv.frame = 0; wv.dogFrame = 0;
        sync();
        V.screen = 'world';
        saveGame();
        yield* fadeTo(0, 10);
    };

    while (true) {
        if (!moving && window.__ir) {          // solo para pruebas automaticas: __ir = [x, y]
            [g.tx, g.ty] = window.__ir; window.__ir = null;
            g.dogTx = g.tx; g.dogTy = g.ty + 1;
            pos = tileCenter(g.tx, g.ty); dogPos = tileCenter(g.dogTx, g.dogTy);
            dogFromX = g.dogTx; dogFromY = g.dogTy;
            zone = zoneAt(g.tx, g.ty); province = provinceAt(g.tx, g.ty);
        }
        if (!moving && pr('select')) {
            clearBanners();
            yield* mapScreen(zone, province);
            yield;
            continue;
        }
        if (!moving && pr('l')) {
            clearBanners();
            yield* helpScreen();
            yield;
            continue;
        }

        if (V.hintTimer > 0 && --V.hintTimer === 0) V.hint = false;
        if (bumpCooldown > 0) bumpCooldown--;

        if (!moving) {
            if (waitRelease && heldDirection() < 0) waitRelease = false;
            const want = waitRelease ? -1 : heldDirection();
            if (want >= 0) {
                if (want !== dir) {
                    // un toque corto solo gira; si seguis apretando, empieza a caminar
                    dir = want;
                    turnDelay = 5;
                    wv.frame = 0;
                } else if (turnDelay > 0) {
                    turnDelay--;
                } else {
                    dx = DIR_DX[dir]; dy = DIR_DY[dir];
                    if (g.team.length === 0 && walkable(g.tx + dx, g.ty + dy) && tallGrass(tileAt(g.tx + dx, g.ty + dy))) {
                        // sin compañero no se puede entrar al pasto alto
                        clearBanners();
                        const box = V.dialog = { name: 'Don Segundo', l1: '', l2: '', arrow: false, choice: null };
                        yield* dialogPage(box, '¡Pará, pibe! El pasto alto está', 'lleno de bichos y vos andás solo.');
                        yield* dialogPage(box, 'Primero buscá tu compañero en', 'la Veterinaria de techo azul.');
                        V.dialog = null;
                        waitRelease = true;
                    } else if (walkable(g.tx + dx, g.ty + dy)) {
                        moving = true;
                        moveT = 0;
                        stepLen = hd('b') ? 8 : 16;
                        stepPx = T / stepLen;
                        // el perrito va hacia el casillero que dejas libre
                        dogFromX = g.dogTx; dogFromY = g.dogTy;
                        const ddx = g.tx - g.dogTx, ddy = g.ty - g.dogTy;
                        if (ddy > 0) dogDir = 0; else if (ddy < 0) dogDir = 1;
                        else if (ddx < 0) dogDir = 2; else if (ddx > 0) dogDir = 3;
                    } else if (bumpCooldown === 0) {
                        Snd.sfx('bump');
                        bumpCooldown = 18;
                    }
                }
            } else if (pr('a')) {
                // hablar con quien tengas enfrente
                const n = npcAt(g.tx + DIR_DX[dir], g.ty + DIR_DY[dir]);
                if (n >= 0) yield* talkTo(n);
            } else if (pr('start')) {
                clearBanners();
                yield* pauseMenu();
            }
        }

        if (moving) {
            moveT++;
            const c = tileCenter(g.tx, g.ty);
            pos = { x: c.x + dx * stepPx * moveT, y: c.y + dy * stepPx * moveT };
            // ciclo de caminata: quieto, pie izquierdo, quieto, pie derecho
            const phase = Math.min(3, Math.floor(moveT * 4 / stepLen));
            wv.frame = phase;
            // perrito: avanza hacia donde estaba el jugador (mismo ritmo)
            const from = tileCenter(dogFromX, dogFromY), to = tileCenter(g.tx, g.ty);
            dogPos = { x: from.x + (to.x - from.x) * moveT / stepLen, y: from.y + (to.y - from.y) * moveT / stepLen };
            wv.dogFrame = phase;

            if (moveT === stepLen) {
                g.dogTx = g.tx; g.dogTy = g.ty;
                g.tx += dx; g.ty += dy;
                moving = false;
                pos = tileCenter(g.tx, g.ty);
                wv.frame = 0; wv.dogFrame = 0;
                const here = tileAt(g.tx, g.ty);
                if (tallGrass(here)) wv.rustle.set(g.ty * M.width + g.tx, 14);

                // cambio de zona o de provincia -> cartel
                const z = zoneAt(g.tx, g.ty), p = provinceAt(g.tx, g.ty);
                if (z !== zone || p !== province) { zone = z; province = p; showZoneBanner(); }
                sync();
                saveGame();

                if (here === T_PUERTA || here === T_VETPUERTA) {
                    yield* enterBuilding(here === T_VETPUERTA, g.tx, g.ty);   // entras por la puerta
                } else if (tallGrass(here) && rand(100) < 14) {
                    // encuentro en pasto alto
                    const id = ENCOUNTERS[zone][rand(5)];
                    yield* startBattle(id, false, -1);
                }
            }
        }

        if (V.bannerTimer > 0 && --V.bannerTimer === 0) V.banner = null;
        sync();
        yield;
    }
}

// Direccion segun las flechas apretadas: 0 abajo, 1 arriba, 2 izquierda, 3 derecha, -1 ninguna
function heldDirection() {
    if (hd('left')) return 2;
    if (hd('right')) return 3;
    if (hd('up')) return 1;
    if (hd('down')) return 0;
    return -1;
}

// ============================================================ dibujo
const groundCache = new Map();
let groundImg = null;
let titleBg, altoFront, estepaFront, trees, peaks, buildingArt, battleBgs = [], interiorArt = {}, counterArt, mapCache = null;

function initArt() {
    const family = { [T_AGUA]: 'w', [T_ROCA]: 'r', [T_CAMINO]: 'c' };
    const same = (t, x, y) => {
        if (x < 0 || y < 0 || x >= M.width || y >= M.height) return true;
        const f = family[t];
        return f !== undefined && family[tileAt(x, y)] === f;
    };
    groundImg = new Array(M.width * M.height);
    for (let y = 0; y < M.height; y++) for (let x = 0; x < M.width; x++) {
        let t = tileAt(x, y);
        const south = y >= 44;
        if (t >= T_CASA || t === T_ARBOL) t = south ? T_ARENA : T_PASTO;
        const nb = [same(t, x, y - 1), same(t, x + 1, y), same(t, x, y + 1), same(t, x - 1, y)];
        const v = (x * 7 + y * 13) % 2;
        const nbKey = (t === T_AGUA || t === T_ROCA || t === T_CAMINO) ? nb.map(b => +b).join('') : '';
        const key = `${t}:${v}:${nbKey}:${t === T_CAMINO && south ? 's' : ''}`;
        let cv = groundCache.get(key);
        if (!cv) {
            cv = mkCanvas(T, T);
            const c = cv.getContext('2d');
            const r = rngFrom(t * 1000 + v * 17 + nb.reduce((a, b, i) => a + (b ? 1 << i : 0), 0) * 3);
            if (t === T_PASTO) paintGrassBase(c, r, v === 1);
            else if (t === T_ALTO) paintTallGrass(c, r, 0, false);
            else if (t === T_AGUA) paintWater(c, r, nb);
            else if (t === T_CAMINO) paintPath(c, r, nb, south);
            else if (t === T_ROCA) paintRock(c, r, nb);
            else if (t === T_ARENA) paintSandBase(c, r);
            else if (t === T_ESTEPA) paintSteppeTufts(c, r, 0, false);
            groundCache.set(key, cv);
        }
        groundImg[y * M.width + x] = cv;
    }
    altoFront = [-3, 0, 3].map(s => { const cv = mkCanvas(T, T); paintTallGrass(cv.getContext('2d'), rngFrom(1), s, true); return cv; });
    estepaFront = [-3, 0, 3].map(s => { const cv = mkCanvas(T, T); paintSteppeTufts(cv.getContext('2d'), rngFrom(1), s, true); return cv; });
    trees = [makeTree(0), makeTree(1)];
    peaks = [makePeak(true), makePeak(false)];
    buildingArt = { house0: makeHouse(0), house1: makeHouse(1), house2: makeHouse(2), vet: makeVet() };
    for (let z = 0; z < 5; z++) battleBgs[z] = makeBattleBg(z);
    titleBg = makeBattleBg(1, false);
    interiorArt.house = makeInterior(false, M.house_grid);
    interiorArt.vet = makeInterior(true, M.vet_grid);
    counterArt = makeCounter();
}

// ------------------------------------------------------------ textos y paneles
function text(s, x, y, size = 26, color = '#fff', align = 'left', weight = 'bold', shadow = true) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    if (shadow) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(s, x + 2, y + 2); }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
}

function panel(x, y, w, h, fill = 'rgba(24,28,52,0.94)', edge = '#e8e8f4', r = 14) {
    ctx.save();
    rrect(ctx, x, y, w, h, r);
    ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = edge; ctx.stroke();
    rrect(ctx, x + 6, y + 6, w - 12, h - 12, r - 5);
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.stroke();
    ctx.restore();
}

function arrowDown(x, y, color = '#ffd84a') {
    ctx.beginPath(); ctx.moveTo(x - 10, y - 6); ctx.lineTo(x + 10, y - 6); ctx.lineTo(x, y + 6); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
}
function arrowRight(x, y, color = '#ffd84a') {
    ctx.beginPath(); ctx.moveTo(x - 7, y - 10); ctx.lineTo(x + 7, y); ctx.lineTo(x - 7, y + 10); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = OL; ctx.stroke();
}

function drawDialog() {
    const d = V.dialog;
    if (!d) return;
    panel(24, 466, 912, 158);
    // cartel con el nombre
    ctx.font = `bold 22px ${FONT}`;
    const nw = ctx.measureText(d.name).width + 36;
    panel(40, 430, nw, 46, 'rgba(206,52,60,0.97)', '#e8e8f4', 12);
    text(d.name, 58, 462, 22);
    if (d.choice) {
        const ch = d.choice;
        text(ch.prompt, 60, 516, 27);
        ch.opts.forEach((o, i) => text(o, 112, 560 + i * 40, 26, i === ch.sel ? '#ffe680' : '#fff'));
        arrowRight(84 + ch.blink * 3, 552 + ch.sel * 40);
    } else {
        text(d.l1, 60, 528, 28);
        text(d.l2, 60, 576, 28);
        if (d.arrow) arrowDown(900, 598 + Math.sin(frameCount / 6) * 2);
    }
}

// ------------------------------------------------------------ mundo
function drawCharAt(img, x, y) {
    ctx.drawImage(img, Math.round(x - 32), Math.round(y + 26 - 74));
}

function drawWorld() {
    const camX = Math.max(W / 2, Math.min(M.width * T - W / 2, wv.pos.x));
    const camY = Math.max(H / 2, Math.min(M.height * T - H / 2, wv.pos.y));
    const ox = Math.round(W / 2 - camX), oy = Math.round(H / 2 - camY);
    const x0 = Math.max(0, Math.floor(-ox / T) - 1), x1 = Math.min(M.width - 1, Math.floor((W - ox) / T) + 1);
    const y0 = Math.max(0, Math.floor(-oy / T) - 1), y1 = Math.min(M.height - 1, Math.floor((H - oy) / T) + 2);

    ctx.save();
    ctx.translate(ox, oy);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        ctx.drawImage(groundImg[y * M.width + x], x * T, y * T);
    }
    // brillos del agua
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (tileAt(x, y) !== T_AGUA) continue;
        for (let k = 0; k < 2; k++) {
            const h = (x * 73 + y * 151 + k * 37) % 97;
            const ph = ((frameCount + h * 7) % 120) / 120;
            const a = Math.sin(ph * Math.PI);
            if (a < 0.2) continue;
            const gx = x * T + 14 + (h * 5) % 34 + ph * 8, gy = y * T + 16 + (h * 3) % 32;
            ctx.globalAlpha = a * 0.8;
            ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 10, gy); ctx.stroke();
        }
    }
    ctx.globalAlpha = 1;

    // objetos ordenados por altura (de atras hacia adelante)
    const objs = [];
    for (let y = y0; y <= y1 + 1 && y < M.height; y++) for (let x = x0; x <= x1; x++) {
        const t = tileAt(x, y);
        if (t === T_ARBOL) { const tr = trees[(x * 5 + y * 3) % 3 === 0 ? 1 : 0]; objs.push({ y: y * T + T - 8, img: tr.img, x: x * T + T / 2 - tr.ax, top: y * T + T - 8 - tr.ay }); }
        else if (t === T_ROCA && (x * 7 + y * 13) % 2 === 1 && tileAt(x, y + 1) === T_ROCA) {
            const pk = peaks[(x + y) % 3 === 0 ? 1 : 0];
            objs.push({ y: y * T + T - 2, img: pk.img, x: x * T + T / 2 - pk.ax, top: y * T + T - 2 - pk.ay });
        }
    }
    M.buildings.forEach(([kind, variant, bx, by]) => {
        if (bx * T > (x1 + 2) * T || (bx + 5) * T < x0 * T || by * T > (y1 + 2) * T || (by + 3) * T < y0 * T) return;
        const art = kind === 'vet' ? buildingArt.vet : buildingArt['house' + variant];
        objs.push({ y: (by + 3) * T - 1, img: art.img, x: bx * T + art.ox, top: by * T + art.oy });
    });
    const chars = [];
    for (let i = 0; i < NPCS.length; i++) {
        const c = tileCenter(M.npc_tx[i], M.npc_ty[i]);
        chars.push({ y: c.y + 26, img: charSprite(NPCS[i].spr, wv.npcDir[i], 0), cx: c.x, cy: c.y });
    }
    if (g.starter >= 0) chars.push({ y: wv.dogPos.y + 26, img: followerSprite(g.starter, wv.dogDir, wv.dogFrame), cx: wv.dogPos.x, cy: wv.dogPos.y, dog: true });
    chars.push({ y: wv.pos.y + 26.5, img: charSprite('player', wv.dir, wv.frame), cx: wv.pos.x, cy: wv.pos.y });
    for (const c of chars) objs.push(c);
    objs.sort((a, b) => a.y - b.y);
    for (const o of objs) {
        if (o.cx !== undefined) {
            if (o.dog) ctx.drawImage(o.img, Math.round(o.cx - 32), Math.round(o.cy + 26 - 58));
            else drawCharAt(o.img, o.cx, o.cy);
            // pasto alto por delante de los pies
            const tx = Math.floor(o.cx / T), ty = Math.floor(o.cy / T);
            const t = tileAt(tx, ty);
            if (tallGrass(t)) {
                const key = ty * M.width + tx;
                const rs = wv.rustle.get(key) || 0;
                const set = t === T_ALTO ? altoFront : estepaFront;
                const fi = rs > 0 ? (Math.floor(rs / 2) % 2 ? 0 : 2) : 1;
                ctx.drawImage(set[fi], tx * T, ty * T);
            }
        } else {
            ctx.drawImage(o.img, o.x, o.top);
        }
    }
    ctx.restore();

    // cartel de provincia y zona
    if (V.banner) {
        const t = V.bannerTimer;
        const slide = Math.min(1, (150 - t) / 12) * Math.min(1, t / 14);
        const x = -420 + slide * 444;
        ctx.save();
        ctx.globalAlpha = Math.min(1, slide * 1.2);
        panel(x, 20, 420, 92, 'rgba(92,56,36,0.95)', '#f0dcb0', 12);
        text(V.banner.l1, x + 24, 60, 30, '#fff4dc');
        text(V.banner.l2, x + 24, 94, 19, '#f0c878');
        ctx.restore();
    }
    if (V.hint) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, V.hintTimer / 30);
        panel(160, 578, 640, 48, 'rgba(24,28,52,0.85)', '#e8e8f4', 12);
        text('A: ayuda   ·   M: mapa   ·   Enter: equipo   ·   Z: correr', 480, 610, 20, '#fff', 'center');
        ctx.restore();
    }
}

// ------------------------------------------------------------ interior
function drawInterior() {
    ctx.drawImage(iv.vet ? interiorArt.vet : interiorArt.house, 0, 0);
    const npcC = { x: iv.nx * T + T / 2, y: iv.ny * T + T / 2 };
    const list = [
        { y: npcC.y, draw: () => drawCharAt(charSprite(iv.who.spr, 0, 0), npcC.x, npcC.y) },
        { y: iv.pos.y + 0.5, draw: () => drawCharAt(charSprite('player', iv.dir, iv.frame), iv.pos.x, iv.pos.y) },
    ];
    if (iv.vet) list.push({ y: 4 * T + 20, draw: () => {
        ctx.drawImage(counterArt, 5 * T, 4 * T - 24);
        if (g.starter < 0) STARTERS.forEach((id, i) => drawCreature(ctx, id, [5.6, 6.5, 8.9][i] * T, 4 * T - 8, { sx: 0.3, sy: 0.3, flip: i === 2 }));
    } });
    list.sort((a, b) => a.y - b.y).forEach(o => o.draw());
}

// ------------------------------------------------------------ combate
function hpColor(idx) { return idx > 14 ? '#46d46a' : idx > 6 ? '#f4c430' : '#ec4a3a'; }

function hpBox(x, y, w, name, idx, hpTxt) {
    panel(x, y, w, hpTxt ? 104 : 82, 'rgba(250,246,232,0.95)', '#2b1d2a', 14);
    text(name, x + 22, y + 36, 26, '#2b1d2a', 'left', 'bold', false);
    const bx = x + 70, by = y + 50, bw = w - 96;
    text('PS', x + 22, by + 15, 17, '#c08a2a', 'left', 'bold', false);
    rrect(ctx, bx, by, bw, 18, 9); ctx.fillStyle = '#3a3440'; ctx.fill();
    if (idx > 0) {
        rrect(ctx, bx + 3, by + 3, (bw - 6) * idx / 28, 12, 6); ctx.fillStyle = hpColor(idx); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(bx + 6, by + 4, Math.max(0, (bw - 12) * idx / 28), 3);
    }
    if (hpTxt) text(hpTxt, x + w - 24, y + 94, 22, '#2b1d2a', 'right', 'bold', false);
}

function drawBolas(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    ctx.scale(1.5, 1.5);
    const pts = [[0, -14], [-13, 9], [13, 9]];
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#7a5a34';
    for (const [x, y] of pts) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke(); }
    for (const [x, y] of pts) ell(ctx, x, y, 7, 7, '#a8784a', 0, 2.5);
    for (const [x, y] of pts) ell(ctx, x - 2, y - 2, 2.2, 2.2, '#e0b888', 0, 0);
    ell(ctx, 0, 0, 3, 3, '#5a3a20', 0, 0);
    ctx.restore();
}

function star(x, y, rOut, rIn, n, fill, rot = 0) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
        const a = rot + i * Math.PI / n, r = i % 2 ? rIn : rOut;
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
}

function drawBattle() {
    ctx.drawImage(battleBgs[bv.zone], 0, 0);
    const m = g.team[bv.active];
    const drawOne = (s, id, flip) => {
        if (!s.vis) return;
        if (s.sx > 0.3 && s.sy > 0.3) {
            ctx.globalAlpha = 0.22 * s.sx;
            ell(ctx, s.x, s.y, 70 * s.sx, 14 * s.sx, '#000', 0, 0);
            ctx.globalAlpha = 1;
        }
        const breathe = bv.menu ? Math.sin(frameCount / 14 + (flip ? 1 : 0)) * 0.015 : 0;
        drawCreature(ctx, id, s.x, s.y, { flip, sx: s.sx, sy: s.sy * (1 + breathe), flash: s.flash });
    };
    drawOne(bv.wild, bv.id, true);
    drawOne(bv.mine, m.id, false);
    if (bv.bolas && bv.bolas.vis) drawBolas(bv.bolas);
    if (bv.hit && bv.hit.vis) {
        const r = 34 + bv.hit.f * 22;
        star(bv.hit.x, bv.hit.y, r, r * 0.45, 8, '#ffffff', bv.hit.f * 0.3);
        star(bv.hit.x, bv.hit.y, r * 0.7, r * 0.3, 8, '#ffd84a', bv.hit.f * 0.3 + 0.2);
    }
    for (const sp of bv.sparks) {
        if (!sp.vis) continue;
        star(sp.x, sp.y, 12 * sp.s, 4 * sp.s, 4, sp.k ? '#fff6a0' : '#ffffff', frameCount * 0.2);
    }
    for (const n of bv.numbers) {
        ctx.font = `bold 46px ${FONT}`; ctx.textAlign = 'center';
        ctx.lineWidth = 7; ctx.strokeStyle = '#2b1d2a'; ctx.strokeText(n.txt, n.x, n.y);
        ctx.fillStyle = '#ff5a4a'; ctx.fillText(n.txt, n.x, n.y);
    }
    hpBox(24, 24, 420, SPECIES[bv.id].name + (bv.trainer ? '  (de Tomás)' : ''), bv.wbar);
    hpBox(540, 336, 396, SPECIES[m.id].name, bv.mbar, `${bv.mhp}/${SPECIES[m.id].hp}`);

    // panel de abajo
    panel(12, 468, 936, 160);
    if (bv.msg) {
        text(bv.msg.l1, 48, 530, 28);
        text(bv.msg.l2, 48, 580, 28);
        if (bv.msg.arrow) arrowDown(904, 600);
    } else if (bv.menu) {
        text('¿Qué hace', 48, 530, 28);
        text(SPECIES[m.id].name + '?', 48, 576, 28, '#ffe680');
        panel(462, 480, 474, 136, 'rgba(250,246,232,0.97)', '#2b1d2a', 12);
        const opts = ['Atacar', 'Capturar', 'Cambiar', 'Huir'];
        const dim = (i) => bv.trainer && (i === 1 || i === 3);
        opts.forEach((o, i) => {
            const x = 520 + (i % 2) * 220, y = 532 + Math.floor(i / 2) * 54;
            text(o, x, y, 28, dim(i) ? '#9a96a0' : '#2b1d2a', 'left', 'bold', false);
        });
        const s = bv.menu.sel;
        arrowRight(498 + (s % 2) * 220 + bv.menu.blink * 3, 522 + Math.floor(s / 2) * 54);
    }
}

// ------------------------------------------------------------ listas
function listBackground(title, right) {
    const gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#24304e'); gr.addColorStop(1, '#141a2e');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.06;
    for (let y = 0; y < H; y += 40) for (let x = (y / 40) % 2 * 40; x < W; x += 80) ell(ctx, x, y, 8, 8, '#ffffff', 0, 0);
    ctx.globalAlpha = 1;
    text(title, 40, 62, 34, '#ffe680');
    if (right) text(right, W - 40, 62, 20, '#c8d0e8', 'right');
}

function drawTeamRows(showCursor) {
    if (g.team.length === 0) {
        text('Todavía no tenés animales.', W / 2, 280, 28, '#fff', 'center');
        text('Buscá a tu compañero en la Veterinaria (techo azul).', W / 2, 326, 22, '#c8d0e8', 'center');
        return;
    }
    g.team.forEach((m, i) => {
        const y = 92 + i * 78;
        const sel = showCursor && i === lv.sel;
        panel(70, y, 820, 68, sel ? 'rgba(70,90,150,0.95)' : 'rgba(40,48,80,0.9)', sel ? '#ffe680' : '#8a94b8', 12);
        drawCreature(ctx, m.id, 128, y + 62, { sx: 0.27, sy: 0.27 });
        text((i === 0 ? '★ ' : '') + SPECIES[m.id].name, 186, y + 44, 26, m.hp > 0 ? '#fff' : '#9a96a0');
        const max = SPECIES[m.id].hp, idx = barIndex(m.hp, max);
        if (m.hp > 0) {
            rrect(ctx, 530, y + 26, 200, 16, 8); ctx.fillStyle = '#3a3440'; ctx.fill();
            rrect(ctx, 533, y + 29, 194 * m.hp / max, 10, 5); ctx.fillStyle = hpColor(idx); ctx.fill();
            text(`PS ${m.hp}/${max}`, 860, y + 44, 22, '#fff', 'right');
        } else {
            text('KO', 860, y + 44, 26, '#ff6a5a', 'right');
        }
    });
    if (showCursor) arrowRight(48 + (Math.floor(lv.blink / 15) % 2) * 3, 92 + lv.sel * 78 + 34);
}

function drawList() {
    if (lv.mode === 'pick') {
        listBackground('ELEGÍ UN ANIMAL');
        drawTeamRows(true);
        text(lv.footer, 40, 618, 22, '#c8d0e8');
    } else if (lv.mode === 'team') {
        listBackground('EQUIPO', '◀ ▶  fauna');
        drawTeamRows(true);
        text('X: al frente    Z: volver', 40, 618, 22, '#c8d0e8');
    } else {
        listBackground(`FAUNA  ${capturedCount()}/10`, '◀ ▶  equipo');
        for (let i = 0; i < SPECIES_COUNT; i++) {
            const col = Math.floor(i / 5), row = i % 5;
            const x = 60 + col * 430, y = 92 + row * 98;
            const got = g.captured[i];
            panel(x, y, 400, 86, got ? 'rgba(48,72,60,0.92)' : 'rgba(40,44,64,0.9)', got ? '#9ee08a' : '#6a7090', 12);
            drawCreature(ctx, i, x + 56, y + 80, { sx: 0.3, sy: 0.3, silhouette: !got });
            text(got ? SPECIES[i].name : '???', x + 118, y + 54, 26, got ? '#fff' : '#8a90a8');
            text('#' + String(i + 1).padStart(2, '0'), x + 380, y + 30, 16, '#c8d0e8', 'right');
        }
        text('Z: volver', 40, 618, 22, '#c8d0e8');
    }
}

// ------------------------------------------------------------ ayuda
function drawHelp() {
    listBackground(`AYUDA  ${hv.page + 1}/${HELP.length}`, '◀ ▶  página');
    panel(80, 100, 800, 460, 'rgba(250,244,226,0.97)', '#8c5c38', 18);
    HELP[hv.page].forEach((l, i) => text(l, 130, 170 + i * 66, 30, '#3a2a20', 'left', 'bold', false));
    for (let i = 0; i < HELP.length; i++) ell(ctx, 480 - (HELP.length - 1) * 14 + i * 28, 536, 7, 7, i === hv.page ? '#ce343c' : '#d8c8a8', 0, 0);
    text('A o Z: cerrar', 40, 618, 22, '#c8d0e8');
}

// ------------------------------------------------------------ mapa de Argentina
const MAP_S = 3.55, MAP_OX = 150, MAP_OY = 40;
function mapProj(lon, lat) {
    const p = M.proj;
    return [(lon - p.lon0) * p.kx * MAP_S + MAP_OX, (p.latmax - lat) * p.ky * MAP_S + MAP_OY];
}
const PROV_TINTS = ['#9ed27c', '#f2e08a', '#f4b27e', '#c8aaee', '#82cccc'];
function provincePath(c, prov) {
    c.beginPath();
    for (const ring of prov.rings) {
        ring.forEach(([lo, la], i) => { const [x, y] = mapProj(lo, la); i ? c.lineTo(x, y) : c.moveTo(x, y); });
        c.closePath();
    }
}
function buildMapCache() {
    const cv = mkCanvas(W, H), c = cv.getContext('2d');
    const gr = c.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#5aa0dc'); gr.addColorStop(1, '#3a78c0');
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    c.globalAlpha = 0.15;
    for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) if ((x + y) % 64 === 0) ell(c, x, y, 2, 2, '#fff', 0, 0);
    c.globalAlpha = 1;
    // pais vecino (silueta) para dar contexto
    M.provinces.forEach((p, i) => {
        provincePath(c, p);
        c.fillStyle = PROV_TINTS[(i * 3 + (i >> 2)) % PROV_TINTS.length]; c.fill();
    });
    M.provinces.forEach(p => { provincePath(c, p); c.lineWidth = 1.5; c.strokeStyle = '#3a2c36'; c.stroke(); });
    c.font = `bold 30px ${FONT}`; c.fillStyle = '#ffffff'; c.textAlign = 'center';
    c.fillText('ARGENTINA', 240, 618);
    // rosa de los vientos
    const rx = 860, ry = 560;
    c.save(); c.translate(rx, ry);
    for (let k = 0; k < 4; k++) {
        c.rotate(Math.PI / 2);
        c.beginPath(); c.moveTo(0, -42); c.lineTo(8, 0); c.lineTo(-8, 0); c.closePath();
        c.fillStyle = k === 3 ? '#ce343c' : '#f4ecd8'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#2b1d2a'; c.stroke();
    }
    c.restore();
    c.font = `bold 20px ${FONT}`; c.fillStyle = '#fff'; c.fillText('N', rx, ry - 50);
    return cv;
}

function drawMap() {
    if (!mapCache) mapCache = buildMapCache();
    ctx.drawImage(mapCache, 0, 0);
    const prov = M.provinces[mv.province];
    if (prov) {
        const pulse = 0.55 + 0.25 * Math.sin(frameCount / 10);
        provincePath(ctx, prov);
        ctx.fillStyle = `rgba(255,255,255,${pulse})`; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#ce343c'; ctx.stroke();
    }
    const i = g.ty * M.width + g.tx;
    const mx = M.marker_x[i] * MAP_S + MAP_OX, my = M.marker_y[i] * MAP_S + MAP_OY;
    if (Math.floor(mv.blink / 15) % 2 === 0) {
        ell(ctx, mx, my, 9, 9, '#ee3a3a', 0, 3);
        ell(ctx, mx - 2, my - 2, 3, 3, '#ffffff', 0, 0);
    }
    ctx.globalAlpha = 0.6; ell(ctx, mx, my, 12 + (mv.blink % 30), 12 + (mv.blink % 30), 'rgba(0,0,0,0)', 0, 2); ctx.globalAlpha = 1;

    panel(470, 60, 450, 420, 'rgba(250,244,226,0.96)', '#8c5c38', 18);
    text('Provincia:', 500, 120, 24, '#8c5c38', 'left', 'bold', false);
    text(provinceName(mv.province), 500, 166, 36, '#2b1d2a', 'left', 'bold', false);
    text('Zona:', 500, 236, 24, '#8c5c38', 'left', 'bold', false);
    text(ZONE_NAMES[mv.zone], 500, 278, 26, '#2b1d2a', 'left', 'bold', false);
    text(`Fauna: ${capturedCount()}/10`, 500, 350, 24, '#2b1d2a', 'left', 'bold', false);
    text(`Equipo: ${g.team.length}/6`, 500, 390, 24, '#2b1d2a', 'left', 'bold', false);
    text('M: cerrar', 500, 450, 22, '#8c5c38', 'left', 'bold', false);
}

// ------------------------------------------------------------ titulo
function drawTitle() {
    ctx.drawImage(titleBg, 0, 0);
    ctx.fillStyle = 'rgba(255,160,80,0.18)'; ctx.fillRect(0, 0, W, H);
    // logo
    ctx.save();
    ctx.translate(W / 2, 150);
    ctx.rotate(-0.03);
    ctx.font = `900 96px ${FONT}`; ctx.textAlign = 'center';
    ctx.lineWidth = 16; ctx.strokeStyle = '#2b1d2a'; ctx.lineJoin = 'round'; ctx.strokeText('PAMPA', 0, 0);
    const gr = ctx.createLinearGradient(0, -80, 0, 10); gr.addColorStop(0, '#ffe680'); gr.addColorStop(1, '#f08a2a');
    ctx.fillStyle = gr; ctx.fillText('PAMPA', 0, 0);
    ctx.font = `900 78px ${FONT}`;
    ctx.strokeText('SALVAJE', 0, 84);
    ctx.fillStyle = '#ce343c'; ctx.fillText('SALVAJE', 0, 84);
    ctx.restore();
    text('Fauna autóctona argentina', W / 2, 282, 24, '#fff', 'center');
    // desfile de animales
    const parade = [0, 2, 10, 11, 12];
    parade.forEach((id, i) => {
        const x = 140 + i * 170, bob = Math.abs(Math.sin(frameCount / 12 + i)) * -10;
        ctx.globalAlpha = 0.22; ell(ctx, x, 470, 50, 10, '#000', 0, 0); ctx.globalAlpha = 1;
        drawCreature(ctx, id, x, 468 + bob, { sx: 0.62, sy: 0.62, flip: i > 2 });
    });
    if (tv.hasSave) {
        panel(330, 500, 300, 110, 'rgba(24,28,52,0.92)');
        ['Continuar', 'Nueva partida'].forEach((o, i) => text(o, 400, 545 + i * 42, 26, i === tv.sel ? '#ffe680' : '#fff'));
        arrowRight(378 + (Math.floor(tv.blink / 15) % 2) * 3, 536 + tv.sel * 42);
    } else if (Math.floor(tv.blink / 30) % 2 === 0) {
        text('Presioná Enter para empezar', W / 2, 570, 30, '#fff', 'center');
    }
    text('N: sonido sí/no', W - 20, 630, 16, 'rgba(255,255,255,0.8)', 'right');
}

// ------------------------------------------------------------ cuadro general
function render() {
    ctx.save();
    ctx.fillStyle = '#10141e'; ctx.fillRect(0, 0, W, H);
    switch (V.screen) {
    case 'title': drawTitle(); break;
    case 'world': drawWorld(); break;
    case 'interior': drawInterior(); break;
    case 'battle': drawBattle(); break;
    case 'list': drawList(); break;
    case 'help': drawHelp(); break;
    case 'map': drawMap(); break;
    }
    if (V.screen === 'interior') drawStarterPick();
    if (V.screen === 'world' || V.screen === 'interior') drawDialog();
    if (V.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${V.flash})`; ctx.fillRect(0, 0, W, H); }
    if (V.wipe > 0) {
        ctx.fillStyle = '#10141e';
        const h = V.wipe * H / 2;
        ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h);
        for (let i = 0; i < 8; i++) ctx.fillRect(0, i * 80, W * V.wipe * (i % 2 ? 1 : 0.8), 40);
    }
    if (V.fade > 0) { ctx.fillStyle = `rgba(16,20,30,${V.fade})`; ctx.fillRect(0, 0, W, H); }
    if (Snd.muted && V.screen !== 'title') text('🔇', W - 16, 34, 22, '#fff', 'right');
    ctx.restore();
}

// ------------------------------------------------------------ arranque y bucle a 60 cuadros por segundo
let scale = 1;
function resize() {
    const k = Math.min(innerWidth / W, innerHeight / H);
    canvas.style.width = Math.floor(W * k) + 'px';
    canvas.style.height = Math.floor(H * k) + 'px';
    scale = Math.min(2, Math.max(1, k * (window.devicePixelRatio || 1)));
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
}
addEventListener('resize', resize);

function start() {
    resize();
    initArt();
    const main = game();
    main.next();            // arranca el titulo antes del primer dibujo
    let last = performance.now(), acc = 0;
    const STEP = 1000 / 60;
    const loop = (now) => {
        acc = Math.min(acc + now - last, 200);
        last = now;
        while (acc >= STEP) {
            P = Object.assign({}, queued);
            for (const k in queued) delete queued[k];
            frameCount++;
            main.next();
            for (const [k, v] of wv.rustle) { if (v <= 1) wv.rustle.delete(k); else wv.rustle.set(k, v - 1); }
            acc -= STEP;
        }
        requestAnimationFrame(loop);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        render();
    };
    requestAnimationFrame(loop);
}
start();
