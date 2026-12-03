// PAMPA SALVAJE (web) - todo el arte se dibuja por codigo en canvas.
'use strict';

const T = 64;                       // casillero del mundo en pixeles
const OL = '#2b1d2a';               // color de contorno

// Tipos de casillero (mismo orden que el juego original)
const T_PASTO = 0, T_ALTO = 1, T_AGUA = 2, T_ARBOL = 3, T_CAMINO = 4, T_ROCA = 5, T_ARENA = 6, T_ESTEPA = 7,
      T_CASA = 8, T_PUERTA = 9, T_VET = 10, T_VETPUERTA = 11;

function rngFrom(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function mkCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
}

// ------------------------------------------------------------ primitivas
function ell(c, x, y, rx, ry, fill, rot = 0, lw = 4) {
    c.beginPath();
    c.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    if (lw) { c.lineWidth = lw; c.strokeStyle = OL; c.stroke(); }
}

function poly(c, pts, fill, lw = 4) {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (lw) { c.lineWidth = lw; c.lineJoin = 'round'; c.strokeStyle = OL; c.stroke(); }
}

function line(c, pts, color, w, cap = 'round') {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.lineWidth = w; c.lineCap = cap; c.lineJoin = 'round';
    c.strokeStyle = color;
    c.stroke();
}

// Trazo grueso con contorno (cuellos, colas, patas)
function limb(c, pts, color, w, curve = false) {
    const path = () => {
        c.beginPath();
        c.moveTo(pts[0][0], pts[0][1]);
        if (curve && pts.length === 3) c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
        else for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    };
    c.lineCap = 'round'; c.lineJoin = 'round';
    path(); c.lineWidth = w + 7; c.strokeStyle = OL; c.stroke();
    path(); c.lineWidth = w; c.strokeStyle = color; c.stroke();
}

function lin(c, x0, y0, x1, y1, stops) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
}

function eye(c, x, y, r) {
    ell(c, x, y, r, r * 1.12, '#1c1420', 0, 0);
    ell(c, x + r * 0.35, y - r * 0.4, r * 0.42, r * 0.42, '#ffffff', 0, 0);
    ell(c, x - r * 0.35, y + r * 0.45, r * 0.18, r * 0.18, '#ffffff', 0, 0);
}

function blush(c, x, y, r = 9) {
    c.globalAlpha = 0.45;
    ell(c, x, y, r, r * 0.6, '#ff7a8a', 0, 0);
    c.globalAlpha = 1;
}

function rrect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
}

// ------------------------------------------------------------ casilleros del mundo
const COL = {
    pasto: '#79c25a', pastoOsc: '#5ea846', pastoLuz: '#9bd874',
    alto: '#4f9c40', altoOsc: '#2f7633', altoLuz: '#74bf52',
    agua: '#3a8be0', aguaOsc: '#2b70c4', aguaLuz: '#8cc8ff', espuma: '#eaf7ff',
    arena: '#ecd9a2', arenaOsc: '#d3bb7f', arenaLuz: '#f7ead0',
    estepa: '#d8c283', estepaOsc: '#b9a061',
    camino: '#d8b077', caminoOsc: '#b48a52', caminoLuz: '#ead0a0',
    roca: '#8f8b9c', rocaOsc: '#676477', rocaLuz: '#b4b1c0',
};

function paintGrassBase(c, r, flowers) {
    c.fillStyle = COL.pasto; c.fillRect(0, 0, T, T);
    for (let i = 0; i < 7; i++) {               // manchones de tono
        c.globalAlpha = 0.25;
        ell(c, r() * T, r() * T, 8 + r() * 10, 5 + r() * 6, r() < 0.5 ? COL.pastoOsc : COL.pastoLuz, 0, 0);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 22; i++) {              // briznas
        const x = r() * T, y = 4 + r() * (T - 4);
        line(c, [[x, y], [x + (r() - 0.5) * 4, y - 4 - r() * 4]], r() < 0.6 ? COL.pastoOsc : COL.pastoLuz, 2);
    }
    if (flowers) {
        for (let i = 0; i < 3; i++) {
            const x = 8 + r() * 48, y = 8 + r() * 48, col = ['#ffffff', '#ffe066', '#ff9ec4'][Math.floor(r() * 3)];
            for (let k = 0; k < 5; k++) {
                const a = k / 5 * Math.PI * 2;
                ell(c, x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 2, 2, col, 0, 0);
            }
            ell(c, x, y, 1.6, 1.6, '#f0a020', 0, 0);
        }
    }
}

function paintSandBase(c, r, base = COL.arena) {
    c.fillStyle = base; c.fillRect(0, 0, T, T);
    for (let i = 0; i < 26; i++) {
        c.fillStyle = r() < 0.6 ? COL.arenaOsc : COL.arenaLuz;
        c.fillRect(Math.floor(r() * T), Math.floor(r() * T), 2, 2);
    }
    c.globalAlpha = 0.25;
    for (let i = 0; i < 3; i++) line(c, [[r() * T, r() * T], [r() * T, r() * T]], COL.arenaLuz, 3);
    c.globalAlpha = 1;
}

function paintSteppeBase(c, r) {
    c.fillStyle = COL.estepa; c.fillRect(0, 0, T, T);
    for (let i = 0; i < 20; i++) {
        c.fillStyle = r() < 0.5 ? COL.estepaOsc : COL.arenaLuz;
        c.fillRect(Math.floor(r() * T), Math.floor(r() * T), 2, 2);
    }
}

// Mata de pasto alto: briznas en abanico
function grassTuft(c, x, y, h, sway, dark, mid, light) {
    const blades = [[-9, -0.5, dark], [-5, -0.25, mid], [0, 0, light], [5, 0.25, mid], [9, 0.5, dark], [-2, -0.1, mid], [3, 0.1, light]];
    for (const [dx, lean, col] of blades) {
        const tipx = x + dx * 1.4 + lean * h * 0.5 + sway;
        c.beginPath();
        c.moveTo(x + dx - 2.5, y);
        c.quadraticCurveTo(x + dx + lean * 6, y - h * 0.55, tipx, y - h);
        c.quadraticCurveTo(x + dx + lean * 6 + 2, y - h * 0.5, x + dx + 2.5, y);
        c.closePath();
        c.fillStyle = col; c.fill();
    }
}

function paintTallGrass(c, r, sway, frontOnly) {
    if (!frontOnly) {
        c.fillStyle = COL.alto; c.fillRect(0, 0, T, T);
        c.globalAlpha = 0.35;
        for (let i = 0; i < 6; i++) ell(c, r() * T, r() * T, 10, 6, COL.altoOsc, 0, 0);
        c.globalAlpha = 1;
    }
    // la capa de adelante repite exactamente las matas de abajo (y >= 50): tapa los pies de quien camina
    let k = 0;
    for (const y of [18, 34, 50, 64]) {
        if (!frontOnly || y >= 50) {
            for (let x = 8 + (k % 2) * 8; x < T; x += 16) {
                grassTuft(c, x, y, 20, sway * ((k + x) % 2 ? 1 : -0.6), COL.altoOsc, '#3f8a38', COL.altoLuz);
            }
        }
        k++;
    }
}

function paintSteppeTufts(c, r, sway, frontOnly) {
    if (!frontOnly) paintSteppeBase(c, r);
    const spots = [[16, 24], [46, 18], [30, 40], [12, 56], [52, 52], [36, 64]];
    for (const [x, y] of spots) {
        if (frontOnly && y < 52) continue;
        grassTuft(c, x, y, 16, sway, '#8a7a34', '#b3a04a', '#d9c766');
    }
}

// Agua con orilla de arena y espuma en los lados que no son agua
function paintWater(c, r, nb) {
    c.fillStyle = lin(c, 0, 0, 0, T, [COL.agua, COL.aguaOsc]);
    c.fillRect(0, 0, T, T);
    c.globalAlpha = 0.35;
    for (let i = 0; i < 4; i++) {
        const x = r() * 48, y = 6 + r() * 52;
        line(c, [[x, y], [x + 10, y - 2], [x + 18, y]], COL.aguaLuz, 2);
    }
    c.globalAlpha = 1;
    const [n, e, s, w] = nb;
    const band = (x, y, ww, hh) => { c.fillStyle = COL.arena; c.fillRect(x, y, ww, hh); };
    const foam = (pts) => line(c, pts, COL.espuma, 4);
    if (!n) { band(0, 0, T, 9); foam([[0, 11], [T, 11]]); }
    if (!s) { band(0, T - 9, T, 9); foam([[0, T - 11], [T, T - 11]]); }
    if (!w) { band(0, 0, 9, T); foam([[11, 0], [11, T]]); }
    if (!e) { band(T - 9, 0, 9, T); foam([[T - 11, 0], [T - 11, T]]); }
}

function paintPath(c, r, nb, onSand) {
    if (onSand) paintSandBase(c, r); else paintGrassBase(c, r, false);
    const [n, e, s, w] = nb;
    const i = 9;
    const x0 = w ? 0 : i, y0 = n ? 0 : i, x1 = e ? T : T - i, y1 = s ? T : T - i;
    c.fillStyle = COL.caminoOsc;
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.fillStyle = COL.camino;
    c.fillRect(x0 + (w ? 0 : 3), y0 + (n ? 0 : 3), x1 - x0 - (w ? 0 : 3) - (e ? 0 : 3), y1 - y0 - (n ? 0 : 3) - (s ? 0 : 3));
    for (let k = 0; k < 9; k++) {
        const px = x0 + 4 + r() * (x1 - x0 - 8), py = y0 + 4 + r() * (y1 - y0 - 8);
        ell(c, px, py, 2 + r() * 2, 1.5 + r() * 1.5, r() < 0.5 ? COL.caminoOsc : COL.caminoLuz, 0, 0);
    }
    // huellas de carreta
    c.globalAlpha = 0.18;
    if (n || s) { line(c, [[22, y0], [22, y1]], '#7a5630', 3); line(c, [[42, y0], [42, y1]], '#7a5630', 3); }
    if (e || w) { line(c, [[x0, 24], [x1, 24]], '#7a5630', 3); line(c, [[x0, 42], [x1, 42]], '#7a5630', 3); }
    c.globalAlpha = 1;
}

