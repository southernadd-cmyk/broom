// The pictures. The sprites are rendered from CC0 models in the Pixor library by tools/build_sprites.cjs.
// The master (assets/wizard.png) and the apprentice (assets/george.png) are by other artists: see CREDITS.md.
// The walls, floors, light, water and the brooms' faces are drawn here. Nothing here changes the puzzle: drawLane is
// given the state before a step, the state after it, and how far the movement has got (0 to 1).
(function () {
  'use strict';
  const TILE = 80, H = 160, FLOOR = 94, BACK = 124, FRONT = 153, OUT = '#1a1016';
  const AT = window.BroomSprites, sheet = new Image(), WIZARD = new Image(), GEORGE = new Image();
  const ready = Promise.all([[sheet, 'sprites'], [WIZARD, 'wizard'], [GEORGE, 'george']].map(([im, name]) => new Promise(done => { im.onload = im.onerror = () => done(); im.src = 'assets/' + name + '.png'; })));
  const LOOK = {
    bench: { brick: ['#5d4650', '#664d55', '#553f4b', '#6b5259'], mortar: '#3a2a35', panel: '#4b2f28', panelHi: '#6b4636', floor: ['#4a4152', '#514759', '#443b4c'], tile: ['#8d8398', '#968ba1', '#857b91'], furniture: ['bookshelf', 'clock', 'globe', 'telescope', 'crate'], wall: ['window', 'torch', 'candelabra'] },
    pantry: { brick: ['#40544f', '#475d56', '#3a4c49', '#4d645b'], mortar: '#263533', panel: '#443024', panelHi: '#664832', floor: ['#3c4446', '#434c4e', '#363d40'], tile: ['#8a9189', '#949b92', '#818880'], furniture: ['stove', 'barrel', 'cauldron', 'crate'], wall: ['pots', 'herbs', 'spices', 'torch'] },
    laundry: { brick: ['#465672', '#4d5e7c', '#3f4e69', '#556787'], mortar: '#2a3349', panel: '#3d3340', panelHi: '#5b4c5c', floor: ['#3e4557', '#454d60', '#383f50'], tile: ['#8b93a8', '#959db1', '#828a9f'], furniture: ['rain', 'basin', 'barrel', 'crate'], wall: ['washing', 'window', 'torch'] },
  };
  const LETTER = { bristle: 'B', twig: 'T' };
  const FONT = {
    0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00110 01000 10000 11111',
    3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010', '/': '00001 00001 00010 00100 01000 10000 10000',
    B: '11110 10001 10001 11110 10001 10001 11110', T: '11111 00100 00100 00100 00100 00100 00100', '?': '01110 10001 00001 00110 00100 00000 00100',
  };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
  const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, seed | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const blank = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  function pen(g) {
    g.imageSmoothingEnabled = false;
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const disc = (cx, cy, rx, ry, c) => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y / (ry + .5)) ** 2)); r(cx - w, cy + y, w * 2 + 1, 1, c); } };
    const text = (s, x, y, c, k = 1) => [...String(s)].forEach((ch, i) => FONT[ch].split(' ').forEach((row, j) => [...row].forEach((v, n) => { if (v === '1') r(x + (i * 6 + n) * k, y + j * k, k, k, c); })));
    const fade = (a, f) => { g.save(); g.globalAlpha *= a; f(); g.restore(); };
    // A sprite with the middle of its foot at x, y, or with its top there when hung.
    const put = (name, x, y, hang) => { const s = AT[name]; if (sheet.naturalWidth) g.drawImage(sheet, s[0], s[1], s[2], s[3], Math.round(x - s[2] / 2), Math.round(hang ? y : y - s[3]), s[2], s[3]); };
    const light = (x, y, rad, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(.45, `rgba(${rgb},${a * .4})`); q.addColorStop(1, `rgba(${rgb},0)`); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); g.restore(); };
    // People, with the middle of their feet at x, y. The master's poses are 60 x 90: row 0 is the front view,
    // row 1 walks left and row 3 stands facing left. The apprentice's are 48 x 48, drawn at twice their size:
    // front, left, back and right, with a row for each step.
    const master = (x, y, col, row) => { if (WIZARD.naturalWidth) g.drawImage(WIZARD, col * 60, row * 90, 60, 90, Math.round(x - 30), Math.round(y - 90), 60, 90); };
    const apprentice = (x, y, step = 0) => { if (GEORGE.naturalWidth) g.drawImage(GEORGE, 0, step * 48, 48, 48, Math.round(x - 48), Math.round(y - 86), 96, 96); };
    // A pail being emptied: its open mouth faces down and to the left, with the water still showing in it.
    const tipped = (x, y) => { put('pail-tip', x, y); const l = Math.round(x - 11), t = Math.round(y - 21); for (let i = 0; i < 14; i++) { const w = Math.round(4 * Math.sin(Math.PI * (i + .5) / 14)); r(l + 1 + i * .4, t + 5 + i, w + 2, 1, OUT); r(l + 1 + i * .4, t + 5 + i, w + 1, 1, i < 4 ? '#6b7688' : '#4db4ff'); } };
    return { g, r, disc, text, fade, put, light, master, apprentice, tipped };
  }

  // ── Walls, floor and furniture: painted once for each room and size, then kept ──
  function bricks(p, L, W, h, rnd) {
    p.r(0, 0, W, h, L.mortar);
    for (let y = 0, n = 0; y < h; y += 11, n++) for (let x = n % 2 ? -14 : 0; x < W;) { const w = 20 + Math.floor(rnd() * 12), c = L.brick[Math.floor(rnd() * 4)]; p.r(x, y, w - 1, 10, c); p.fade(.16, () => { p.r(x, y, w - 1, 1, '#fff'); p.r(x, y + 9, w - 1, 1, '#000'); p.r(x + w - 2, y, 1, 10, '#000'); if (rnd() < .3) p.r(x + 4 + rnd() * 10, y + 4, 4, 2, '#000'); }); x += w; }
  }
  function floor(p, L, W, y0, y1, rnd) {
    // Flagstones, taller as they come nearer
    for (let y = y0, h = 6, n = 0; y < y1; y += h, h += 3, n++) for (let x = n % 2 ? -20 : -4; x < W;) { const w = 34 + h + Math.floor(rnd() * 12); p.r(x, y, w, h, L.mortar); p.r(x + 1, y + 1, w - 1, h - 1, L.floor[Math.floor(rnd() * 3)]); p.fade(.12, () => p.r(x + 1, y + 1, w - 1, 1, '#fff')); x += w; }
    p.fade(.5, () => p.r(0, y0, W, 2, '#000'));
  }
  function moonWindow(p, x, y) {
    p.r(x - 21, y - 2, 42, 52, OUT); p.r(x - 20, y - 1, 40, 50, '#7a4f30'); p.r(x - 20, y - 1, 40, 2, '#a8713d'); p.r(x - 17, y + 3, 34, 42, '#16264d');
    p.r(x - 17, y + 24, 34, 21, '#223a68'); p.disc(x + 6, y + 15, 8, 8, '#f3eccb'); p.r(x + 3, y + 11, 3, 3, '#d8cfa6'); p.r(x + 8, y + 17, 4, 3, '#d8cfa6'); p.r(x + 1, y + 18, 2, 2, '#d8cfa6');
    for (const [a, b] of [[-13, 8], [-8, 17], [-11, 28], [12, 31], [-3, 6]]) p.r(x + a, y + b, 1, 1, '#eaf1ff');
    for (const [a, h] of [[-17, 6], [-12, 9], [-6, 5], [2, 8], [8, 5], [12, 10]]) p.r(x + a, y + 45 - h, 6, h, '#101a35');
    p.r(x - 1, y + 3, 2, 42, '#7a4f30'); p.r(x - 17, y + 23, 34, 2, '#7a4f30'); p.r(x - 23, y + 48, 46, 4, OUT); p.r(x - 22, y + 48, 44, 2, '#a8713d');
  }
  // up: how much taller than usual the wall is. The room keeps its place at the bottom.
  function wallpaper(p, L, W, bottom, rnd, up = 0) {
    p.g.save(); p.g.translate(0, -up); bricks(p, L, W, FLOOR + up, rnd); p.g.restore();
    p.r(0, 66, W, FLOOR - 66, L.panel); p.r(0, 64, W, 3, OUT); p.r(0, 65, W, 2, L.panelHi); for (let x = 3; x < W; x += 15) { p.r(x, 69, 1, FLOOR - 69, OUT); p.fade(.25, () => p.r(x + 1, 69, 1, FLOOR - 69, L.panelHi)); } p.r(0, FLOOR - 4, W, 4, OUT); p.r(0, FLOOR - 3, W, 2, L.panelHi);
    floor(p, L, W, FLOOR, bottom, rnd);
    p.r(0, -up, W, 9, OUT); p.r(0, -up, W, 8, '#5b3a29'); p.r(0, -up, W, 2, '#83573b'); for (let x = 9; x < W; x += 23) p.fade(.3, () => p.r(x, 3 - up, 9, 1, OUT));
  }
  const kept = new Map();
  function background(room, i, W, HH, ox) {
    const up = HH - H, id = [room.id, i, W, HH].join(); if (kept.has(id)) return kept.get(id);
    const c = blank(W, HH), g = c.getContext('2d'), p = pen(g), L = LOOK[room.chapter], rnd = random(room.id.length * 97 + i * 31 + room.name.charCodeAt(0)), lane = room.lanes[i], lamps = [];
    g.translate(0, up); wallpaper(p, L, W, H, rnd, up);
    // Furniture goes where there is no well or tub, dimmed so that it stays behind the puzzle.
    const spans = []; let from = 8; const taken = lane.tiles.flatMap((t, k) => [...(t.well ? [[ox + k * TILE - 1, ox + k * TILE + 41]] : []), ...(t.tub ? [[ox + k * TILE + 38, ox + k * TILE + 81]] : [])]);
    for (const [a, b] of [...taken, [W - 8, W]]) { if (a - from > 30) spans.push([from, a]); from = b; }
    const dim = blank(W, HH), q = pen(dim.getContext('2d')); q.g.translate(0, up); let f = Math.floor(rnd() * 3) + i, w = i;
    for (const [a, b] of spans) {
      let x = a + 3;
      while (b - x > 30) {
        const hung = w++ % 2 === 0, list = hung ? L.wall : L.furniture; let name = null;
        for (let k = 0; k < list.length; k++) { const n = list[(f + k) % list.length], wide = n === 'window' ? 48 : n === 'torch' ? 26 : AT[n][2] + 4; if (wide <= b - x) { name = n; f += k + 1; break; } }
        if (!name) break;
        const wide = name === 'window' ? 48 : name === 'torch' ? 26 : AT[name][2] + 4, mid = x + wide / 2;
        if (name === 'window') { moonWindow(q, mid, 12); lamps.push(['moon', mid, 36]); }
        else if (name === 'torch') { q.put('torch', mid, 24, true); lamps.push(['fire', mid, 30]); }
        else if (name === 'candelabra') { q.r(mid - 14, 57, 28, 4, OUT); q.r(mid - 13, 57, 26, 2, '#a8713d'); q.put(name, mid, 57); lamps.push(['fire', mid, 30]); }
        else if (hung) { if (up && (name === 'pots' || name === 'herbs')) { q.r(mid - 12, 9 - up, 1, up + 4, OUT); q.r(mid + 11, 9 - up, 1, up + 4, OUT); } q.put(name, mid, name === 'spices' ? 20 : 10, true); }
        else { q.fade(.45, () => q.disc(mid, 104, wide / 2 - 2, 3, '#000')); q.put(name, mid, 104); if (name === 'stove' || name === 'cauldron') lamps.push(['fire', mid, name === 'stove' ? 48 : 96]); }
        x += wide + 6;
      }
    }
    dim.getContext('2d').globalCompositeOperation = 'source-atop'; q.fade(.3, () => q.r(0, -up, W, HH, '#1c1430')); g.drawImage(dim, 0, -up);
    if (!lamps.some(l => l[0] === 'fire')) lamps.push(['fire', ox - 8, 30]);
    // Evening: dark at the edges, warm by the fires, blue under the window
    const v = g.createRadialGradient(W / 2, 90, 40, W / 2, 80, W * .62); v.addColorStop(0, 'rgba(12,6,24,0)'); v.addColorStop(1, 'rgba(12,6,24,.62)'); g.fillStyle = v; g.fillRect(0, -up, W, HH);
    for (const [kind, x, y] of lamps) {
      if (kind === 'fire') { p.light(x, y, 74, '255,150,60', .34); p.light(x, 132, 60, '255,150,60', .1); }
      else { p.light(x, y, 52, '120,160,255', .24); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(120,160,255,.09)'; g.beginPath(); g.moveTo(x - 16, 18); g.lineTo(x + 16, 18); g.lineTo(x + 62, H); g.lineTo(x + 4, H); g.fill(); g.restore(); }
    }
    if (kept.size > 12) kept.clear(); const out = { c, lamps }; kept.set(id, out); return out;
  }

  // ── The things in the puzzle ──────────────────────────────
  const shadow = (p, x, y, w) => p.fade(.4, () => p.disc(x, y, w, 3, '#0a0510'));
  function tub(p, x, level, needs, over, time) {
    const full = level >= needs, l = x - 20, wx = l + 6, wy = BACK - 27, ww = 28, wh = 21;
    shadow(p, x, BACK, 22); p.put('tub', x, BACK + 1);
    // A window in the front of the tub shows how high the water is.
    p.r(wx - 1, wy - 1, ww + 2, wh + 2, OUT); p.r(wx, wy, ww, wh, '#2a1820'); const h = Math.round(wh * clamp(level / needs));
    if (h) { p.r(wx, wy + wh - h, ww, h, '#2b8be0'); p.r(wx, wy + wh - Math.ceil(h / 2), ww, Math.ceil(h / 2), '#2273c4'); for (let k = 0; k < ww; k++) if ((k + Math.floor(time * 5)) % 8 < 5) p.r(wx + k, wy + wh - h, 1, 1, '#d6f3ff'); p.r(wx + 4, wy + wh - Math.ceil(h * .55), 5, 1, '#6bbcff'); }
    for (let i = 1; i < needs; i++) for (let k = 0; k < ww; k += 6) p.r(wx + k, wy + wh - Math.round(wh * i / needs), 3, 1, '#ffe9a0');
    if (full) p.disc(x, BACK - 34, 14, 2, '#4db4ff');
    // The number plate: a full tub gets a light plate and a tick as well as the number.
    const py = BACK - 64; p.r(x - 21, py, 43, 20, OUT); p.r(x - 20, py + 1, 41, 18, full ? '#ffe08a' : '#3b2b3b'); p.r(x - 20, py + 1, 41, 1, full ? '#fff4cc' : '#6b5268'); p.text(Math.floor(level + .001) + '/' + needs, x - 17, py + 3, full ? OUT : '#fff', 2);
    if (full && !over) { p.disc(x, py - 10, 9, 9, OUT); p.disc(x, py - 10, 8, 8, '#2f9e58'); for (const [a, b] of [[-5, 0], [-4, 1], [-3, 2], [-2, 3], [-1, 2], [0, 1], [1, 0], [2, -1], [3, -2], [4, -3]]) p.r(x + a, py - 11 + b, 2, 2, '#fff'); }
    if (over) for (const [a, n] of [[-17, 26], [-9, 15], [1, 20], [10, 13], [16, 28]]) { const d = Math.floor(time * 12 + a * 3) % 5; p.r(x + a, BACK - 34, 3, n, '#4db4ff'); p.r(x + a + 1, BACK - 34 + d, 1, n - 5, '#d6f3ff'); }
  }
  // cx, y: the middle of the bristles, at the floor. pose: {lean, bx, by, full, tip, eyes, look, bob}
  function broom(p, kind, cx, y, pose, time) {
    const tall = kind === 'bristle', sprite = kind + (pose.lean ? pose.lean < 0 ? '-l' : '-r' : ''), tie = y - (tall ? 33 : 24), wide = tall ? 22 : 16;
    shadow(p, cx, FRONT, wide); p.put(sprite, cx, y + 1);
    const tilt = pose.lean ? pose.lean * (tall ? 4 : 3) : 0, tx = cx + tilt + 1;
    // A cloth label, and Twig's ribbon
    if (!tall) { p.r(tx - 13, tie - 3, 10, 9, OUT); p.r(tx - 12, tie - 2, 8, 3, '#ff7aa8'); p.r(tx - 12, tie + 2, 8, 3, '#ff7aa8'); p.r(tx + 4, tie - 3, 10, 9, OUT); p.r(tx + 5, tie - 2, 8, 3, '#ff7aa8'); p.r(tx + 5, tie + 2, 8, 3, '#ff7aa8'); }
    p.r(tx - 7, tie - 17, 14, 14, OUT); p.r(tx - 6, tie - 16, 12, 12, tall ? '#2f6fc4' : '#b82a58'); p.r(tx - 6, tie - 16, 12, 1, tall ? '#7fb2f2' : '#f07aa0'); p.text(LETTER[kind], tx - 2, tie - 14, '#fff');
    // Face
    const e = pose.eyes || 'open', ey = y - (tall ? 19 : 15), gap = tall ? 6 : 5, look = pose.look || 0;
    for (const s of [-1, 1]) {
      const x = cx + s * gap - 3 + Math.round(tilt * .25);
      if (e === 'shut') p.r(x, ey + 3, 6, 2, OUT);
      else if (e === 'happy') { p.r(x, ey + 3, 2, 2, OUT); p.r(x + 1, ey + 1, 4, 2, OUT); p.r(x + 4, ey + 3, 2, 2, OUT); }
      else { p.r(x - 1, ey - 1, 8, 9, OUT); p.r(x, ey, 6, 7, '#fff'); const k = e === 'wide' ? 2 : 3; p.r(x + 2 + look, ey + 2, k, k + 1, OUT); if (k > 2) p.r(x + 2 + look, ey + 2, 1, 1, '#fff'); }
    }
    if (e === 'wide') { p.r(cx - 2, ey + 9, 5, 5, OUT); p.r(cx - 1, ey + 10, 3, 2, '#b8425a'); } else if (e === 'happy') { p.r(cx - 3, ey + 8, 7, 1, OUT); p.r(cx - 2, ey + 9, 5, 2, OUT); p.r(cx - 1, ey + 9, 3, 1, '#ff8fa0'); } else p.r(cx - 2, ey + 9, 5, 1, OUT);
    if (e === 'happy') for (const s of [-1, 1]) p.r(cx + s * (gap + 5) - 1, ey + 6, 3, 2, '#ff9d6b');
    // The pail floats beside the broom, with a little magic round it.
    const bx = cx + wide + 13 + (pose.bx || 0), by = y - 2 + (pose.by || 0) + (pose.bob || 0);
    if (!pose.by) shadow(p, bx, FRONT, 9);
    for (let i = 0; i < 4; i++) { const a = time * 1.6 + i * 1.57; p.r(bx + Math.cos(a) * 13, by - 14 + Math.sin(a) * 9, 1, 1, i % 2 ? '#ffe08a' : '#b9a4ff'); }
    if (pose.tip) p.tipped(bx, by); else p.put(pose.full ? 'pail-full' : 'pail', bx, by);
    if (pose.full && !pose.tip) { p.r(bx - 2, by - 12, 5, 5, '#2b8be0'); p.r(bx - 1, by - 14, 3, 2, '#2b8be0'); p.r(bx, by - 15, 1, 1, '#2b8be0'); p.r(bx - 1, by - 11, 1, 2, '#d6f3ff'); }   // a drop on the side marks a full pail
  }

  // ── One lane ──────────────────────────────────────────────
  // v: {room, lane, before, after, event, outcome, t (0..1), time (seconds), contrast, aspect, scale}
  function drawLane(canvas, v) {
    const cols = Math.max(3, ...v.room.lanes.map(l => l.tiles.length)), W = Math.max(cols * TILE + 24, Math.min(620, Math.round(H * (v.aspect || 0) / 2) * 2)), HH = Math.min(320, Math.max(H, Math.ceil(W / (v.aspect || 9)))), up = HH - H;   // a tall space gets a taller wall, so nothing is cropped
    const K = Math.min(4, Math.max(2, Math.ceil((v.height || 320) / HH)));   // whole-number scaling, so every art pixel is the same size
    const art = canvas.art || (canvas.art = blank(W, HH)); art.width = W; art.height = HH;
    const g = art.getContext('2d'), p = pen(g), lane = v.room.lanes[v.lane], n = lane.tiles.length, L = LOOK[v.room.chapter], ox = Math.round((W - n * TILE) / 2), tx = i => ox + i * TILE;
    const a = v.before, b = v.after, e = v.event, t = e ? v.t : 1, moving = e && t < 1, time = v.time;
    g.translate(0, up);
    if (v.contrast) p.r(0, -up, W, HH, '#000');
    else {
      const bg = background(v.room, v.lane, W, HH, ox); g.drawImage(bg.c, 0, -up);
      for (const [kind, x, y] of bg.lamps) if (kind === 'fire') p.light(x, y, 30, '255,170,80', .16 + .07 * Math.sin(time * 9 + x) + .04 * Math.sin(time * 23));
    }
    // The lane: raised slabs, each with its number.
    p.r(ox - 2, FLOOR + 6, n * TILE + 4, 58, v.contrast ? '#fff' : OUT);
    for (let i = 0; i < n; i++) {
      const x = tx(i) + 1, w = TILE - 2; p.r(x, FLOOR + 8, w, 54, v.contrast ? '#1c1c1c' : L.tile[(i + v.lane) % 3]);
      if (!v.contrast) { p.fade(.35, () => { p.r(x, FLOOR + 8, w, 2, '#fff'); p.r(x, FLOOR + 8, 1, 54, '#fff'); }); p.fade(.3, () => { p.r(x, FLOOR + 57, w, 5, '#000'); p.r(x + w - 1, FLOOR + 8, 1, 54, '#000'); }); const k = random(i * 7 + v.lane * 13 + 3); for (let j = 0; j < 14; j++) p.fade(.13, () => p.r(x + 3 + k() * (w - 12), FLOOR + 13 + k() * 40, 2 + k() * 6, 1, k() < .6 ? '#000' : '#fff')); }
      p.text(i + 1, x + 2, FLOOR + 41, v.contrast ? '#fff' : '#33283c', 2);
    }
    if (!v.contrast) p.fade(.6, () => p.light(W / 2, 128, n * 38, '255,190,120', .2));
    for (const x of [ox - 8, ox + n * TILE + 2]) { p.r(x - 1, 76, 8, 80, OUT); p.r(x, 77, 6, 78, '#8a5733'); p.r(x, 77, 2, 78, '#b97c4a'); p.r(x + 5, 77, 1, 78, '#5d3820'); p.r(x - 2, 70, 10, 8, OUT); p.r(x - 1, 71, 8, 6, '#e8b04a'); p.r(x - 1, 71, 8, 2, '#ffe08a'); p.r(x, 100, 6, 3, '#3a2a35'); }

    // The master strides in on a spill; the apprentice cheers a win.
    if (v.outcome === 'spill' && t > .3 && e && e.type === 'spill') { const q = clamp((t - .3) / .7); p.light(W - 32 + 64 * (1 - q), 84, 52, '255,190,120', .5); shadow(p, W - 32 + 64 * (1 - q), 122, 15); if (q < 1) p.master(W - 32 + 64 * (1 - q), 123, Math.floor(q * 8) % 8, 1); else p.master(W - 32, 123, 0, 3); }
    if (v.outcome === 'win' && t >= 1 && !v.lane) { shadow(p, 32, 122, 14); p.apprentice(32, 122 - Math.abs(Math.round(Math.sin(time * 6) * 5)), Math.floor(time * 4) % 4); }

    const pouring = e && (e.type === 'pour' || e.type === 'spill');
    lane.tiles.forEach((tile, i) => {
      if (tile.well) { shadow(p, tx(i) + 21, BACK, 20); p.put('well', tx(i) + 21, BACK + 1); }
      if (!tile.tub) return;
      const from = a.brooms[v.lane].fill[i], to = b.brooms[v.lane].fill[i], spilled = v.outcome === 'spill' && e && e.type === 'spill' && e.tile === i && t > .5;
      if (spilled) { const s = Math.round(clamp((t - .5) * 2) * 38); p.disc(tx(i) + 58, 138, s, 9, '#2273c4'); p.disc(tx(i) + 58, 137, Math.max(1, s - 2), 7, '#2b8be0'); p.disc(tx(i) + 48, 135, Math.max(1, s - 24), 1, '#d6f3ff'); p.disc(tx(i) + 66, 140, Math.max(1, s - 28), 1, '#8fd4ff'); }
      tub(p, tx(i) + 60, from + (to - from) * clamp((t - .35) / .45), tile.tub, spilled, time);
    });

    const me = a.brooms[v.lane], now = b.brooms[v.lane], pose = { full: now.full, bob: Math.round(Math.sin(time * 2.4 + v.lane * 2) * 1.4) };
    let x = tx(now.at) + 34, y = FRONT;
    if (moving) {
      const reach = ease(clamp(Math.min(t / .3, (1 - t) / .25))), dir = e.dir === 'left' ? -1 : 1, off = lane.broom === 'twig' ? 6 : 0;
      if (e.type === 'move') { x = tx(me.at) + 34 + (now.at - me.at) * TILE * ease(t); y -= Math.round(Math.abs(Math.sin(t * Math.PI * 2)) * 11); pose.look = dir; pose.lean = t < .9 ? dir : 0; }
      if (e.type === 'wall') { x += dir * 9 * Math.sin(Math.min(1, t * 1.6) * Math.PI); pose.look = dir; pose.lean = t < .3 ? dir : t < .6 ? -dir : 0; if (t > .25 && t < .75) pose.eyes = 'shut'; }
      if (e.type === 'fill') { pose.bx = -(48 - off) * reach; pose.by = -46 * reach; pose.full = t > .5; pose.look = -1; }
      if (pouring) { pose.bx = -(4 - off) * reach; pose.by = -62 * reach; pose.full = t < .5; pose.tip = t > .26 && t < .8; pose.look = 1; }
      if (['no-well', 'no-tub', 'empty', 'already-full'].includes(e.type)) x += Math.round(Math.sin(t * Math.PI * 5) * 2);
    }
    if (v.outcome === 'win' && t >= 1) pose.eyes = 'happy'; else if (v.outcome === 'spill' && t > .5) pose.eyes = 'wide'; else if (!moving && time % 5 > 4.85) pose.eyes = 'shut';
    if (moving && pouring && t > .3 && t < .8) { p.r(x + 23, 72, 5, 24, '#2b8be0'); p.r(x + 24, 72, 2, 24, '#d6f3ff'); }
    broom(p, lane.broom, x, y, pose, time);
    if (moving && e.type === 'fill' && t > .4 && t < .75) for (let i = 0; i < 6; i++) { const q = (t - .4) / .35; p.r(tx(now.at) + 21 + (i - 2.5) * 7 * q, 92 - Math.sin(q * Math.PI) * (9 + i % 2 * 5), 2, 2, '#8fd4ff'); }
    if (moving && e.type === 'move') for (const q of [.06, .52]) if (t > q && t < q + .28) p.fade(.5 * (1 - (t - q) / .28), () => { for (const s of [-1, 1]) p.disc(x + s * (14 + (t - q) * 40), FRONT, 4, 2, '#d8cfe0'); });
    if (moving && e.type === 'spill' && t > .42) for (let i = 0; i < 16; i++) { const q = (t - .42) / .58, d = (i - 7.5) * 6; p.r(x + 26 + d * q, 88 - Math.sin(q * Math.PI) * (20 + i % 4 * 9) + q * 44, 3, 3, i % 3 ? '#4db4ff' : '#d6f3ff'); }
    if (moving && e.type === 'wall' && t > .2 && t < .7) { const s = e.dir === 'left' ? -1 : 1; for (const [i, j] of [[0, 0], [6, -9], [6, 9], [11, 0]]) { p.r(x + s * (24 + i) - 2, 116 + j, 5, 1, '#ffe08a'); p.r(x + s * (24 + i), 114 + j, 1, 5, '#ffe08a'); } }
    if (moving && ['no-well', 'no-tub', 'empty', 'already-full'].includes(e.type)) { p.r(x - 34, 52, 20, 22, OUT); p.r(x - 33, 53, 18, 20, '#fff7de'); p.r(x - 20, 74, 5, 4, OUT); p.text('?', x - 29, 56, OUT, 2); }
    if (v.outcome === 'win' && t >= 1) for (let i = 0; i < 22; i++) { const q = random(i + 5), s = q() * W, u = (q() * 90 + time * (12 + q() * 16)) % 110, c = ['#ffe08a', '#7fe0a0', '#8fc4ff', '#ff9dbd'][i % 4]; p.r(s + Math.sin(time * 2 + i) * 3, 10 + u - up * q(), 2, 3, c); }
    else if (!v.contrast) for (let i = 0; i < 9; i++) { const m = time * (3 + i % 3 * 2) + i * 41; p.fade(.35 + .3 * Math.sin(time * 2 + i), () => p.r((i * 67 + 30 + Math.sin(time * .5 + i) * 8) % W, 100 - m % 90, 1, 1, '#ffd98a')); }

    if (canvas.width !== W * K || canvas.height !== HH * K) { canvas.width = W * K; canvas.height = HH * K; }
    const o = canvas.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(art, 0, 0, W * K, HH * K);
  }

  // ── The speaker beside the words ──────────────────────────
  // Each face is part of a character's front view: the apprentice at twice its size, the master as it is
  // (his sheet already has pixels twice as large). The moods are drawn over it, in
  // the sheet's own pixels (q), so that they match.
  function drawFace(canvas, who, mood) {
    canvas.width = 62; canvas.height = 60; const p = pen(canvas.getContext('2d')), wiz = who === 'wizard'; p.r(0, 0, 62, 60, wiz ? '#7a4a58' : '#28405a'); p.light(31, 30, 40, wiz ? '255,120,80' : '255,190,110', .35);
    const [sx, sy, k] = wiz ? [-1, 4, 1] : [9, 11, 2], q = (x, y, w, h, c) => p.r((x - sx) * k, (y - sy) * k, w * k, h * k, c), im = wiz ? WIZARD : GEORGE;
    if (im.naturalWidth) p.g.drawImage(im, Math.max(0, sx), sy, 62 / k - (wiz ? 2 : 0), 60 / k, wiz ? 1 : 0, 0, wiz ? 60 : 62, 60);
    if (wiz) {
      if (mood === 'cross') { q(22, 35, 3, 1, OUT); q(25, 36, 2, 1, OUT); q(33, 36, 2, 1, OUT); q(35, 35, 3, 1, OUT); q(28, 43, 5, 1, OUT); q(27, 44, 1, 1, OUT); q(33, 44, 1, 1, OUT); }
      else { q(22, 36, 6, 6, '#ffcb9c'); q(32, 36, 7, 6, '#ffcb9c'); for (const x of [22, 33]) { q(x, 39, 1, 1, OUT); q(x + 1, 38, 3, 1, OUT); q(x + 4, 39, 1, 1, OUT); } q(27, 42, 1, 1, OUT); q(28, 43, 5, 1, OUT); q(33, 42, 1, 1, OUT); }
      return;
    }
    if (mood === 'happy') { q(17, 27, 5, 6, '#ffe1b8'); q(26, 27, 6, 6, '#ffe1b8'); for (const x of [17, 27]) { q(x, 30, 1, 1, OUT); q(x + 1, 29, 3, 1, OUT); q(x + 4, 30, 1, 1, OUT); } q(22, 32, 5, 1, OUT); q(23, 33, 3, 1, '#c4483c'); }
    else if (mood === 'shocked') { q(23, 32, 3, 3, OUT); q(24, 33, 1, 1, '#c4483c'); }
    else { q(23, 32, 3, 1, OUT); q(22, 33, 1, 1, OUT); q(26, 33, 1, 1, OUT); q(36, 17, 2, 3, '#8fd4ff'); q(36, 16, 1, 1, '#8fd4ff'); }
  }

  // ── The title picture, also used for the hub's cover ──────
  let titleWall = null;
  function drawTitle(canvas, time, dry) {
    const W = 288, HH = 180, K = 4, art = canvas.art || (canvas.art = blank(W, HH)); art.width = W; art.height = HH; const g = art.getContext('2d'), p = pen(g);
    if (!titleWall) {
      titleWall = blank(W, HH); const q = pen(titleWall.getContext('2d')), rnd = random(8); wallpaper(q, LOOK.bench, W, HH, rnd);
      const pane = blank(48, 56); moonWindow(pen(pane.getContext('2d')), 24, 3); q.g.drawImage(pane, 96, 6, 96, 112);
      q.put('bookshelf', 36, 106); q.put('clock', 80, 104); q.put('stove', 254, 106); q.put('globe', 210, 106); q.put('pots', 216, 10, true);
      const v = q.g.createRadialGradient(144, 96, 50, 144, 90, 190); v.addColorStop(0, 'rgba(12,6,24,0)'); v.addColorStop(1, 'rgba(12,6,24,.66)'); q.g.fillStyle = v; q.g.fillRect(0, 0, W, HH); q.light(144, 50, 90, '120,160,255', .22);
    }
    g.drawImage(titleWall, 0, 0);
    if (!dry) p.apprentice(144, 118 + Math.round(Math.sin(time * 3)));   // on a stool, to see over the desk
    for (const [x, k] of [[92, 0], [196, 2]]) p.light(x, 108, 60, '255,160,70', .3 + .05 * Math.sin(time * 9 + k));
    p.put('desk', 118, 156); p.put('desk', 170, 156); p.put('candelabra', 98, 116); p.put('candelabra', 190, 116); p.put('book', 144, 117);
    if (dry) { shadow(p, 118, 164, 14); p.apprentice(118, 164); p.light(170, 124, 46, '255,190,120', .3); shadow(p, 170, 164, 16); p.master(170, 165, 0, 0); }
    const bob = i => Math.round(Math.sin(time * 2 + i) * 2);
    g.save(); g.translate(0, dry ? 14 : 2); broom(p, 'bristle', 44, FRONT + bob(0), { full: !dry, look: 1, eyes: dry ? 'happy' : 'open', lean: dry ? 0 : Math.sin(time) > .6 ? 1 : 0 }, time); broom(p, 'twig', 228, FRONT + bob(2), { full: !dry, look: -1, eyes: dry ? 'happy' : 'open' }, time); g.restore();
    if (!dry) { p.fade(.75, () => p.r(0, 156, W, 24, '#2273c4')); for (let y = 156, n = 0; y < 180; y += 6, n++) for (let x = -30; x < W; x += 30) { const d = (time * (n % 2 ? -5 : 6) + n * 13) % 30; p.r(x + d, y, 14 - n * 2, 1, n ? '#6bbcff' : '#d6f3ff'); } p.put('pail', 96, 170 + bob(1)); p.fade(.8, () => p.r(82, 166, 30, 6, '#2273c4')); }
    if (canvas.width !== W * K) { canvas.width = W * K; canvas.height = HH * K; } const o = canvas.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(art, 0, 0, W * K, HH * K);
  }

  // ── The pictures on the spell cards ───────────────────────
  const icons = {};
  function icon(word) {
    if (icons[word]) return icons[word];
    const art = blank(30, 30), p = pen(art.getContext('2d'));
    if (word === 'fetch') { p.put('pail-full', 15, 28); p.r(13, 15, 5, 5, '#2b8be0'); p.r(14, 13, 3, 2, '#2b8be0'); p.r(14, 16, 1, 2, '#d6f3ff'); }
    if (word === 'pour') { p.tipped(18, 21); p.r(7, 13, 5, 14, '#2b8be0'); p.r(8, 14, 1, 12, '#d6f3ff'); p.disc(9, 27, 7, 1, '#2b8be0'); }
    if (word === 'left' || word === 'right') { const q = (x, y, w, h, c) => p.r(word === 'left' ? 30 - x - w : x, y, w, h, c); q(2, 10, 14, 10, OUT); for (let i = 0; i < 13; i++) q(15 + i, 2 + i, 1, 26 - i * 2, OUT); q(4, 12, 12, 6, '#2f9e58'); for (let i = 0; i < 10; i++) q(16 + i, 5 + i, 1, 20 - i * 2, '#2f9e58'); q(4, 12, 13, 2, '#7fe0a0'); }
    if (word === 'stop') { for (let i = 0; i < 28; i++) { const w = i < 8 ? 6 + i : i > 19 ? 6 + 27 - i : 14; p.r(15 - w, 1 + i, w * 2, 1, OUT); if (i > 1 && i < 26) p.r(17 - w, 1 + i, w * 2 - 4, 1, i < 5 ? '#f0707a' : '#c8323e'); } p.r(7, 12, 16, 6, '#fff'); }
    if (word === 'gap') { p.text('?', 9, 4, '#8a5a12', 3); }
    return icons[word] = art.toDataURL();
  }
  window.BroomScene = { drawLane, drawFace, drawTitle, icon, ready };
})();
