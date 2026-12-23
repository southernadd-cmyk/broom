// The pictures. The sprites are rendered from CC0 models in the Pixor library by tools/build_sprites.cjs.
// The master (assets/wizard.png) and the apprentice (assets/george.png) are by other artists: see CREDITS.md.
// The walls, floors, light, water and the brooms' faces are drawn here. Nothing here changes the puzzle: drawLane is
// The art is drawn small, pixel by pixel; then finish() enlarges it and adds smooth light, glow and depth.
// drawLane is given the state before a step, the state after it, and how far the movement has got (0 to 1).
(function () {
  'use strict';
  const TILE = 80, H = 160, FLOOR = 94, BACK = 124, FRONT = 153, OUT = '#1a1016';
  const AT = window.BroomSprites, sheet = new Image(), WIZARD = new Image(), GEORGE = new Image();
  const ready = Promise.all([[sheet, 'sprites'], [WIZARD, 'wizard'], [GEORGE, 'george']].map(([im, name]) => new Promise(done => { im.onload = im.onerror = () => done(); im.src = 'assets/' + name + '.png'; })));
  const LOOK = {
    bench: { brick: ['#5d4650', '#664d55', '#553f4b', '#6b5259'], mortar: '#3a2a35', panel: '#4b2f28', panelHi: '#6b4636', floor: ['#4a4152', '#514759', '#443b4c'], tile: ['#8d8398', '#968ba1', '#857b91'], banner: ['#7a2438', '#d9a441'], air: '#a89cc0', furniture: ['bookshelf', 'clock', 'globe', 'telescope', 'crate'], wall: ['window', 'torch', 'candelabra'] },
    pantry: { brick: ['#40544f', '#475d56', '#3a4c49', '#4d645b'], mortar: '#263533', panel: '#443024', panelHi: '#664832', floor: ['#3c4446', '#434c4e', '#363d40'], tile: ['#8a9189', '#949b92', '#818880'], banner: ['#1f5a48', '#d9b45a'], air: '#8fb3a8', furniture: ['stove', 'barrel', 'cauldron', 'crate'], wall: ['pots', 'herbs', 'spices', 'torch'] },
    laundry: { brick: ['#465672', '#4d5e7c', '#3f4e69', '#556787'], mortar: '#2a3349', panel: '#3d3340', panelHi: '#5b4c5c', floor: ['#3e4557', '#454d60', '#383f50'], tile: ['#8b93a8', '#959db1', '#828a9f'], banner: ['#274b86', '#cfd6e6'], air: '#8c9fd6', furniture: ['rain', 'basin', 'barrel', 'crate'], wall: ['washing', 'window', 'torch'] },
  };
  LOOK.loop = { brick: ['#4d4a6e', '#56537a', '#464364', '#5e5b84'], mortar: '#2c2a45', panel: '#3a3350', panelHi: '#5d5480', floor: ['#403d5c', '#474466', '#393654'], tile: ['#908cb0', '#9995ba', '#8783a6'], banner: ['#4a2f7a', '#e0b95a'], air: '#9c98cf', furniture: ['clock', 'telescope', 'globe', 'bookshelf'], wall: ['window', 'candelabra', 'torch'] };
  LOOK.mirror = { brick: ['#6b4657', '#754e60', '#613e4f', '#7e5769'], mortar: '#402935', panel: '#4a2c3a', panelHi: '#744659', floor: ['#523c4b', '#5a4353', '#493543'], tile: ['#a78b98', '#b0949f', '#9d828f'], banner: ['#1f5f66', '#e8d9a0'], air: '#bfa0b8', furniture: ['basin', 'clock', 'bookshelf', 'barrel'], wall: ['candelabra', 'window', 'torch'] };
  LOOK.deep = { brick: ['#6e4a3e', '#785245', '#634237', '#83594a'], mortar: '#38241f', panel: '#40302e', panelHi: '#6b4a3c', floor: ['#51433f', '#594a45', '#483b38'], tile: ['#a08f82', '#a9988a', '#968679'], banner: ['#7a3a1c', '#f0b85a'], air: '#c0a49a', furniture: ['stove', 'barrel', 'cauldron', 'clock'], wall: ['torch', 'pots', 'candelabra'] };
  LOOK.both = { brick: ['#3f5f66', '#476970', '#39565d', '#50737a'], mortar: '#233a40', panel: '#2f3a48', panelHi: '#526579', floor: ['#3b4c55', '#42545d', '#34444c'], tile: ['#8fa6a8', '#98afb1', '#869c9f'], banner: ['#5a2f7a', '#cfe6e0'], air: '#93b4c4', furniture: ['telescope', 'rain', 'bookshelf', 'globe'], wall: ['window', 'torch', 'candelabra'] };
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
    for (let y = h - 11, n = 0; y > -11; y -= 11, n++) for (let x = n % 2 ? -14 : 0; x < W;) { const w = 20 + Math.floor(rnd() * 12), c = L.brick[Math.floor(rnd() * 4)]; p.r(x, y, w - 1, 10, c); p.fade(.16, () => { p.r(x, y, w - 1, 1, '#fff'); p.r(x, y + 9, w - 1, 1, '#000'); p.r(x + w - 2, y, 1, 10, '#000'); if (rnd() < .3) p.r(x + 4 + rnd() * 10, y + 4, 4, 2, '#000'); }); x += w; }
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
    // Stone pillars, then a heavy beam on carved brackets
    for (const x of [-7, W - 13]) { p.r(x - 1, -up, 22, 98 + up, OUT); for (let y = -up; y < 90; y += 15) { p.r(x, y, 20, 14, L.brick[3]); p.fade(.22, () => { p.r(x, y, 20, 1, '#fff'); p.r(x, y, 3, 14, '#fff'); }); p.fade(.35, () => { p.r(x + 15, y, 5, 14, '#000'); p.r(x, y + 13, 20, 1, '#000'); }); } p.r(x - 4, 88, 28, 9, OUT); p.r(x - 3, 89, 26, 7, L.brick[1]); p.fade(.3, () => p.r(x - 3, 89, 26, 2, '#fff')); }
    if (up > 44) for (let x = 60, n = 0; x < W - 40; x += 96, n++) { const c = L.banner, t = 16 - up, h = Math.min(62, up - 4); p.r(x - 15, t - 3, 30, 3, '#a8713d'); p.r(x - 13, t, 26, h + 1, OUT); p.r(x - 12, t, 24, h, c[0]); p.r(x - 12, t, 3, h, c[1]); p.r(x + 9, t, 3, h, c[1]); for (let i = 0; i < 12; i++) { p.r(x - 1 - i, t + h - 11 + i, 2 * i + 2, 1, i ? c[0] : c[1]); } p.disc(x, t + Math.round(h * .4), 6, 6, c[1]); p.disc(x, t + Math.round(h * .4), 4, 4, c[0]); p.r(x - 1, t + Math.round(h * .4) - 4, 2, 9, c[1]); p.r(x - 4, t + Math.round(h * .4) + 1, 8, 2, c[1]); }
    p.r(0, -up, W, 13, OUT); p.r(0, -up, W, 12, '#5b3a29'); p.r(0, -up, W, 2, '#8f6040'); p.r(0, 9 - up, W, 3, '#3d261b'); for (let x = 9; x < W; x += 23) p.fade(.3, () => { p.r(x, 4 - up, 11, 1, OUT); p.r(x + 6, 7 - up, 7, 1, OUT); });
    for (let x = 40; x < W; x += 116) { p.r(x - 1, 12 - up, 12, 8, OUT); p.r(x, 12 - up, 10, 7, '#6b4632'); p.r(x, 12 - up, 10, 1, '#8f6040'); p.r(x + 2, 19 - up, 6, 4, OUT); p.r(x + 3, 19 - up, 4, 3, '#6b4632'); p.r(x + 3, 14 - up, 2, 2, '#d9a441'); }
  }
  // The wall is kept at twice its size, then enlarged smoothly: slightly soft, so the puzzle in front looks sharp.
  const twice = c => { const t = blank(c.width * 2, c.height * 2), g = t.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, t.width, t.height); return t; };
  const kept = new Map();
  function background(room, i, W, HH, ox) {
    const up = HH - H, id = [room.id, i, W, HH].join(); if (kept.has(id)) return kept.get(id);
    const c = blank(W, HH), g = c.getContext('2d'), p = pen(g), L = LOOK[room.chapter], rnd = random(room.id.length * 97 + i * 31 + room.name.charCodeAt(0)), lane = room.lanes[i], lamps = [];
    g.translate(0, up); wallpaper(p, L, W, H, random(room.id.length * 7 + i), up);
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
        else if (name === 'torch') { q.put('torch', mid, 24, true); lamps.push(['torch', mid, 30]); }
        else if (name === 'candelabra') { q.r(mid - 14, 57, 28, 4, OUT); q.r(mid - 13, 57, 26, 2, '#a8713d'); q.put(name, mid, 57); lamps.push(['candles', mid, 28]); }
        else if (hung) { if (up && (name === 'pots' || name === 'herbs')) { q.r(mid - 12, 9 - up, 1, up + 4, OUT); q.r(mid + 11, 9 - up, 1, up + 4, OUT); } q.put(name, mid, name === 'spices' ? 20 : 10, true); }
        else { q.fade(.45, () => q.disc(mid, 104, wide / 2 - 2, 3, '#000')); q.put(name, mid, 104); if (name === 'stove' || name === 'cauldron') lamps.push(['fire', mid, name === 'stove' ? 48 : 96]); }
        x += wide + 6;
      }
    }
    dim.getContext('2d').globalCompositeOperation = 'source-atop'; q.fade(.16, () => q.r(0, -up, W, HH, '#1c1430')); g.drawImage(dim, 0, -up);
    if (!lamps.some(l => l[0] !== 'moon')) lamps.push(['fire', ox - 8, 30]);
    if (kept.size > 30) kept.clear(); const out = { far: twice(c), lamps }; kept.set(id, out); return out;
  }

  // ── Light, glow, water and depth: added when the art is enlarged ──
  const pads = {};
  const pad = (name, w, h) => { const c = pads[name] || (pads[name] = blank(w, h)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = true; return { c, g }; };
  let fine = true;   // false on a slow device: no glow, and fewer pixels
  const flicker = (x, time) => time ? 1 + .09 * Math.sin(time * 9 + x) + .06 * Math.sin(time * 23 + x * 2) : 1;
  // s: {W, HH, K, up, time, far, lamps, air, glow: [[x, y, radius, rgb, strength]], water, shake}
  function finish(canvas, art, s) {
    const { W, HH, K, up, time } = s, w = W * K, h = HH * K; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const o = canvas.getContext('2d'); o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'; o.imageSmoothingEnabled = false;
    if (!s.far) { o.drawImage(art, 0, 0, w, h); return; }
    const lamp = pad('lamp', W >> 2, HH >> 2), l = pen(lamp.g); lamp.g.fillStyle = '#000'; lamp.g.fillRect(0, 0, W, HH); lamp.g.setTransform(.25, 0, 0, .25, 0, up / 4);
    for (const [kind, x, y] of s.lamps) if (kind === 'moon') { l.light(x, y, 78, '90,130,230', .45); l.light(x + 6, y - 9, 16, '255,250,215', s.fire ? .25 : .6); l.light(x + 34, 136, 54, '90,130,230', .3); } else { const f = flicker(x, time); l.light(x, y, 112, '236,214,120', (s.fire || .6) * f); l.light(x, 128, 84, '236,206,120', .22 * f); }
    for (const q of s.glow || []) l.light(...q);
    const over = (mode, a, f) => { o.globalCompositeOperation = mode; o.globalAlpha = a; f(); o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1; }, all = c => { o.imageSmoothingEnabled = true; o.drawImage(c, 0, 0, w, h); };
    const m = 2 * K, sway = Math.sin(time * .3) * 1.4 * K, sx = (s.shake || 0) * K;
    o.imageSmoothingEnabled = true; o.drawImage(s.far, sway - m + sx, -m, w + 2 * m, h + m);
    over('multiply', 1, () => { o.fillStyle = s.air; o.fillRect(0, 0, w, h); });
    over('color-dodge', .8, () => all(lamp.c));   // dodging brightens the stones themselves, so their detail stays
    o.imageSmoothingEnabled = false; o.drawImage(art, Math.round(sx), 0, w, h);
    over('color-dodge', .2, () => all(lamp.c));
    for (const [kind, x] of s.lamps) if (kind === 'moon') over('screen', 1, () => { for (let i = 0; i < 4; i++) { const a = .075 + .04 * Math.sin(time * .7 + i * 1.9), x0 = (x - 16 + i * 8.5) * K, x1 = (x + 2 + i * 17) * K, y0 = (16 + up) * K, q = o.createLinearGradient(0, y0, 0, h); q.addColorStop(0, `rgba(130,165,255,${a})`); q.addColorStop(1, 'rgba(130,165,255,0)'); o.fillStyle = q; o.beginPath(); o.moveTo(x0, y0); o.lineTo(x0 + 6 * K, y0); o.lineTo(x1 + 13 * K, h); o.lineTo(x1, h); o.fill(); } });
    if (s.water !== undefined) water(canvas, o, s);
    if (fine) {
      // Glow: keep only the brightest parts, blur them by shrinking, and add them back.
      const a = pad('a', W >> 1, HH >> 1), b = pad('b', W >> 3, HH >> 3), d = pad('d', W >> 1, HH >> 1);
      a.g.drawImage(canvas, 0, 0, a.c.width, a.c.height); a.g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 2; i++) a.g.drawImage(a.c, 0, 0);
      b.g.drawImage(a.c, 0, 0, b.c.width, b.c.height); d.g.drawImage(b.c, 0, 0, d.c.width, d.c.height); over('lighter', .5, () => all(d.c));
    }
    const v = o.createRadialGradient(w / 2, h * .62, h * .35, w / 2, h * .55, Math.max(w * .62, h * .8)); v.addColorStop(0, 'rgba(10,5,20,0)'); v.addColorStop(1, 'rgba(10,5,20,.7)'); o.fillStyle = v; o.fillRect(0, 0, w, h);
  }
  // Floodwater, from height s.water down, with the room upside down in it.
  function water(canvas, o, s) {
    const { W, HH, K, up, time } = s, y = Math.round((s.water + up) * K), w = W * K, hh = HH * K - y; if (hh < 2) return;
    const deep = Math.ceil(hh / K), c = pad('mirror', W, deep); c.g.setTransform(1, 0, 0, -1, 0, deep); c.g.drawImage(canvas, 0, y - hh * 1.8, w, hh * 1.8, 0, 0, W, deep);
    const q = o.createLinearGradient(0, y, 0, y + hh); q.addColorStop(0, 'rgba(47,140,226,.74)'); q.addColorStop(1, 'rgba(16,58,122,.92)'); o.fillStyle = q; o.fillRect(0, y, w, hh);
    o.imageSmoothingEnabled = true; o.globalAlpha = .34; for (let j = 0; j < deep; j++) o.drawImage(c.c, 0, j, W, 1, Math.sin(time * 2.2 + j * .8) * (1 + j / deep * 2.5) * K, y + j * K, w, K); o.globalAlpha = 1;
    for (let j = 0, n = 0; j < deep; j += 5 + n, n++) for (let x = -40; x < W; x += 34 + n * 9) { const d = (time * (n % 2 ? -5 : 7) + n * 17 + 400) % (34 + n * 9); o.fillStyle = n ? 'rgba(150,212,255,.55)' : 'rgba(226,247,255,.95)'; o.fillRect(Math.round(x + d) * K, y + j * K, (n ? 11 + n * 3 : 22) * K, K); }
  }
  // A living flame, with its foot at x, y.
  function flame(p, x, y, time, size = 1) {
    if (size < 1) { p.r(x, y - 3 - Math.round(Math.abs(Math.sin(time * 7 + x))), 2, 4, '#ffb347'); p.r(x, y - 2, 1, 2, '#fff3c0'); return; }
    const shape = [4, 6, 6, 5, 4, 3, 2, 1, 1], tall = shape.length + (time ? Math.round(Math.sin(time * 8 + x)) : 0);
    for (let i = 0; i < tall; i++) { const w = shape[Math.min(i, shape.length - 1)], d = Math.round(Math.sin(time * 10 + i * .7 + x) * i / 6); p.r(x - w / 2 + d, y - i, w, 1, i > 5 ? '#ff7a2a' : '#ff9d35'); if (w > 2) p.r(x - w / 2 + 1 + d, y - i, w - 2, 1, '#ffd35a'); if (w > 4) p.r(x - w / 2 + 2 + d, y - i, w - 4, 1, '#fff6cf'); }
    if (time) for (let i = 0; i < 2; i++) { const u = (time * .8 + i * .5 + x * .13) % 1; p.fade(1 - u, () => p.r(x + Math.sin(time * 3 + i * 4) * 4, y - 8 - u * 26, 1, 1, '#ffb347')); }
  }
  const burn = (p, lamps, time) => { for (const [kind, x, y] of lamps) if (kind === 'torch') flame(p, x, y + 4, time); else if (kind === 'candles') for (const [d, e] of [[-11, 1], [-1, -2], [9, 1]]) flame(p, x + d, y + e, time, .5); };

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
    shadow(p, cx, FRONT, wide); const sq = pose.squash || 1; p.g.save(); if (sq !== 1) { p.g.translate(cx, y); p.g.scale(1 / sq, sq); p.g.translate(-cx, -y); } p.put(sprite, cx, y + 1);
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
    p.g.restore();
    // The pail floats beside the broom, with a little magic round it.
    const bx = cx + wide + 13 + (pose.bx || 0), by = y - 2 + (pose.by || 0) + (pose.bob || 0);
    if (!pose.by) shadow(p, bx, FRONT, 9);
    for (let i = 0; i < 4; i++) { const a = time * 1.6 + i * 1.57; p.r(bx + Math.cos(a) * 13, by - 14 + Math.sin(a) * 9, 1, 1, i % 2 ? '#ffe08a' : '#b9a4ff'); }
    if (pose.tip) p.tipped(bx, by); else p.put(pose.full ? 'pail-full' : 'pail', bx, by);
    if (pose.full && !pose.tip) { p.r(bx - 2, by - 12, 5, 5, '#2b8be0'); p.r(bx - 1, by - 14, 3, 2, '#2b8be0'); p.r(bx, by - 15, 1, 1, '#2b8be0'); p.r(bx - 1, by - 11, 1, 2, '#d6f3ff'); }   // a drop on the side marks a full pail
  }

  // ── One lane ──────────────────────────────────────────────
  // v: {room, lane, before, after, event, outcome, t (0..1), time (seconds), contrast, aspect, scale}
  // The furniture is arranged to suit the width, so the game keeps one width for as long as a room is on screen.
  const widthFor = (room, aspect = 0) => Math.max(Math.max(3, ...room.lanes.map(l => l.tiles.length)) * TILE + 24, Math.min(620, Math.round(H * aspect / 2) * 2));
  function drawLane(canvas, v) {
    const W = v.W || widthFor(v.room, v.aspect), HH = Math.min(320, Math.max(H, Math.ceil(W / (v.aspect || 9)))), up = HH - H;   // a tall space gets a taller wall, so nothing is cropped
    const K = Math.min(fine ? 4 : 2, Math.max(2, Math.ceil((v.height || 320) / HH)));   // whole-number scaling, so every art pixel is the same size
    const art = canvas.art || (canvas.art = blank(W, HH)); art.width = W; art.height = HH;
    const g = art.getContext('2d'), p = pen(g), lane = v.room.lanes[v.lane], n = lane.tiles.length, L = LOOK[v.room.chapter], ox = Math.round((W - n * TILE) / 2), tx = i => ox + i * TILE;
    const a = v.before, b = v.after, e = v.event, t = e ? v.t : 1, moving = e && t < 1, time = v.time;
    g.translate(0, up);
    const bg = v.contrast ? null : background(v.room, v.lane, W, HH, ox), glow = [];
    if (v.contrast) p.r(0, -up, W, HH, '#000'); else burn(p, bg.lamps, time);
    // The lane: raised slabs, each with its number.
    p.r(ox - 2, FLOOR + 6, n * TILE + 4, 58, v.contrast ? '#fff' : OUT);
    for (let i = 0; i < n; i++) {
      const x = tx(i) + 1, w = TILE - 2; p.r(x, FLOOR + 8, w, 54, v.contrast ? '#1c1c1c' : L.tile[(i + v.lane) % 3]);
      if (!v.contrast) { p.fade(.35, () => { p.r(x, FLOOR + 8, w, 2, '#fff'); p.r(x, FLOOR + 8, 1, 54, '#fff'); }); p.fade(.3, () => { p.r(x, FLOOR + 57, w, 5, '#000'); p.r(x + w - 1, FLOOR + 8, 1, 54, '#000'); }); const k = random(i * 7 + v.lane * 13 + 3); for (let j = 0; j < 14; j++) p.fade(.13, () => p.r(x + 3 + k() * (w - 12), FLOOR + 13 + k() * 40, 2 + k() * 6, 1, k() < .6 ? '#000' : '#fff')); }
      p.text(i + 1, x + 2, FLOOR + 41, v.contrast ? '#fff' : '#33283c', 2);
    }
    for (const x of [ox - 8, ox + n * TILE + 2]) { p.r(x - 1, 76, 8, 80, OUT); p.r(x, 77, 6, 78, '#8a5733'); p.r(x, 77, 2, 78, '#b97c4a'); p.r(x + 5, 77, 1, 78, '#5d3820'); p.r(x - 2, 70, 10, 8, OUT); p.r(x - 1, 71, 8, 6, '#e8b04a'); p.r(x - 1, 71, 8, 2, '#ffe08a'); p.r(x, 100, 6, 3, '#3a2a35'); }

    // The master strides in on a spill; the apprentice cheers a win.
    if (v.outcome === 'spill' && t > .3 && e && e.type === 'spill') { const q = clamp((t - .3) / .7); glow.push([W - 32 + 64 * (1 - q), 84, 60, '255,190,120', .55]); shadow(p, W - 32 + 64 * (1 - q), 122, 15); if (q < 1) p.master(W - 32 + 64 * (1 - q), 123, Math.floor(q * 8) % 8, 1); else p.master(W - 32, 123, 0, 3); }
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
      if (e.type === 'move') { x = tx(me.at) + 34 + (now.at - me.at) * TILE * ease(t); y -= Math.round(Math.abs(Math.sin(t * Math.PI * 2)) * 11); pose.look = dir; pose.lean = t < .9 ? dir : 0; pose.squash = 1 + .1 * Math.sin(t * Math.PI * 4 - .6); }
      if (e.type === 'wall') { x += dir * 9 * Math.sin(Math.min(1, t * 1.6) * Math.PI); pose.look = dir; pose.lean = t < .3 ? dir : t < .6 ? -dir : 0; if (t < .3) pose.squash = 1.08; if (t > .25 && t < .75) pose.eyes = 'shut'; }
      if (e.type === 'fill') { pose.bx = -(48 - off) * reach; pose.by = -46 * reach; pose.full = t > .5; pose.look = -1; }
      if (pouring) { pose.bx = -(4 - off) * reach; pose.by = -62 * reach; pose.full = t < .5; pose.tip = t > .26 && t < .8; pose.look = 1; }
      if (['no-well', 'no-tub', 'empty', 'already-full'].includes(e.type)) x += Math.round(Math.sin(t * Math.PI * 5) * 2);
    }
    if (v.outcome === 'win' && t >= 1) pose.eyes = 'happy'; else if (v.outcome === 'spill' && t > .5) pose.eyes = 'wide'; else if (!moving && time % 5 > 4.85) pose.eyes = 'shut';
    if (moving && pouring && t > .3 && t < .8) { p.r(x + 23, 72, 5, 24, '#2b8be0'); p.r(x + 24, 72, 2, 24, '#d6f3ff'); }
    broom(p, lane.broom, x, y, pose, time);
    // Two arrows over a broom that hears left and right the other way round.
    if (lane.mirror) { const bx = Math.round(x) - 20, by = Math.round(y) - 96; p.r(bx - 1, by - 1, 24, 17, OUT); p.r(bx, by, 22, 15, '#6b2fa0'); p.r(bx, by, 22, 1, '#b98be0'); for (const [dy, d] of [[4, 1], [10, -1]]) { p.r(bx + 4, by + dy, 14, 1, '#fff'); for (let i = 0; i < 3; i++) p.r(d > 0 ? bx + 17 - i : bx + 4 + i, by + dy - i, 1, 1 + 2 * i, '#fff'); } }
    if (moving && e.type === 'fill' && t > .4 && t < .75) for (let i = 0; i < 6; i++) { const q = (t - .4) / .35; p.r(tx(now.at) + 21 + (i - 2.5) * 7 * q, 92 - Math.sin(q * Math.PI) * (9 + i % 2 * 5), 2, 2, '#8fd4ff'); }
    if (moving && e.type === 'move') for (const q of [.06, .52]) if (t > q && t < q + .28) p.fade(.5 * (1 - (t - q) / .28), () => { for (const s of [-1, 1]) p.disc(x + s * (14 + (t - q) * 40), FRONT, 4, 2, '#d8cfe0'); });
    if (moving && e.type === 'spill' && t > .42) for (let i = 0; i < 16; i++) { const q = (t - .42) / .58, d = (i - 7.5) * 6; p.r(x + 26 + d * q, 88 - Math.sin(q * Math.PI) * (20 + i % 4 * 9) + q * 44, 3, 3, i % 3 ? '#4db4ff' : '#d6f3ff'); }
    if (moving && e.type === 'wall' && t > .2 && t < .7) { const s = e.dir === 'left' ? -1 : 1; for (const [i, j] of [[0, 0], [6, -9], [6, 9], [11, 0]]) { p.r(x + s * (24 + i) - 2, 116 + j, 5, 1, '#ffe08a'); p.r(x + s * (24 + i), 114 + j, 1, 5, '#ffe08a'); } }
    if (moving && ['no-well', 'no-tub', 'empty', 'already-full'].includes(e.type)) { p.r(x - 34, 52, 20, 22, OUT); p.r(x - 33, 53, 18, 20, '#fff7de'); p.r(x - 20, 74, 5, 4, OUT); p.text('?', x - 29, 56, OUT, 2); }
    if (v.outcome === 'win' && t >= 1) for (let i = 0; i < 22; i++) { const q = random(i + 5), s = q() * W, u = (q() * 90 + time * (12 + q() * 16)) % 110, c = ['#ffe08a', '#7fe0a0', '#8fc4ff', '#ff9dbd'][i % 4]; p.r(s + Math.sin(time * 2 + i) * 3, 10 + u - up * q(), 2, 3, c); }
    else if (!v.contrast) for (let i = 0; i < 9; i++) { const m = time * (3 + i % 3 * 2) + i * 41; p.fade(.35 + .3 * Math.sin(time * 2 + i), () => p.r((i * 67 + 30 + Math.sin(time * .5 + i) * 8) % W, 100 - m % 90, 1, 1, '#ffd98a')); }

    // Each broom carries a little light of its own, and a finished room fills with gold.
    glow.push([x, 128, 58, lane.broom === 'bristle' ? '120,150,255' : '255,120,170', .2]);
    if (v.outcome === 'win') lane.tiles.forEach((tile, i) => { if (tile.tub) glow.push([tx(i) + 60, 84, 84, '255,200,90', .5 * clamp(v.since / .5) * (1 + .12 * Math.sin(time * 3 + i))]); });
    const flood = v.outcome === 'spill' ? 161 - 20 * ease(clamp((v.since - .5) / 1.3)) : undefined, hit = moving && e.type === 'spill' && t > .4 ? Math.sin(t * 60) * 2.4 * (1 - t) : 0;
    finish(canvas, art, { W, HH, K, up, time, far: bg && bg.far, lamps: bg ? bg.lamps : [], air: L.air, glow, water: v.contrast ? undefined : flood, shake: hit });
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
  // size: {W: width in art pixels, at: where the middle of the desk goes, height: the space in real pixels}
  let titleWall = null;
  function drawTitle(canvas, time, dry, { W = 320, at = 160, height = 720 } = {}) {
    const HH = 180, K = Math.min(fine ? 4 : 2, Math.max(2, Math.ceil(height / HH))), art = canvas.art || (canvas.art = blank(W, HH)); art.width = W; art.height = HH; const g = art.getContext('2d'), p = pen(g), key = W + ',' + at;
    if (!titleWall || titleWall.key !== key) {
      const wall = blank(W, HH), q = pen(wall.getContext('2d')); wallpaper(q, LOOK.bench, W, HH, random(8));
      const pane = blank(48, 56); moonWindow(pen(pane.getContext('2d')), 24, 3); q.g.drawImage(pane, at - 48, 10, 96, 104);
      for (const [name, x, y, hung] of [['bookshelf', -104, 106], ['clock', -64, 104], ['globe', 66, 106], ['stove', 106, 106], ['pots', 74, 12, true], ['bookshelf', 160, 106], ['telescope', 206, 106], ['bookshelf', 250, 106], ['herbs', -150, 12, true], ['barrel', -146, 106], ['crate', -178, 106]]) q.put(name, at + x, y, hung);
      titleWall = { key, far: twice(wall) };
    }
    const lamps = [['moon', at, 50], ['candles', at - 46, 87], ['candles', at + 46, 87], ['fire', at + 106, 70]], bob = i => Math.round(Math.sin(time * 2 + i) * 2);
    if (!dry) p.apprentice(at, 118 + Math.round(Math.sin(time * 3)));   // on a stool, to see over the desk
    p.put('desk', at - 26, 156); p.put('desk', at + 26, 156); p.put('candelabra', at - 46, 116); p.put('candelabra', at + 46, 116); p.put('book', at, 117); burn(p, lamps, time);
    // The spell book's magic
    for (let i = 0; i < 12; i++) { const u = (time * .22 + i / 12) % 1; p.fade((1 - u) * .9, () => p.r(at + Math.sin(i * 2.4 + time * .8) * (8 + u * 34), 108 - u * 70, 1 + i % 2, 1 + i % 2, i % 3 ? '#ffe08a' : '#b9a4ff')); }
    if (dry) { shadow(p, at - 24, 164, 14); p.apprentice(at - 24, 164, Math.floor(time * 3) % 4); shadow(p, at + 26, 164, 16); p.master(at + 26, 165, 0, 0); }
    g.save(); g.translate(0, dry ? 14 : 3); broom(p, 'bristle', at - 84, FRONT + bob(0), { full: !dry, look: 1, eyes: dry ? 'happy' : 'open', lean: !dry && Math.sin(time) > .6 ? 1 : 0 }, time); broom(p, 'twig', at + 74, FRONT + bob(2), { full: !dry, look: -1, eyes: dry ? 'happy' : 'open' }, time); g.restore();
    if (!dry) p.put('pail', at - 22, 171 + bob(1));
    finish(canvas, art, { W, HH, K, up: 0, time, far: titleWall.far, lamps, air: '#a598c4', fire: .3, glow: [[at, 122, 34, '255,225,150', .16]], water: dry ? undefined : 157 + Math.sin(time * 1.3) * .8 });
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
    if (word === 'loop') { p.disc(14, 17, 11, 11, '#f0bd4a'); p.disc(14, 17, 6, 6, '#2c1c4c'); p.r(14, 3, 14, 13, '#2c1c4c'); for (let i = 0; i < 9; i++) p.r(14 + i, i, 1, 18 - i * 2, '#ffe08a'); }
    if (word === 'lock') { p.r(8, 3, 14, 12, OUT); p.r(10, 1, 10, 4, OUT); p.r(10, 3, 10, 12, '#c9ced8'); p.r(13, 6, 4, 9, OUT); p.r(4, 14, 22, 15, OUT); p.r(5, 13, 20, 15, '#d19a3c'); p.r(5, 13, 20, 2, '#ffe29a'); p.r(5, 26, 20, 2, '#8a5a1c'); p.disc(15, 19, 2, 2, OUT); p.r(14, 20, 3, 5, OUT); }
    if (word === 'gap') { p.text('?', 9, 4, '#8a5a12', 3); }
    return icons[word] = art.toDataURL();
  }
  // How long one lane really takes to draw here, in milliseconds. Reading a pixel back makes sure it is finished.
  // (Counting frames would not do: browsers slow those down for reasons of their own.)
  function probe(room, state) {
    const c = document.createElement('canvas'), draw = n => { for (let i = 0; i < n; i++) drawLane(c, { room, lane: 0, before: state, after: state, event: null, outcome: null, since: 99, t: 1, time: 1 + i, aspect: 1.6, height: 400 }); c.getContext('2d').getImageData(0, 0, 1, 1); };
    draw(1); const at = performance.now(); draw(4); return (performance.now() - at) / 4;
  }
  window.BroomScene = { widthFor, drawLane, drawFace, drawTitle, icon, ready, probe, slow(on = true) { fine = !on; } };
})();