function paintRock(c, r, nb) {
    const [n, e, s, w] = nb;
    c.fillStyle = lin(c, 0, 0, T, T, [COL.rocaLuz, COL.roca, COL.rocaOsc]);
    c.fillRect(0, 0, T, T);
    for (let i = 0; i < 4; i++) {
        const x = 8 + r() * 48, y = 10 + r() * 44, rr = 6 + r() * 8;
        ell(c, x, y + 2, rr, rr * 0.7, COL.rocaOsc, 0, 0);
        ell(c, x, y, rr, rr * 0.7, COL.roca, 0, 0);
        ell(c, x - rr * 0.3, y - rr * 0.25, rr * 0.45, rr * 0.3, COL.rocaLuz, 0, 0);
    }
    c.globalAlpha = 0.5;
    for (let i = 0; i < 3; i++) {
        const x = r() * T, y = r() * T;
        line(c, [[x, y], [x + 6, y + 5], [x + 4, y + 11]], '#4f4c5e', 2);
    }
    c.globalAlpha = 1;
    if (!s) {               // cara del acantilado
        c.fillStyle = '#5d5a6c'; c.fillRect(0, T - 16, T, 16);
        for (let x = 4; x < T; x += 10) line(c, [[x, T - 14], [x + 2, T - 2]], '#48465a', 3);
        c.fillStyle = OL; c.fillRect(0, T - 3, T, 3);
    }
    c.fillStyle = OL;
    if (!n) c.fillRect(0, 0, T, 3);
    if (!w) c.fillRect(0, 0, 3, T);
    if (!e) c.fillRect(T - 3, 0, 3, T);
}

// ------------------------------------------------------------ objetos altos (arboles, cerros)
function makeTree(kind) {
    const cv = mkCanvas(110, 140), c = cv.getContext('2d');
    const cx = 55, by = 132;
    c.globalAlpha = 0.25; ell(c, cx, by - 4, 34, 10, '#000', 0, 0); c.globalAlpha = 1;
    // tronco
    poly(c, [[cx - 9, by - 4], [cx - 6, by - 52], [cx + 6, by - 52], [cx + 9, by - 4]], '#7a4c2c', 4);
    line(c, [[cx - 2, by - 10], [cx - 1, by - 44]], '#9a6a44', 3);
    const leaves = kind === 0 ? ['#2f7a3a', '#3f9a44', '#62bd56', '#8ad86a'] : ['#b84a86', '#e070b0', '#f49ac8', '#ffd0e6'];
    const blobs = [[cx, 52, 40, 34], [cx - 26, 64, 24, 20], [cx + 26, 64, 24, 20], [cx - 12, 36, 24, 22], [cx + 14, 34, 24, 22]];
    for (const [x, y, rx, ry] of blobs) ell(c, x, y, rx + 3, ry + 3, OL, 0, 0);
    for (const [x, y, rx, ry] of blobs) ell(c, x, y, rx, ry, leaves[0], 0, 0);
    for (const [x, y, rx, ry] of blobs) ell(c, x - 3, y - 4, rx * 0.8, ry * 0.75, leaves[1], 0, 0);
    for (const [x, y, rx, ry] of blobs) ell(c, x - 7, y - 9, rx * 0.45, ry * 0.4, leaves[2], 0, 0);
    const r = rngFrom(kind * 99 + 7);
    for (let i = 0; i < 14; i++) ell(c, cx - 36 + r() * 72, 22 + r() * 54, 2.5, 2.5, leaves[3], 0, 0);
    return { img: cv, ax: cx, ay: by - 4 };
}

function makePeak(snow) {
    const cv = mkCanvas(100, 130), c = cv.getContext('2d');
    const by = 124;
    poly(c, [[6, by], [50, 10], [94, by]], '#7d7a8c', 4);
    poly(c, [[50, 10], [94, by], [56, by]], '#5f5c70', 0);
    line(c, [[50, 10], [56, by]], '#6e6b80', 2);
    if (snow) {
        poly(c, [[34, 44], [50, 10], [66, 44], [58, 38], [50, 48], [42, 38]], '#f6f8ff', 3);
        poly(c, [[50, 10], [66, 44], [58, 38], [52, 30]], '#d6dcef', 0);
    }
    return { img: cv, ax: 50, ay: by - 4 };
}

// ------------------------------------------------------------ edificios
const ROOF_COLORS = [['#b4553a', '#d87052', '#8c3e2a'], ['#6f7586', '#9198aa', '#545a6a'], ['#a0784e', '#c49a68', '#7e5c38']];

function makeHouse(variant) {
    const w = 4 * T, h = 3 * T, top = 40;
    const cv = mkCanvas(w + 16, h + top), c = cv.getContext('2d');
    c.translate(8, top);
    const [rf, rl, rd] = ROOF_COLORS[variant];
    c.globalAlpha = 0.22; ell(c, w / 2, h - 2, w / 2 + 4, 12, '#000', 0, 0); c.globalAlpha = 1;
    // pared
    c.fillStyle = OL; c.fillRect(6, 92, w - 12, h - 92);
    c.fillStyle = lin(c, 0, 96, 0, h, ['#f8ecd4', '#e6d2ae']);
    c.fillRect(10, 96, w - 20, h - 100);
    c.fillStyle = '#cdb68c'; c.fillRect(10, h - 16, w - 20, 12);           // zocalo
    // techo a dos aguas
    poly(c, [[-6, 104], [24, -30], [w - 24, -30], [w + 6, 104]], rf, 5);
    c.save();
    c.beginPath(); c.moveTo(-6, 104); c.lineTo(24, -30); c.lineTo(w - 24, -30); c.lineTo(w + 6, 104); c.closePath(); c.clip();
    for (let y = -24; y < 104; y += 14) {
        line(c, [[-10, y], [w + 10, y]], rd, 3);
        for (let x = (y / 14) % 2 ? 0 : 12; x < w; x += 24) line(c, [[x, y], [x, y + 14]], rd, 2);
        line(c, [[-10, y + 3], [w + 10, y + 3]], rl, 2);
    }
    c.restore();
    c.fillStyle = OL; c.fillRect(-8, 100, w + 16, 8);
    c.fillStyle = rd; c.fillRect(-6, 101, w + 12, 5);
    // chimenea
    poly(c, [[w - 70, -10], [w - 70, -46], [w - 46, -46], [w - 46, -2]], '#c8b8a4', 4);
    c.fillStyle = OL; c.fillRect(w - 74, -50, 32, 7);
    // puerta en la columna 1
    const dx = T + 12, dw = T - 24;
    c.fillStyle = OL; rrect(c, dx - 4, 118, dw + 8, h - 114, 14); c.fill();
    c.fillStyle = lin(c, dx, 120, dx + dw, 120, ['#8a5530', '#a8683c', '#7a4826']);
    rrect(c, dx, 122, dw, h - 122, 11); c.fill();
    line(c, [[dx + dw / 2, 126], [dx + dw / 2, h]], '#6a3e20', 2);
    ell(c, dx + dw - 8, 160, 2.5, 2.5, '#ffd34a', 0, 0);
    c.fillStyle = '#b84a3a'; c.fillRect(dx - 6, h - 6, dw + 12, 6);           // felpudo
    // ventanas con postigos
    for (const wx of [2.3 * T, 3.15 * T]) {
        c.fillStyle = OL; c.fillRect(wx - 4, 126, 40, 38);
        c.fillStyle = '#9ad4f0'; c.fillRect(wx, 130, 32, 30);
        c.fillStyle = '#d6f0ff'; c.fillRect(wx + 3, 133, 10, 10);
        line(c, [[wx + 16, 130], [wx + 16, 160]], OL, 3);
        line(c, [[wx, 145], [wx + 32, 145]], OL, 3);
        c.fillStyle = '#3f6fb0'; c.fillRect(wx - 12, 126, 9, 38); c.fillRect(wx + 35, 126, 9, 38);
        c.fillStyle = '#d06a8a';
        for (let k = 0; k < 4; k++) ell(c, wx + 4 + k * 8, 166, 4, 3, k % 2 ? '#ff8fb0' : '#ffd24a', 0, 0);
    }
    return { img: cv, ox: -8, oy: -top };
}

function makeVet() {
    const w = 5 * T, h = 3 * T, top = 40;
    const cv = mkCanvas(w + 16, h + top), c = cv.getContext('2d');
    c.translate(8, top);
    c.globalAlpha = 0.22; ell(c, w / 2, h - 2, w / 2 + 4, 12, '#000', 0, 0); c.globalAlpha = 1;
    c.fillStyle = OL; c.fillRect(6, 92, w - 12, h - 92);
    c.fillStyle = lin(c, 0, 96, 0, h, ['#ffffff', '#dfe6ee']);
    c.fillRect(10, 96, w - 20, h - 100);
    c.fillStyle = '#9fb6cc'; c.fillRect(10, h - 16, w - 20, 12);
    // techo azul
    poly(c, [[-6, 104], [20, -30], [w - 20, -30], [w + 6, 104]], '#3b7ed6', 5);
    c.save();
    c.beginPath(); c.moveTo(-6, 104); c.lineTo(20, -30); c.lineTo(w - 20, -30); c.lineTo(w + 6, 104); c.closePath(); c.clip();
    for (let y = -24; y < 104; y += 14) {
        line(c, [[-10, y], [w + 10, y]], '#2a5fae', 3);
        line(c, [[-10, y + 3], [w + 10, y + 3]], '#66a2ee', 2);
    }
    c.restore();
    c.fillStyle = OL; c.fillRect(-8, 100, w + 16, 8);
    c.fillStyle = '#2a5fae'; c.fillRect(-6, 101, w + 12, 5);
    // cartel con cruz y huellita
    const sx = w / 2;
    ell(c, sx, 30, 34, 34, '#ffffff', 0, 5);
    c.fillStyle = '#2fb36a';
    c.fillRect(sx - 8, 8, 16, 44); c.fillRect(sx - 22, 22, 44, 16);
    c.fillStyle = '#ffffff';
    ell(c, sx, 34, 5, 4, '#ffffff', 0, 0);
    for (const [px, py] of [[-6, 26], [0, 24], [6, 26]]) ell(c, sx + px, py, 2, 2.4, '#ffffff', 0, 0);
    // puerta doble de vidrio en la columna 2
    const dx = 2 * T + 8, dw = T - 16;
    c.fillStyle = OL; c.fillRect(dx - 4, 114, dw + 8, h - 114);
    c.fillStyle = '#7ec4ea'; c.fillRect(dx, 118, dw, h - 118);
    c.fillStyle = '#c8ecff'; c.fillRect(dx + 4, 122, 8, 50);
    line(c, [[dx + dw / 2, 118], [dx + dw / 2, h]], OL, 3);
    c.fillStyle = '#2fb36a'; c.fillRect(dx - 6, h - 6, dw + 12, 6);
    // ventanas grandes
    for (const wx of [0.4 * T, 3.4 * T]) {
        c.fillStyle = OL; c.fillRect(wx - 4, 122, 84, 42);
        c.fillStyle = '#9ad4f0'; c.fillRect(wx, 126, 76, 34);
        c.fillStyle = '#d6f0ff'; c.fillRect(wx + 4, 130, 18, 10);
        line(c, [[wx + 38, 126], [wx + 38, 160]], OL, 3);
    }
    c.font = 'bold 15px "Trebuchet MS", sans-serif';
    c.fillStyle = '#2a5fae'; c.textAlign = 'center';
    c.fillText('VETERINARIA', sx, 92);
    return { img: cv, ox: -8, oy: -top };
}

// ------------------------------------------------------------ personajes (64x80, pies en 32,74)
const CHAR_SPECS = {
    player: { skin: '#f0be96', skinS: '#c88c68', hat: 'sombrero', hatC: '#5c3824', hatL: '#8c5c38', gar: 'poncho', g: '#ce343c', gS: '#962030', stripe: '#faf0dc', pants: '#42527a', boots: '#3c281e', hair: '#32221a' },
    npc0: { skin: '#e8b088', skinS: '#be8262', hat: 'sombrero', hatC: '#282830', hatL: '#505060', gar: 'poncho', g: '#3c5aaa', gS: '#283c82', stripe: '#faf0dc', pants: '#c8b48c', boots: '#3c281e', hair: '#6e6464', extra: 'mustache' },
    npc1: { skin: '#f0c8aa', skinS: '#c89678', hat: 'gorra', hatC: '#3c6e46', hatL: '#609c64', gar: 'vest', g: '#5a8c50', gS: '#3c643c', stripe: '#f0dc50', pants: '#785a3c', boots: '#32241c', hair: '#5a3824', extra: 'braid' },
    npc2: { skin: '#d2966e', skinS: '#aa7050', hat: 'sombrero', hatC: '#f0c83c', hatL: '#ffe26e', gar: 'vest', g: '#466e96', gS: '#325078', stripe: '#faf0dc', pants: '#3c465a', boots: '#281e1c', hair: '#3c281e', extra: 'beard' },
    npc3: { skin: '#ecba96', skinS: '#c48c6a', hat: 'sombrero', hatC: '#321e1e', hatL: '#643c32', gar: 'poncho', g: '#32323c', gS: '#1e1e28', stripe: '#d23232', pants: '#3c3c46', boots: '#1e1414', hair: '#281814' },
    npc4: { skin: '#f0c4aa', skinS: '#c8967c', hat: 'none', hatC: '#824696', hatL: '#aa6ebe', gar: 'coat', g: '#c878c8', gS: '#965096', stripe: '#faf0fa', pants: '#5a3c6e', boots: '#321e32', hair: '#50285a', extra: 'bun', glasses: true },
    npc5: { skin: '#c88c64', skinS: '#a06848', hat: 'chullo', hatC: '#dc5a32', hatL: '#fa8c50', gar: 'poncho', g: '#329696', gS: '#1e6e6e', stripe: '#fad23c', pants: '#6e4632', boots: '#281c18', hair: '#1e1414' },
    npc6: { skin: '#f0c8aa', skinS: '#c8967c', hat: 'none', hatC: '#fafafa', hatL: '#dce6f0', gar: 'coat', g: '#fafafc', gS: '#c8d2e0', stripe: '#4682d2', pants: '#465a82', boots: '#322828', hair: '#3c281e', extra: 'stethoscope' },
    npc7: { skin: '#f0c8aa', skinS: '#c8967c', hat: 'none', hatC: '#aaaab0', hatL: '#d2d2d8', gar: 'poncho', g: '#e68296', gS: '#b45a6e', stripe: '#fae6f0', pants: '#6e506e', boots: '#3c2828', hair: '#d2d2d8', extra: 'bun' },
    npc8: { skin: '#ecba96', skinS: '#c48c6a', hat: 'gorra', hatC: '#3c8cdc', hatL: '#6eb4fa', gar: 'vest', g: '#f0c83c', gS: '#c8a01e', stripe: '#fafafa', pants: '#3c5a96', boots: '#f0f0f0', hair: '#5a3824', kid: true },
    npc9: { skin: '#dea67e', skinS: '#b67c5c', hat: 'sombrero', hatC: '#c8aa6e', hatL: '#e6c88c', gar: 'vest', g: '#825a3c', gS: '#604028', stripe: '#e6d2aa', pants: '#5a5046', boots: '#32241c', hair: '#968c82', extra: 'mustache' },
};

function drawCharacter(c, s, dir, frame) {
    // dir: 0 abajo, 1 arriba, 2 izquierda, 3 derecha; frame 0..3 (quieto, paso, quieto, paso)
    if (dir === 2) { c.save(); c.translate(64, 0); c.scale(-1, 1); drawCharacter(c, s, 3, frame); c.restore(); return; }
    const step = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    const bob = step ? -2 : 0;
    const kid = s.kid ? 5 : 0;
    const side = dir === 3;
    c.globalAlpha = 0.25; ell(c, 32, 74, 16, 5, '#000', 0, 0); c.globalAlpha = 1;

    // piernas y botas
    if (side) {
        for (const k of [-1, 1]) {
            const lx = 32 + k * step * 6;
            line(c, [[lx, 54 + kid], [lx, 70]], OL, 11);
            line(c, [[lx, 54 + kid], [lx, 68]], s.pants, 7);
            ell(c, lx + 2, 71, 7, 4, s.boots, 0, 2.5);
        }
    } else {
        for (const k of [-1, 1]) {
            const lx = 32 + k * 7;
            const lift = (step === k) ? 3 : 0;
            line(c, [[lx, 54 + kid], [lx, 70 - lift]], OL, 11);
            line(c, [[lx, 54 + kid], [lx, 68 - lift]], s.pants, 7);
            ell(c, lx, 71 - lift, 6, 4, s.boots, 0, 2.5);
        }
    }
    c.save(); c.translate(0, bob + kid);

    // brazos (atras del cuerpo en vista lateral)
    const armSwing = step * 5;
    if (!side && s.gar !== 'poncho') {
        for (const k of [-1, 1]) {
            line(c, [[32 + k * 13, 36], [32 + k * 16, 52 + (k === step ? -2 : 0)]], OL, 10);
            line(c, [[32 + k * 13, 36], [32 + k * 16, 51 + (k === step ? -2 : 0)]], s.g, 6);
            ell(c, 32 + k * 16, 54, 3.5, 3.5, s.skin, 0, 2);
        }
    }

    // torso
    if (s.gar === 'poncho') {
        poly(c, [[20, 34], [44, 34], [52, 58], [12, 58]], s.g, 3.5);
        c.fillStyle = s.stripe; c.fillRect(14, 49, 36, 4);
        c.fillStyle = s.gS; c.fillRect(13, 54, 38, 3);
        for (let x = 14; x < 51; x += 4) line(c, [[x, 58], [x, 61]], s.g, 2);
        if (dir === 0) poly(c, [[28, 34], [36, 34], [32, 40]], s.gS, 0);
    } else if (s.gar === 'vest') {
        poly(c, [[21, 34], [43, 34], [45, 56], [19, 56]], s.stripe, 3.5);
        if (dir === 0) {
            poly(c, [[21, 34], [29, 34], [30, 56], [19, 56]], s.g, 0);
            poly(c, [[35, 34], [43, 34], [45, 56], [34, 56]], s.g, 0);
        } else if (dir === 1) {
            poly(c, [[21, 34], [43, 34], [45, 56], [19, 56]], s.g, 0);
        } else {
            poly(c, [[21, 34], [38, 34], [40, 56], [19, 56]], s.g, 0);
        }
        line(c, [[19, 56], [45, 56]], OL, 3);
    } else {
        poly(c, [[21, 34], [43, 34], [47, 62], [17, 62]], s.g, 3.5);
        if (dir === 0) { line(c, [[32, 36], [32, 62]], s.gS, 2); poly(c, [[27, 34], [37, 34], [32, 42]], s.stripe, 0); }
        if (s.extra === 'stethoscope' && dir !== 1) {
            c.beginPath(); c.arc(32, 36, 9, 0.2, Math.PI - 0.2); c.lineWidth = 2.5; c.strokeStyle = '#323240'; c.stroke();
            ell(c, 38, 46, 3, 3, '#c0c8d8', 0, 1.5);
        }
    }
    if (side) {   // brazo de adelante
        line(c, [[32, 38], [32 + armSwing, 52]], OL, 10);
        line(c, [[32, 38], [32 + armSwing, 51]], s.gar === 'poncho' ? s.gS : s.g, 6);
        ell(c, 32 + armSwing, 54, 3.5, 3.5, s.skin, 0, 2);
    }

    // cabeza
    const hx = 32, hy = 22;
    if (s.extra === 'braid' && dir !== 0) {
        line(c, [[hx - (side ? 10 : 0), hy + 4], [hx - (side ? 13 : 0), hy + 24]], OL, 8);
        line(c, [[hx - (side ? 10 : 0), hy + 4], [hx - (side ? 13 : 0), hy + 23]], s.hair, 4);
    }
    ell(c, hx, hy, 13, 13, s.skin, 0, 3.5);
    if (dir === 1) {
        ell(c, hx, hy - 1, 12, 11.5, s.hair, 0, 0);
    } else if (side) {
        c.beginPath(); c.ellipse(hx - 3, hy - 4, 12, 9, 0, Math.PI * 0.85, Math.PI * 2.05); c.fillStyle = s.hair; c.fill();
        ell(c, hx + 6, hy + 1, 2.6, 3, '#1c1420', 0, 0);
        ell(c, hx + 6.8, hy, 0.9, 0.9, '#fff', 0, 0);
        ell(c, hx + 13, hy + 4, 2.2, 2, s.skinS, 0, 0);
        blush(c, hx + 3, hy + 7, 3);
        ell(c, hx - 4, hy + 2, 3, 3.5, s.skinS, 0, 0);
    } else {
        c.beginPath(); c.ellipse(hx, hy - 5, 13, 8, 0, Math.PI, Math.PI * 2); c.fillStyle = s.hair; c.fill();
        for (const k of [-1, 1]) {
            ell(c, hx + k * 5, hy + 1, 2.4, 3, '#1c1420', 0, 0);
            ell(c, hx + k * 5 + 0.8, hy, 0.9, 0.9, '#fff', 0, 0);
            blush(c, hx + k * 8, hy + 6, 3);
        }
    }
    if (s.glasses && dir !== 1) {
        c.lineWidth = 1.8; c.strokeStyle = '#2a2030';
        if (side) { c.beginPath(); c.arc(hx + 6, hy + 1, 4.2, 0, Math.PI * 2); c.stroke(); }
        else for (const k of [-1, 1]) { c.beginPath(); c.arc(hx + k * 5, hy + 1, 4.2, 0, Math.PI * 2); c.stroke(); }
    }
    if (s.extra === 'mustache' && dir !== 1) {
        if (side) line(c, [[hx + 5, hy + 7], [hx + 12, hy + 7]], s.hair, 3);
        else { line(c, [[hx - 6, hy + 8], [hx, hy + 6], [hx + 6, hy + 8]], s.hair, 3); }
    }
    if (s.extra === 'beard' && dir !== 1) {
        c.beginPath();
        if (side) c.ellipse(hx + 4, hy + 9, 8, 6, 0, 0, Math.PI);
        else c.ellipse(hx, hy + 8, 10, 7, 0, 0, Math.PI);
        c.fillStyle = s.hair; c.fill();
    }
    if (s.extra === 'bun') ell(c, hx + (side ? -9 : 0), hy - 12, 6, 6, s.hair, 0, 2.5);

    // sombreros
    if (s.hat === 'sombrero') {
        ell(c, hx, hy - 9, 20, 5.5, s.hatC, 0, 3);
        poly(c, [[hx - 9, hy - 9], [hx - 8, hy - 22], [hx + 8, hy - 22], [hx + 9, hy - 9]], s.hatC, 3);
        c.fillStyle = s.hatL; c.fillRect(hx - 8, hy - 13, 16, 3);
    } else if (s.hat === 'gorra') {
        c.beginPath(); c.ellipse(hx, hy - 7, 13, 10, 0, Math.PI, Math.PI * 2); c.closePath();
        c.fillStyle = s.hatC; c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
        if (dir === 0) ell(c, hx, hy - 6, 11, 3, s.hatL, 0, 2);
        else if (side) ell(c, hx + 12, hy - 7, 8, 2.6, s.hatL, 0, 2);
    } else if (s.hat === 'chullo') {
        c.beginPath(); c.ellipse(hx, hy - 5, 14, 12, 0, Math.PI, Math.PI * 2); c.closePath();
        c.fillStyle = s.hatC; c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
        for (let k = -2; k <= 2; k++) ell(c, hx + k * 5, hy - 9, 1.6, 1.6, s.stripe, 0, 0);
        c.fillStyle = s.hatL; c.fillRect(hx - 13, hy - 6, 26, 3);
        if (!side) for (const k of [-1, 1]) poly(c, [[hx + k * 13, hy - 5], [hx + k * 14, hy + 9], [hx + k * 9, hy - 3]], s.hatC, 2);
        else poly(c, [[hx - 6, hy - 5], [hx - 7, hy + 9], [hx - 1, hy - 3]], s.hatC, 2);
        ell(c, hx, hy - 18, 4, 4, s.stripe, 0, 2);
    }
    c.restore();
}

// Cotorra que te sigue saltando (64x64, pies en 32,58)
function drawParrotSmall(c, dir, frame) {
    if (dir === 2) { c.save(); c.translate(64, 0); c.scale(-1, 1); drawParrotSmall(c, 3, frame); c.restore(); return; }
    const hop = frame === 1 || frame === 3 ? -6 : 0;
    const flap = frame === 1 || frame === 3;
    c.globalAlpha = 0.25; ell(c, 32, 58, 11, 3.5, '#000', 0, 0); c.globalAlpha = 1;
    c.save(); c.translate(0, hop);
    if (dir === 3) {
        poly(c, [[26, 42], [10, 58], [16, 59], [30, 46]], '#3f8a34', 2.5);
        line(c, [[30, 50], [30, 57]], '#9a9aa0', 3); line(c, [[36, 50], [36, 57]], '#9a9aa0', 3);
        ell(c, 32, 40, 11, 13, '#6cc04a', 0, 3);
        ell(c, 37, 42, 6, 8, '#d0d4d0', 0, 0);
        ell(c, 28, 40, 7, 10, flap ? '#3a6ad0' : '#58a840', flap ? -0.9 : -0.1, 2.5);
        ell(c, 38, 26, 9, 8.5, '#6cc04a', 0, 3);
        ell(c, 42, 28, 5, 5, '#d6dad4', 0, 0);
        poly(c, [[45, 23], [52, 26], [47, 31]], '#f4a640', 2);
        ell(c, 41, 25, 1.8, 2, '#1c1420', 0, 0);
    } else {
        const front = dir === 0;
        line(c, [[28, 50], [28, 57]], '#9a9aa0', 3); line(c, [[36, 50], [36, 57]], '#9a9aa0', 3);
        if (!front) poly(c, [[28, 46], [32, 60], [36, 46]], '#3f8a34', 2.5);
        for (const k of [-1, 1]) ell(c, 32 + k * 10, 40, 5, 9, flap ? '#3a6ad0' : '#58a840', k * (flap ? 0.9 : 0.2), 2.5);
        ell(c, 32, 40, 10, 13, '#6cc04a', 0, 3);
        if (front) ell(c, 32, 42, 6, 9, '#d0d4d0', 0, 0);
        ell(c, 32, 25, 9, 8.5, '#6cc04a', 0, 3);
        if (front) {
            ell(c, 32, 28, 6, 4.5, '#d6dad4', 0, 0);
            poly(c, [[29, 27], [35, 27], [32, 33]], '#f4a640', 1.5);
            for (const k of [-1, 1]) ell(c, 32 + k * 4, 23, 1.7, 2, '#1c1420', 0, 0);
        }
    }
    c.restore();
}

// Perro o gato que te sigue (64x64, pies en 32,58)
function drawDogSmall(c, dir, frame, cat = false) {
    if (dir === 2) { c.save(); c.translate(64, 0); c.scale(-1, 1); drawDogSmall(c, 3, frame, cat); c.restore(); return; }
    const step = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    const body = cat ? '#eea050' : '#dcaa66', dark = cat ? '#c0702c' : '#a8743e', light = cat ? '#fff4e4' : '#f8f0e0';
    c.globalAlpha = 0.25; ell(c, 32, 58, 15, 4.5, '#000', 0, 0); c.globalAlpha = 1;
    if (dir === 3) {
        line(c, [[16, 38], [8 + step * 2, 26]], OL, 8); line(c, [[16, 38], [8 + step * 2, 27]], body, 4);
        for (const [x, k] of [[20, 1], [26, -1], [40, -1], [46, 1]]) {
            const o = step * k * 3;
            line(c, [[x, 44], [x + o, 56]], OL, 8); line(c, [[x, 44], [x + o, 55]], k > 0 ? dark : body, 4.5);
        }
        ell(c, 32, 42, 17, 9, body, 0, 3);
        if (!cat) poly(c, [[40, 34], [48, 34], [46, 42]], '#d83a3a', 2);
        ell(c, 48, 30, 10, 9, body, 0, 3);
        ell(c, 56, 33, 5.5, 4.2, light, 0, 2);
        ell(c, 60, 31, 2, 1.8, cat ? '#ff8a9a' : '#1c1420', 0, 0);
        if (cat) { poly(c, [[41, 24], [42, 14], [48, 22]], body, 2); poly(c, [[48, 22], [53, 13], [55, 24]], body, 2); }
        else ell(c, 44, 29, 4, 7, dark, 0.4, 2);
        ell(c, 51, 27, 2, 2.3, '#1c1420', 0, 0);
    } else {
        const front = dir === 0;
        if (!front) { line(c, [[32, 36], [32 + step * 3, 24]], OL, 8); line(c, [[32, 36], [32 + step * 3, 25]], body, 4); }
        for (const k of [-1, 1]) {
            const lift = step === k ? 3 : 0;
            line(c, [[32 + k * 7, 46], [32 + k * 8, 56 - lift]], OL, 8);
            line(c, [[32 + k * 7, 46], [32 + k * 8, 55 - lift]], body, 4.5);
        }
        ell(c, 32, 42, 12, 11, body, 0, 3);
        if (front) ell(c, 32, 44, 7, 7, light, 0, 0);
        ell(c, 32, 26, 12, 11, body, 0, 3);
        if (cat) for (const k of [-1, 1]) poly(c, [[32 + k * 4, 18], [32 + k * 10, 10], [32 + k * 11, 23]], body, 2);
        else for (const k of [-1, 1]) ell(c, 32 + k * 11, 27, 4, 8, dark, k * 0.3, 2.5);
        if (front) {
            if (!cat) poly(c, [[24, 35], [40, 35], [32, 42]], '#d83a3a', 2);
            ell(c, 32, 31, 6, 4.5, light, 0, 0);
            ell(c, 32, 29.5, 2.4, 1.8, cat ? '#ff8a9a' : '#1c1420', 0, 0);
            for (const k of [-1, 1]) { ell(c, 32 + k * 5, 24, 2, 2.4, '#1c1420', 0, 0); ell(c, 32 + k * 5 + 0.6, 23.2, 0.8, 0.8, '#fff', 0, 0); }
        }
    }
}

const spriteCache = new Map();
function cachedSprite(key, w, h, paint) {
    let cv = spriteCache.get(key);
    if (!cv) {
        cv = mkCanvas(w, h);
        paint(cv.getContext('2d'));
        spriteCache.set(key, cv);
    }
    return cv;
}

function charSprite(name, dir, frame) {
    return cachedSprite(`ch:${name}:${dir}:${frame}`, 64, 80, c => drawCharacter(c, CHAR_SPECS[name], dir, frame));
}
// id 10 perro, 11 gato, 12 cotorra
function followerSprite(id, dir, frame) {
    return cachedSprite(`seg:${id}:${dir}:${frame}`, 64, 64, c => {
        if (id === 12) drawParrotSmall(c, dir, frame);
        else drawDogSmall(c, dir, frame, id === 11);
    });
}

// ------------------------------------------------------------ animales (pies en 0,0, miran a la derecha)
const CREATURE_ART = [
    // 0 Hornerito
    c => {
        poly(c, [[-36, -64], [-96, -112], [-84, -124], [-28, -84]], '#9a5a2a');
        limb(c, [[-6, -26], [-10, -2]], '#9a6a58', 5); limb(c, [[14, -26], [16, -2]], '#9a6a58', 5);
        line(c, [[-16, -2], [-2, -2]], '#9a6a58', 4); line(c, [[8, -2], [24, -2]], '#9a6a58', 4);
        ell(c, 0, -64, 52, 44, lin(c, 0, -108, 0, -20, ['#c47e3e', '#e2b27a']));
        ell(c, 16, -50, 32, 26, '#f6e0b8', 0, 0);
        ell(c, -12, -72, 34, 21, '#9e5c2a', -0.35, 3.5);
        for (let k = 0; k < 3; k++) line(c, [[-34 + k * 9, -66 + k * 2], [-10 + k * 9, -58 + k * 2]], '#7c4620', 2.5);
        ell(c, 44, -110, 31, 29, '#c47e3e');
        ell(c, 54, -94, 17, 10, '#f8ead0', 0, 0);
        line(c, [[36, -124], [70, -118]], '#f8ead0', 4);
        poly(c, [[70, -114], [104, -106], [70, -99]], '#6e5844', 3);
        eye(c, 56, -110, 6.5); blush(c, 50, -97, 7);
    },
    // 1 Carpinchin
    c => {
        for (const x of [-64, 18]) limb(c, [[x, -40], [x, -4]], '#6e4a30', 14);
        ell(c, -10, -62, 80, 47, lin(c, 0, -110, 0, -16, ['#b07e52', '#82573a']));
        for (const x of [-38, 44]) limb(c, [[x, -36], [x, -2]], '#8a5e3c', 15);
        for (let k = 0; k < 6; k++) line(c, [[-60 + k * 18, -92 + (k % 2) * 4], [-54 + k * 18, -80]], '#946640', 2.5);
        rrect(c, 52, -122, 66, 64, 26); c.fillStyle = '#ad7c50'; c.fill(); c.lineWidth = 4; c.strokeStyle = OL; c.stroke();
        ell(c, 48, -86, 30, 30, '#ad7c50', 0, 0);
        ell(c, 56, -122, 10, 8, '#6e4a30', 0, 3);
        ell(c, 112, -92, 7, 10, '#3a2a24', 0, 0);
        line(c, [[100, -68], [114, -70]], '#3a2a24', 3);
        eye(c, 80, -104, 6.5); blush(c, 92, -82, 8);
        // pajarito amigo en el lomo
        ell(c, -24, -112, 13, 10, '#f5d23a', 0, 3);
        ell(c, -12, -122, 8, 8, '#2a2a2a', 0, 3);
        line(c, [[-17, -125], [-6, -125]], '#ffffff', 2.5);
        poly(c, [[-5, -122], [4, -120], [-5, -118]], '#3a2a24', 1.5);
        ell(c, -10, -123, 1.5, 1.5, '#fff', 0, 0);
    },
    // 2 Nandusito
    c => {
        limb(c, [[-8, -82], [-20, -6]], '#caa46c', 8); limb(c, [[10, -82], [22, -4]], '#caa46c', 8);
        for (const [x, y] of [[-20, -4], [22, -2]]) line(c, [[x - 10, y], [x + 12, y]], '#caa46c', 4);
        ell(c, -4, -108, 62, 42, lin(c, 0, -150, 0, -66, ['#b0a490', '#857866']));
        for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(-56 + k * 17, -74, 9, 0, Math.PI); c.fillStyle = '#7d705e'; c.fill(); }
        ell(c, -22, -112, 42, 26, '#968977', -0.2, 3);
        limb(c, [[30, -124], [54, -160], [50, -190]], '#b5a894', 15, true);
        ell(c, 34, -130, 17, 10, '#4a4038', 0, 0);
        ell(c, 54, -194, 17, 14, '#bbae9a');
        poly(c, [[66, -198], [90, -192], [66, -186]], '#d8bb8c', 3);
        eye(c, 58, -197, 5); blush(c, 52, -186, 5);
    },
    // 3 Guanaquito
    c => {
        for (const x of [-56, 14]) { limb(c, [[x, -86], [x - 2, -6]], '#a86a38', 8); ell(c, x - 2, -4, 7, 4, '#3a2a24', 0, 0); }
        ell(c, -14, -100, 66, 35, lin(c, 0, -136, 0, -66, ['#dc9c60', '#b67840']));
        ell(c, -10, -78, 48, 13, '#f6eee0', 0, 0);
        ell(c, -78, -110, 10, 17, '#b67840', -0.5, 3);
        for (const x of [-40, 30]) { limb(c, [[x, -84], [x + 2, -4]], '#c08048', 8); ell(c, x + 2, -3, 7, 4, '#3a2a24', 0, 0); }
        poly(c, [[24, -118], [42, -178], [66, -178], [54, -100]], '#dc9c60');
        poly(c, [[48, -170], [62, -170], [54, -108], [44, -112]], '#f6eee0', 0);
        poly(c, [[46, -194], [40, -220], [56, -198]], '#c08048', 3);
        poly(c, [[60, -196], [60, -222], [70, -198]], '#c08048', 3);
        ell(c, 60, -186, 24, 17, '#d4955a');
        ell(c, 78, -182, 13, 11, '#7c7470', 0, 3);
        ell(c, 88, -186, 2.5, 2, '#2a2022', 0, 0);
        eye(c, 62, -190, 5.5);
        line(c, [[57, -197], [54, -201]], OL, 2); line(c, [[61, -198], [60, -202]], OL, 2);
        blush(c, 60, -177, 6);
    },
    // 4 Yaguarin
    c => {
        limb(c, [[-52, -62], [-92, -76], [-100, -120]], '#eeb048', 14, true);
        for (const [x, y] of [[-78, -74], [-96, -92], [-100, -110]]) ell(c, x, y, 5, 5, '#3a2416', 0, 0);
        for (const x of [-48, 4]) limb(c, [[x, -40], [x, -4]], '#c8862a', 16);
        ell(c, -10, -58, 66, 40, lin(c, 0, -98, 0, -18, ['#f2b84c', '#cf892a']));
        ell(c, 0, -40, 46, 16, '#fbe8c0', 0, 0);
        const ros = [[-50, -70], [-26, -82], [-4, -70], [-34, -52], [-60, -48], [16, -82], [-14, -94]];
        for (const [x, y] of ros) { ell(c, x, y, 8, 6, '#3a2416', 0, 0); ell(c, x, y, 4.5, 3.2, '#d48c34', 0, 0); }
        for (const x of [-26, 28]) { limb(c, [[x, -38], [x, -4]], '#eeb048', 16); ell(c, x + 3, -4, 11, 6, '#fbe8c0', 0, 3); }
        ell(c, 32, -128, 14, 14, '#eeb048'); ell(c, 32, -128, 7, 7, '#3a2416', 0, 0);
        ell(c, 82, -128, 14, 14, '#eeb048'); ell(c, 82, -128, 7, 7, '#3a2416', 0, 0);
        ell(c, 58, -94, 44, 38, '#f2b84c');
        for (const [x, y] of [[36, -112], [48, -120], [74, -116], [86, -104], [32, -96]]) ell(c, x, y, 3.5, 3, '#3a2416', 0, 0);
        ell(c, 64, -74, 22, 15, '#fbe8c0', 0, 0);
        poly(c, [[58, -84], [70, -84], [64, -77]], '#7a3a3a', 2);
        line(c, [[64, -77], [64, -70]], OL, 2);
        eye(c, 46, -98, 7.5); eye(c, 80, -98, 7.5);
        blush(c, 36, -80, 8); blush(c, 90, -80, 8);
        for (const k of [-1, 1]) { line(c, [[64 + k * 14, -74], [64 + k * 34, -78]], '#fff8e8', 1.5); line(c, [[64 + k * 14, -70], [64 + k * 34, -66]], '#fff8e8', 1.5); }
    },
    // 5 Zorrito
    c => {
        c.beginPath(); c.moveTo(-50, -66); c.quadraticCurveTo(-110, -70, -112, -24); c.quadraticCurveTo(-84, -42, -44, -46); c.closePath();
        c.fillStyle = '#8e8d95'; c.fill(); c.lineWidth = 4; c.strokeStyle = OL; c.stroke();
        c.beginPath(); c.moveTo(-104, -48); c.quadraticCurveTo(-112, -34, -112, -24); c.quadraticCurveTo(-104, -30, -96, -36); c.closePath();
        c.fillStyle = '#2a2830'; c.fill();
        for (const x of [-40, 10]) limb(c, [[x, -46], [x, -4]], '#9a5a32', 8);
        ell(c, -8, -64, 58, 31, lin(c, 0, -94, 0, -34, ['#aaa9b2', '#7c7b86']));
        ell(c, 0, -46, 40, 12, '#ece6dc', 0, 0);
        for (const x of [-26, 26]) { limb(c, [[x, -44], [x, -4]], '#b06a3a', 8); ell(c, x + 3, -3, 7, 4, '#2a2022', 0, 0); }
        poly(c, [[36, -116], [40, -150], [56, -120]], '#aaa9b2', 3.5); poly(c, [[40, -120], [42, -140], [51, -122]], '#c47a4a', 0);
        poly(c, [[62, -118], [74, -150], [80, -114]], '#aaa9b2', 3.5); poly(c, [[66, -118], [74, -140], [76, -116]], '#c47a4a', 0);
        ell(c, 54, -96, 32, 26, '#aaa9b2');
        poly(c, [[66, -100], [104, -86], [66, -78]], '#aaa9b2', 3.5);
        ell(c, 66, -80, 18, 8, '#f4f0ea', 0, 0);
        ell(c, 102, -88, 5, 4.5, '#1c1420', 0, 0);
        eye(c, 60, -102, 6.5); eye(c, 82, -100, 5); blush(c, 70, -86, 6);
    },
    // 6 Pingui
    c => {
        ell(c, -14, -6, 15, 7, '#f0a0a8'); ell(c, 18, -6, 15, 7, '#f0a0a8');
        ell(c, 0, -84, 48, 80, lin(c, -40, -160, 40, 0, ['#3a3a4a', '#20202a']));
        ell(c, 12, -70, 34, 62, '#fafafa', 0, 0);
        c.beginPath(); c.arc(14, -66, 30, Math.PI * 1.15, Math.PI * 1.85); c.lineWidth = 7; c.strokeStyle = '#26262e'; c.stroke();
        c.beginPath(); c.ellipse(14, -46, 32, 40, 0, Math.PI * 1.1, Math.PI * 1.9); c.lineWidth = 6; c.stroke();
        ell(c, -38, -86, 13, 40, '#2a2a36', 0.35);
        c.beginPath(); c.arc(16, -128, 22, Math.PI * 0.9, Math.PI * 1.95); c.lineWidth = 6; c.strokeStyle = '#fafafa'; c.stroke();
        ell(c, 30, -136, 10, 8, '#f2a6b0', 0, 0);
        poly(c, [[40, -138], [66, -130], [40, -124]], '#3a3a40', 3);
        eye(c, 31, -137, 5.5); blush(c, 34, -120, 6);
    },
    // 7 Condorcito
    c => {
        poly(c, [[-20, -130], [-104, -96], [-110, -40], [-70, -56], [-30, -60]], '#262630');
        for (let k = 0; k < 4; k++) line(c, [[-86 + k * 14, -88 + k * 2], [-96 + k * 14, -48 + k * 2]], '#f0f0f0', 4);
        for (const x of [-16, 14]) { limb(c, [[x, -36], [x, -6]], '#8c8a90', 9); line(c, [[x - 10, -3], [x + 10, -3]], '#8c8a90', 5); }
        ell(c, -4, -80, 50, 58, lin(c, 0, -140, 0, -20, ['#363642', '#1c1c24']));
        ell(c, -10, -82, 38, 48, '#2e2e3a', -0.2, 3);
        c.beginPath(); c.ellipse(-10, -82, 38, 48, -0.2, Math.PI * 1.05, Math.PI * 1.6); c.lineWidth = 7; c.strokeStyle = '#e8e8e8'; c.stroke();
        for (let k = 0; k < 3; k++) line(c, [[-30 + k * 10, -60 + k * 4], [-22 + k * 10, -40 + k * 4]], '#4a4a58', 2.5);
        for (let k = 0; k < 6; k++) ell(c, 6 + k * 8, -128 + Math.sin(k) * 3, 9, 9, '#f6f6f6', 0, 0);
        c.beginPath(); c.ellipse(26, -128, 26, 12, 0, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
        ell(c, 48, -152, 21, 19, '#b88280');
        ell(c, 44, -172, 12, 7, '#7a4a4a', 0, 3);
        c.beginPath(); c.moveTo(62, -160); c.quadraticCurveTo(90, -158, 84, -140); c.lineTo(76, -146); c.lineTo(62, -144); c.closePath();
        c.fillStyle = '#ece0c4'; c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
        eye(c, 52, -156, 5.5); blush(c, 46, -142, 6);
    },
    // 8 Vizcachon
    c => {
        limb(c, [[-34, -26], [-82, -20], [-104, -50]], '#8e8d96', 9, true);
        ell(c, -104, -52, 7, 7, '#2a2830', 0, 2);
        ell(c, -4, -66, 54, 60, lin(c, 0, -126, 0, -6, ['#bab9c0', '#8a8992']));
        ell(c, 12, -54, 32, 42, '#dcdae0', 0, 0);
        ell(c, 18, -6, 22, 8, '#8a8992'); ell(c, -22, -6, 18, 7, '#7c7b84');
        ell(c, 34, -72, 10, 16, '#a8a7ae', 0.3, 3);
        ell(c, 6, -160, 11, 14, '#a8a7ae', -0.3); ell(c, 6, -160, 5, 8, '#d8a0a8', -0.3, 0);
        ell(c, 32, -128, 42, 34, '#bab9c0');
        ell(c, 48, -140, 28, 6, '#fafafa', 0, 0);
        ell(c, 48, -127, 30, 8, '#24222a', 0, 0);
        ell(c, 52, -114, 22, 6, '#fafafa', 0, 0);
        ell(c, 72, -124, 6, 5, '#e08896', 0, 2);
        for (const dy of [-6, 0, 6]) line(c, [[64, -118], [98, -122 + dy * 2]], '#2a2830', 1.5);
        eye(c, 52, -134, 5.5); blush(c, 40, -110, 7);
    },
    // 9 Teru
    c => {
        limb(c, [[-2, -64], [-8, -2]], '#e48c9c', 5); limb(c, [[14, -64], [20, -2]], '#e48c9c', 5);
        line(c, [[-18, -2], [4, -2]], '#e48c9c', 3); line(c, [[10, -2], [32, -2]], '#e48c9c', 3);
        ell(c, -52, -80, 16, 9, '#1e1e24', -0.2);
        ell(c, -6, -86, 50, 30, lin(c, 0, -116, 0, -56, ['#b0b0a8', '#8c8c84']));
        ell(c, 6, -72, 32, 15, '#fafafa', 0, 0);
        ell(c, -16, -92, 40, 20, '#8a8e72', -0.25, 3);
        ell(c, -2, -100, 14, 8, '#8d6a8e', -0.25, 0);
        ell(c, 30, -96, 17, 22, '#1e1e24', 0, 0);
        line(c, [[30, -138], [6, -158]], '#1e1e24', 3); line(c, [[28, -136], [4, -150]], '#1e1e24', 2);
        ell(c, 44, -124, 23, 21, '#b0b0a8');
        ell(c, 54, -112, 10, 14, '#1e1e24', 0, 0);
        line(c, [[30, -134], [58, -136]], '#fafafa', 3);
        poly(c, [[64, -128], [88, -124], [64, -119]], '#e08a90', 3);
        line(c, [[80, -125], [88, -124]], '#1e1e24', 3);
        ell(c, 50, -126, 6.5, 6.5, '#d8303a', 0, 0); ell(c, 50, -126, 3, 3, '#1c1420', 0, 0); ell(c, 52, -128, 1.4, 1.4, '#fff', 0, 0);
    },
    // 10 Mate (tu perrito)
    c => {
        limb(c, [[-52, -62], [-74, -84], [-80, -112]], '#dcaa66', 11, true);
        for (const x of [-44, 4]) limb(c, [[x, -40], [x, -4]], '#b47e44', 14);
        ell(c, -10, -58, 58, 34, lin(c, 0, -92, 0, -24, ['#e4b474', '#c08a48']));
        for (const x of [-24, 26]) { limb(c, [[x, -40], [x, -4]], '#dcaa66', 14); ell(c, x + 3, -4, 10, 6, '#f8f0e0', 0, 3); }
        ell(c, 30, -52, 22, 24, '#f8f0e0', 0, 0);
        ell(c, 52, -100, 38, 34, '#e0b070');
        ell(c, 28, -104, 14, 26, '#9a6634', 0.45);
        ell(c, 82, -108, 11, 20, '#9a6634', -0.5);
        ell(c, 72, -84, 22, 15, '#f8f0e0', 0, 0);
        ell(c, 90, -90, 8, 6.5, '#2a1d1a', 0, 0);
        c.beginPath(); c.arc(78, -76, 5, 0, Math.PI); c.fillStyle = '#ff8a9a'; c.fill(); c.lineWidth = 2; c.strokeStyle = OL; c.stroke();
        poly(c, [[20, -76], [66, -78], [44, -52]], '#d83a3a', 3.5);
        for (const [x, y] of [[34, -72], [48, -70], [42, -62]]) ell(c, x, y, 2.4, 2.4, '#fff', 0, 0);
        eye(c, 52, -106, 7); eye(c, 74, -104, 6); blush(c, 46, -86, 7);
    },
    // 11 Gato
    c => {
        limb(c, [[-50, -56], [-96, -66], [-88, -126]], '#ee9e50', 11, true);
        for (const [x, y] of [[-74, -64], [-92, -84], [-92, -104]]) ell(c, x, y, 5, 3, '#b8652a', 0.6, 0);
        for (const x of [-40, 6]) limb(c, [[x, -40], [x, -4]], '#c8783a', 13);
        ell(c, -8, -54, 54, 31, lin(c, 0, -86, 0, -22, ['#f4ac5e', '#d47e34']));
        for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(-40 + k * 18, -60, 16, Math.PI * 1.2, Math.PI * 1.65); c.lineWidth = 4; c.strokeStyle = '#b8652a'; c.stroke(); }
        for (const x of [-20, 26]) { limb(c, [[x, -38], [x, -4]], '#ee9e50', 13); ell(c, x + 3, -4, 9, 5, '#fff4e4', 0, 3); }
        ell(c, 30, -50, 17, 20, '#fff4e4', 0, 0);
        poly(c, [[20, -110], [22, -146], [46, -120]], '#ee9e50', 4); poly(c, [[25, -116], [26, -136], [39, -120]], '#ffb0b8', 0);
        poly(c, [[56, -122], [74, -148], [80, -110]], '#ee9e50', 4); poly(c, [[62, -120], [73, -140], [76, -114]], '#ffb0b8', 0);
        ell(c, 50, -92, 36, 31, '#f4ac5e');
        for (const dx of [-8, 0, 8]) line(c, [[48 + dx, -122], [48 + dx * 0.7, -110]], '#b8652a', 3.5);
        ell(c, 62, -78, 18, 12, '#fff4e4', 0, 0);
        poly(c, [[57, -88], [67, -88], [62, -82]], '#ff8a9a', 2);
        c.beginPath(); c.moveTo(62, -82); c.quadraticCurveTo(58, -74, 54, -76); c.moveTo(62, -82); c.quadraticCurveTo(66, -74, 70, -76);
        c.lineWidth = 2; c.strokeStyle = OL; c.stroke();
        for (const [x, y] of [[38, -96], [72, -95]]) {
            ell(c, x, y, 7.5, 8.5, '#9ad85a', 0, 2.5);
            ell(c, x + 1, y, 2.6, 6.5, '#1c1420', 0, 0);
            ell(c, x + 3, y - 3, 1.8, 1.8, '#ffffff', 0, 0);
        }
        blush(c, 34, -80, 6); blush(c, 82, -80, 6);
        for (const k of [-1, 1]) { line(c, [[62 + k * 12, -80], [62 + k * 36, -84]], '#fff8ee', 1.5); line(c, [[62 + k * 12, -76], [62 + k * 36, -72]], '#fff8ee', 1.5); }
    },
    // 12 Cotorra
    c => {
        poly(c, [[-12, -56], [-62, 2], [-46, 6], [6, -46]], '#3f8a34', 4);
        line(c, [[-14, -50], [-52, 0]], '#5aa8e0', 4);
        limb(c, [[-2, -30], [-4, -4]], '#9a9aa0', 5); limb(c, [[14, -30], [16, -4]], '#9a9aa0', 5);
        line(c, [[-14, -2], [6, -2]], '#9a9aa0', 4); line(c, [[6, -2], [26, -2]], '#9a9aa0', 4);
        ell(c, 2, -72, 40, 50, lin(c, 0, -120, 0, -22, ['#76cc52', '#3f8a34']));
        ell(c, 20, -78, 24, 32, '#cdd2cc', 0, 0);
        for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(20, -100 + k * 13, 12, 0.2, Math.PI - 0.2); c.lineWidth = 2; c.strokeStyle = '#a8aea6'; c.stroke(); }
        ell(c, -12, -72, 25, 40, '#58a840', -0.2, 3.5);
        ell(c, -22, -42, 13, 17, '#3a6ad0', -0.2, 3);
        for (let k = 0; k < 3; k++) line(c, [[-26 + k * 6, -94 + k * 4], [-20 + k * 6, -60 + k * 4]], '#3f8a34', 2.5);
        ell(c, 22, -124, 28, 26, '#76cc52');
        ell(c, 34, -116, 17, 16, '#d6dad4', 0, 0);
        c.beginPath(); c.moveTo(44, -128); c.quadraticCurveTo(66, -128, 62, -106); c.lineTo(54, -110); c.lineTo(44, -110); c.closePath();
        c.fillStyle = '#f4a640'; c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
        eye(c, 30, -130, 6); blush(c, 26, -114, 6);
    },
];

const creatureCache = [];
function creatureImages(id) {
    if (!creatureCache[id]) {
        const S = 280, ax = 140, ay = 262;
        const img = mkCanvas(S, S), c = img.getContext('2d');
        c.translate(ax, ay);
        CREATURE_ART[id](c);
        const white = mkCanvas(S, S), w = white.getContext('2d');
        w.drawImage(img, 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = '#ffffff'; w.fillRect(0, 0, S, S);
        const black = mkCanvas(S, S), b = black.getContext('2d');
        b.drawImage(img, 0, 0); b.globalCompositeOperation = 'source-in'; b.fillStyle = '#20263a'; b.fillRect(0, 0, S, S);
        creatureCache[id] = { img, white, black, ax, ay };
    }
    return creatureCache[id];
}

// Dibuja un animal con los pies en (x,y). o = {flip, sx, sy, flash, rot, alpha, silhouette}
function drawCreature(ctx, id, x, y, o = {}) {
    const ci = creatureImages(id);
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale((o.flip ? -1 : 1) * (o.sx ?? 1), o.sy ?? 1);
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.drawImage(o.silhouette ? ci.black : ci.img, -ci.ax, -ci.ay);
    if (o.flash > 0) { ctx.globalAlpha = Math.min(1, o.flash); ctx.drawImage(ci.white, -ci.ax, -ci.ay); }
    ctx.restore();
}

// ------------------------------------------------------------ fondos de combate (960x640)
const BATTLE_THEMES = {
    0: { sky: ['#78bef0', '#a0d6fa', '#d0eaff'], ground: ['#58a850', '#6fc05c'], plat: ['#9edc78', '#6fb456', '#3c6e38'] },
    1: { sky: ['#68aaf4', '#96ccfc', '#d2e8ff'], ground: ['#8cc864', '#a6dc78'], plat: ['#c4ec8c', '#8cc464', '#50823e'] },
    2: { sky: ['#96bee6', '#c4d6ec', '#ece8e0'], ground: ['#d6bc80', '#e8d096'], plat: ['#f4e0aa', '#c8aa70', '#8c704c'] },
    3: { sky: ['#64b4f0', '#96d4fc', '#d8f0ff'], ground: ['#ecd69c', '#f8e6b0'], plat: ['#fcf0c4', '#dcc48c', '#a88c5c'] },
    4: { sky: ['#6082c8', '#8caae0', '#c8d8f0'], ground: ['#8c9484', '#a4aa96'], plat: ['#bec4aa', '#8c927c', '#606454'] },
};

function makeBattleBg(zone, platforms = true) {
    const cv = mkCanvas(960, 640), c = cv.getContext('2d');
    const th = BATTLE_THEMES[zone];
    const r = rngFrom(zone * 31 + 5);
    const horizon = 250;
    c.fillStyle = lin(c, 0, 0, 0, horizon, th.sky); c.fillRect(0, 0, 960, horizon + 10);
    // sol y nubes
    c.globalAlpha = 0.9; ell(c, 820, 70, 36, 36, '#fff6cc', 0, 0); c.globalAlpha = 0.3; ell(c, 820, 70, 60, 60, '#fff6cc', 0, 0); c.globalAlpha = 1;
    for (let i = 0; i < 5; i++) {
        const x = r() * 900, y = 30 + r() * 120;
        c.globalAlpha = 0.85;
        for (let k = 0; k < 4; k++) ell(c, x + k * 22, y - (k % 2) * 10, 26, 16, '#ffffff', 0, 0);
        c.globalAlpha = 1;
    }
    // paisaje lejano segun la zona
    if (zone === 0) {               // Norte: monte y lapachos
        c.fillStyle = '#3e8a4e';
        c.beginPath(); c.moveTo(0, horizon);
        for (let x = 0; x <= 960; x += 40) c.lineTo(x, horizon - 40 - Math.sin(x / 70) * 20 - r() * 16);
        c.lineTo(960, horizon + 20); c.lineTo(0, horizon + 20); c.fill();
        for (let i = 0; i < 14; i++) {
            const x = r() * 960, y = horizon - 30 + r() * 30;
            ell(c, x, y, 22, 18, r() < 0.3 ? '#e070b0' : '#2f7a3a', 0, 0);
        }
    } else if (zone === 1) {        // Pampa: llanura, ombu, molino y alambrado
        c.fillStyle = '#88b070'; c.fillRect(0, horizon - 14, 960, 30);
        ell(c, 140, horizon - 52, 60, 40, '#3c7a40', 0, 0); ell(c, 110, horizon - 60, 36, 26, '#4c9048', 0, 0);
        c.fillStyle = '#5a3a24'; c.fillRect(132, horizon - 24, 16, 30);
        c.strokeStyle = '#5a5a66'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(600, horizon + 10); c.lineTo(620, horizon - 110); c.lineTo(640, horizon + 10); c.stroke();
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; line(c, [[620, horizon - 114], [620 + Math.cos(a) * 26, horizon - 114 + Math.sin(a) * 26]], '#7a7a88', 3); }
        for (let x = 0; x < 960; x += 48) line(c, [[x, horizon + 4], [x, horizon + 24]], '#7a5a3a', 3);
        line(c, [[0, horizon + 10], [960, horizon + 10]], '#6a6a6a', 1.5); line(c, [[0, horizon + 18], [960, horizon + 18]], '#6a6a6a', 1.5);
    } else if (zone === 2) {        // Patagonia: mesetas
        c.fillStyle = '#c49a6a';
        c.beginPath(); c.moveTo(0, horizon + 10);
        c.lineTo(0, horizon - 70); c.lineTo(200, horizon - 70); c.lineTo(250, horizon - 20); c.lineTo(520, horizon - 30);
        c.lineTo(560, horizon - 90); c.lineTo(820, horizon - 90); c.lineTo(870, horizon - 30); c.lineTo(960, horizon - 30); c.lineTo(960, horizon + 10); c.fill();
        c.fillStyle = '#a87c54'; for (let y = horizon - 60; y < horizon; y += 14) c.fillRect(0, y, 960, 3);
    } else if (zone === 3) {        // Costa: mar y faro
        c.fillStyle = lin(c, 0, horizon - 60, 0, horizon + 20, ['#3c8ae0', '#66b0f4']); c.fillRect(0, horizon - 60, 960, 80);
        c.globalAlpha = 0.6; for (let i = 0; i < 20; i++) { const x = r() * 960, y = horizon - 50 + r() * 60; line(c, [[x, y], [x + 26, y]], '#ffffff', 2); } c.globalAlpha = 1;
        poly(c, [[150, horizon - 10], [160, horizon - 120], [182, horizon - 120], [192, horizon - 10]], '#ffffff', 3);
        c.fillStyle = '#d83a3a'; c.fillRect(156, horizon - 90, 32, 16); c.fillRect(153, horizon - 50, 38, 16);
        poly(c, [[154, horizon - 120], [171, horizon - 144], [188, horizon - 120]], '#d83a3a', 3);
    } else {                         // Andes: picos nevados
        const peaks = [[80, 150], [260, 90], [430, 160], [620, 60], [820, 120], [960, 170]];
        for (const [x, h] of peaks) {
            poly(c, [[x - 170, horizon + 10], [x, horizon - 210 + h], [x + 170, horizon + 10]], '#7a7c9a', 0);
            poly(c, [[x, horizon - 210 + h], [x + 170, horizon + 10], [x + 30, horizon + 10]], '#64668a', 0);
            poly(c, [[x - 46, horizon - 150 + h], [x, horizon - 210 + h], [x + 46, horizon - 150 + h], [x + 18, horizon - 160 + h], [x, horizon - 146 + h], [x - 18, horizon - 160 + h]], '#f4f6ff', 0);
        }
    }
    // suelo
    c.fillStyle = lin(c, 0, horizon, 0, 640, th.ground); c.fillRect(0, horizon + 8, 960, 640);
    for (let i = 0; i < 260; i++) {
        const x = r() * 960, y = horizon + 14 + r() * 380;
        c.globalAlpha = 0.35;
        line(c, [[x, y], [x + 2, y - 4 - (y - horizon) / 50]], r() < 0.5 ? '#2a5a2a' : '#ffffff', 2);
    }
    c.globalAlpha = 1;
    // plataformas
    const plat = (x, y, rx, ry) => {
        ell(c, x, y + 8, rx, ry, th.plat[2], 0, 0);
        ell(c, x, y, rx, ry, th.plat[1], 0, 0);
        ell(c, x, y - 4, rx * 0.92, ry * 0.8, th.plat[0], 0, 0);
    };
    if (platforms) {
        plat(704, 300, 160, 38);
        plat(256, 452, 180, 42);
    }
    return cv;
}

// ------------------------------------------------------------ interiores (15x10 casilleros = pantalla entera)
function makeInterior(vet, grid) {
    const cv = mkCanvas(960, 640), c = cv.getContext('2d');
    c.fillStyle = '#1e1a22'; c.fillRect(0, 0, 960, 640);
    const x0 = vet ? 3 : 4, x1 = vet ? 11 : 10, y0 = 3, y1 = 7;
    const px = x => x * T, py = y => y * T;
    // pared del fondo (filas 1 y 2)
    c.fillStyle = vet ? lin(c, 0, py(1), 0, py(3), ['#e6f2fa', '#c8dcea']) : lin(c, 0, py(1), 0, py(3), ['#f2dcb4', '#d8bc8c']);
    c.fillRect(px(x0), py(1), px(x1 + 1) - px(x0), py(2));
    c.fillStyle = vet ? '#8cb4d2' : '#9a6a40'; c.fillRect(px(x0), py(3) - 14, px(x1 + 1) - px(x0), 14);
    // piso
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (vet) {
            c.fillStyle = (x + y) % 2 ? '#e8eef4' : '#d2dce8'; c.fillRect(px(x), py(y), T, T);
        } else {
            c.fillStyle = '#c89664'; c.fillRect(px(x), py(y), T, T);
            for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#b48454' : '#d4a472'; c.fillRect(px(x), py(y) + k * 16, T, 15); }
            line(c, [[px(x) + ((y % 2) ? 20 : 44), py(y)], [px(x) + ((y % 2) ? 20 : 44), py(y) + T]], '#9a6a40', 2);
        }
    }
    // paredes laterales y de abajo
    c.fillStyle = vet ? '#5a7a9a' : '#6a4a30';
    c.fillRect(px(x0) - 16, py(1), 16, py(y1 + 1) - py(1) + 16);
    c.fillRect(px(x1 + 1), py(1), 16, py(y1 + 1) - py(1) + 16);
    c.fillRect(px(x0) - 16, py(y1 + 1), px(x1 + 1) - px(x0) + 32, 16);
    c.fillStyle = vet ? '#2fb36a' : '#b84a3a'; c.fillRect(px(7) + 6, py(8) - 6, T - 12, T - 14);     // felpudo de salida
    c.fillStyle = '#1e1a22'; c.fillRect(px(7) + 4, py(8) + 10, T - 8, T);
    c.fillStyle = vet ? '#2fb36a' : '#b84a3a'; c.fillRect(px(7) + 6, py(8) - 6, T - 12, 16);
    c.font = 'bold 14px "Trebuchet MS", sans-serif'; c.fillStyle = '#fff'; c.textAlign = 'center';
    c.fillText('SALIDA', px(7) + 32, py(8) + 6);

    if (!vet) {
        // ventana y cuadro
        c.fillStyle = '#6a4a30'; c.fillRect(px(6) + 4, py(1) + 14, 56, 46);
        c.fillStyle = '#9ad4f0'; c.fillRect(px(6) + 8, py(1) + 18, 48, 38);
        line(c, [[px(6) + 32, py(1) + 18], [px(6) + 32, py(1) + 56]], '#6a4a30', 3);
        c.fillStyle = '#7a5434'; c.fillRect(px(8) + 12, py(1) + 20, 40, 32);
        c.fillStyle = '#8cc864'; c.fillRect(px(8) + 16, py(1) + 24, 32, 24);
        ell(c, px(8) + 32, py(1) + 34, 6, 6, '#fff3a0', 0, 0);
        // alacena (4,3)
        c.fillStyle = OL; c.fillRect(px(4) + 2, py(2) + 10, 60, 112);
        c.fillStyle = '#8a5a34'; c.fillRect(px(4) + 6, py(2) + 14, 52, 104);
        for (let k = 0; k < 3; k++) { c.fillStyle = '#6a4224'; c.fillRect(px(4) + 6, py(2) + 40 + k * 26, 52, 4); }
        for (let k = 0; k < 4; k++) ell(c, px(4) + 14 + k * 12, py(2) + 32, 5, 6, ['#f0e0c0', '#c8e0f0', '#f0c0c0', '#e0e8c0'][k], 0, 1.5);
        // cama (10,3)
        c.fillStyle = OL; c.fillRect(px(10) + 4, py(2) + 30, 56, 96);
        c.fillStyle = '#a06a3c'; c.fillRect(px(10) + 8, py(2) + 34, 48, 88);
        c.fillStyle = '#ffffff'; c.fillRect(px(10) + 12, py(2) + 40, 40, 18);
        c.fillStyle = '#d65a6a'; c.fillRect(px(10) + 10, py(2) + 60, 44, 60);
        for (let k = 0; k < 4; k++) line(c, [[px(10) + 10, py(2) + 70 + k * 14], [px(10) + 54, py(2) + 70 + k * 14]], '#f8e0a0', 2.5);
        // alfombra
        c.fillStyle = '#c0483c'; rrect(c, px(5) + 10, py(4) + 10, 2 * T - 20, 2 * T - 20, 10); c.fill();
        c.strokeStyle = '#f0d070'; c.lineWidth = 4; rrect(c, px(5) + 18, py(4) + 18, 2 * T - 36, 2 * T - 36, 8); c.stroke();
        // mesa con mate y termo (8,5)
        c.globalAlpha = 0.25; ell(c, px(8) + 32, py(5) + 56, 30, 8, '#000', 0, 0); c.globalAlpha = 1;
        c.fillStyle = OL; c.fillRect(px(8) + 4, py(5) + 10, 56, 34);
        c.fillStyle = '#9a6438'; c.fillRect(px(8) + 6, py(5) + 12, 52, 28);
        c.fillStyle = '#7a4a26'; c.fillRect(px(8) + 10, py(5) + 40, 6, 16); c.fillRect(px(8) + 48, py(5) + 40, 6, 16);
        ell(c, px(8) + 22, py(5) + 12, 8, 9, '#6a8a3a', 0, 2.5); line(c, [[px(8) + 24, py(5) + 4], [px(8) + 30, py(5) - 8]], '#c0c0c8', 2.5);
        c.fillStyle = OL; c.fillRect(px(8) + 38, py(5) - 18, 14, 32); c.fillStyle = '#d0d4dc'; c.fillRect(px(8) + 40, py(5) - 16, 10, 28);
        // planta (10,7)
        poly(c, [[px(10) + 18, py(7) + 40], [px(10) + 46, py(7) + 40], [px(10) + 42, py(7) + 60], [px(10) + 22, py(7) + 60]], '#c86a3c', 3);
        for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.4; ell(c, px(10) + 32 + Math.cos(a) * 18, py(7) + 26 + Math.sin(a) * 18, 8, 14, '#3f9a44', a + Math.PI / 2, 2.5); }
    } else {
        // cartel con cruz en el fondo
        ell(c, px(7) + 32, py(1) + 34, 26, 26, '#ffffff', 0, 4);
        c.fillStyle = '#2fb36a'; c.fillRect(px(7) + 26, py(1) + 14, 12, 40); c.fillRect(px(7) + 12, py(1) + 28, 40, 12);
        // estantes con frascos
        for (const sx of [3, 11]) {
            c.fillStyle = OL; c.fillRect(px(sx) + 2, py(2) + 10, 60, 112);
            c.fillStyle = '#e8eef4'; c.fillRect(px(sx) + 6, py(2) + 14, 52, 104);
            for (let k = 0; k < 3; k++) {
                c.fillStyle = '#8cb4d2'; c.fillRect(px(sx) + 6, py(2) + 42 + k * 28, 52, 4);
                for (let j = 0; j < 3; j++) ell(c, px(sx) + 16 + j * 16, py(2) + 34 + k * 28, 5, 7, ['#7ac8f0', '#f08a8a', '#a0e08a'][(j + k) % 3], 0, 1.5);
            }
        }
        // camilla (10,5)
        c.fillStyle = OL; c.fillRect(px(10) + 2, py(5) + 6, 60, 40);
        c.fillStyle = '#b8c8dc'; c.fillRect(px(10) + 6, py(5) + 10, 52, 30);
        c.fillStyle = '#ffffff'; c.fillRect(px(10) + 8, py(5) + 12, 20, 12);
        c.fillStyle = '#8a9ab0'; c.fillRect(px(10) + 10, py(5) + 40, 6, 18); c.fillRect(px(10) + 48, py(5) + 40, 6, 18);
        // banco de espera (3,6)-(3,7) y plantas
        c.fillStyle = OL; c.fillRect(px(3) + 10, py(6) + 4, 44, 2 * T - 12);
        c.fillStyle = '#4682d2'; c.fillRect(px(3) + 14, py(6) + 8, 36, 2 * T - 20);
        for (let k = 0; k < 3; k++) line(c, [[px(3) + 14, py(6) + 40 + k * 30], [px(3) + 50, py(6) + 40 + k * 30]], '#2a5fae', 3);
        poly(c, [[px(11) + 18, py(6) + 40], [px(11) + 46, py(6) + 40], [px(11) + 42, py(6) + 60], [px(11) + 22, py(6) + 60]], '#ffffff', 3);
        for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.4; ell(c, px(11) + 32 + Math.cos(a) * 18, py(6) + 26 + Math.sin(a) * 18, 8, 14, '#3f9a44', a + Math.PI / 2, 2.5); }
        // alfombra azul frente al mostrador
        c.fillStyle = '#4682d2'; rrect(c, px(5) + 8, py(5) + 8, 5 * T - 16, T - 16, 10); c.fill();
    }
    return cv;
}

// Mostrador de la veterinaria (se dibuja delante de la doctora)
function makeCounter() {
    const cv = mkCanvas(5 * T, T + 24), c = cv.getContext('2d');
    c.fillStyle = OL; c.fillRect(0, 10, 5 * T, T + 10);
    c.fillStyle = '#f4f8fc'; c.fillRect(4, 14, 5 * T - 8, 22);
    c.fillStyle = lin(c, 0, 36, 0, T + 20, ['#4682d2', '#2a5fae']); c.fillRect(4, 36, 5 * T - 8, T - 20);
    c.fillStyle = '#ffffff'; c.fillRect(5 * T / 2 - 6, 42, 12, 32); c.fillRect(5 * T / 2 - 16, 52, 32, 12);
    ell(c, 40, 16, 10, 7, '#f0e080', 0, 2); ell(c, 270, 14, 8, 8, '#e06a6a', 0, 2);
    return cv;
}
