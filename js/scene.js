// The pictures: original pixel art, drawn in code, with some furniture from the Pixor library (CC0). Nothing here changes the puzzle: drawLane is given
// the state before a step, the state after it, and how far the movement between them has got (0 to 1).
(function () {
  'use strict';
  const K = 6;                         // screen pixels per art pixel; the page then scales the canvas to fit
  const TILE = 48, PAD = 9, H = 88, FLOOR = 50;
  const OUT = '#170f12';
  const LOOK = {
    bench: { wall: '#3a2a2b', seam: '#2c1f22', beam: '#523a33', shelf: '#6b4a36', off: '#2f2b38', offSeam: '#25212d' },
    pantry: { wall: '#2b3638', seam: '#212a2d', beam: '#3f4c49', shelf: '#6b5236', off: '#2b2f38', offSeam: '#21252d' },
  };
  const BROOM = {
    bristle: { straw: '#e8b64c', dark: '#b27f2c', band: '#2f6fc4', wood: '#a8713d', woodDark: '#74492a', letter: 'B' },
    twig: { straw: '#d98a5a', dark: '#a1572f', band: '#b8325a', wood: '#c39a6b', woodDark: '#8a6540', letter: 'T' },
  };
  const FONT = {
    0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00110 01000 10000 11111',
    3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
    6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100',
    '/': '00001 00001 00010 00100 01000 10000 10000', B: '11110 10001 10001 11110 10001 10001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
    '?': '01110 10001 00001 00110 00100 00000 00100', '!': '00100 00100 00100 00100 00100 00000 00100',
  };
  // Furniture from the Pixor library (CC0), packed by tools/build_props.py: x, y, width, height.
  const PROPS = {
    'barrel': [0, 0, 30, 44],
    'crate': [30, 0, 26, 36],
    'bookshelf': [56, 0, 32, 46],
    'hanging-herbs': [88, 0, 44, 26],
    'hanging-pots': [132, 0, 44, 26],
    'spice-rack': [176, 0, 28, 21],
    'bucket': [204, 0, 22, 25],
    'range0': [226, 0, 34, 53],
    'range1': [260, 0, 34, 53],
    'range2': [294, 0, 34, 53],
    'range3': [328, 0, 34, 53],
    'range4': [362, 0, 34, 53],
    'range5': [396, 0, 34, 53],
  };
  const props = new Image(); let loaded = null;
  props.onload = () => { if (loaded) loaded(); }; props.src = 'assets/props.png';
  // x is the middle of the piece. It stands with its foot at y, or hangs with its top there.
  function prop(p, name, x, y, hang) { const [sx, sy, w, h] = PROPS[name]; if (props.naturalWidth) p.g.drawImage(props, sx, sy, w, h, Math.round(x - w / 2), hang ? y : y - h, w, h); }
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;

  function pen(g) {
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const disc = (cx, cy, rx, ry, c) => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y / (ry + .5)) ** 2)); r(cx - w, cy + y, w * 2 + 1, 1, c); } };
    const text = (s, x, y, c) => { [...String(s)].forEach((ch, i) => FONT[ch].split(' ').forEach((row, j) => [...row].forEach((v, k) => { if (v === '1') r(x + i * 6 + k, y + j, 1, 1, c); }))); };
    const glow = (cx, cy, rad, c) => { g.save(); g.globalAlpha = .07; for (let i = rad; i > 0; i -= 4) disc(cx, cy, i, i, c); g.restore(); };
    return { g, r, disc, text, glow };
  }

  // ── The workshop ──────────────────────────────────────────
  function candle(p, x, y, time) {
    const f = Math.floor(time * 6) % 3;
    p.glow(x + 1, y - 3, 16, '#ffb347');
    p.r(x - 2, y + 7, 7, 2, '#8a6a3a'); p.r(x, y, 3, 7, '#efe3c0'); p.r(x + 2, y + 1, 1, 6, '#c9b98f');
    p.r(x, y - 4, 3, 4, '#ff9d2e'); p.r(x + 1, y - 6 + (f === 1 ? 1 : 0), 1, 5, '#ffe9a0');
  }
  function shelf(p, x, y, w, L, seed) {
    p.r(x, y, w, 2, L.shelf); p.r(x, y + 2, w, 1, OUT); p.r(x + 2, y + 3, 2, 3, L.shelf); p.r(x + w - 4, y + 3, 2, 3, L.shelf);
    const books = ['#6b2f3a', '#2f5a5a', '#7a6233', '#3e3f73', '#5a3a5f'], jars = ['#4b8f7a', '#8f5a7f', '#a08a3a'];
    let at = x + 2, n = seed;
    while (at < x + w - 6) {
      n = (n * 7 + 3) % 31;
      if (n % 4 === 0) { p.r(at, y - 6, 5, 6, '#54696d'); p.r(at + 1, y - 4, 3, 3, jars[n % 3]); p.r(at + 1, y - 7, 3, 1, '#9a7a4a'); at += 6; }
      else { const h = 6 + n % 4; p.r(at, y - h, 3, h, books[n % 5]); p.r(at, y - h + 2, 3, 1, '#a98f57'); at += 3; if (n % 5 === 1) at += 2; }
    }
  }
  function moonWindow(p, x, y) {
    p.r(x - 2, y - 2, 28, 27, OUT); p.r(x - 1, y - 1, 26, 25, '#57402f'); p.r(x + 1, y + 1, 22, 21, '#1d2c4d'); p.r(x + 1, y + 14, 22, 8, '#26395f');
    p.disc(x + 15, y + 8, 5, 5, '#e9e4c4'); p.r(x + 13, y + 6, 2, 2, '#cfc79f'); p.r(x + 5, y + 5, 1, 1, '#cdd8f0'); p.r(x + 8, y + 14, 1, 1, '#cdd8f0');
    p.r(x + 11, y + 1, 1, 21, '#57402f'); p.r(x + 1, y + 11, 22, 1, '#57402f');
  }
  function well(p, x) {
    p.r(x + 9, 17, 3, 1, OUT);
    for (let i = 0; i < 8; i++) { p.r(x + 9 - i - 1, 18 + i, 5 + i * 2, 1, OUT); p.r(x + 9 - i, 18 + i, 3 + i * 2, 1, i % 3 === 2 ? '#7d4338' : '#a55a48'); }
    p.r(x + 1, 26, 19, 1, OUT);
    for (const q of [2, 16]) { p.r(x + q - 1, 27, 4, 20, OUT); p.r(x + q, 27, 2, 20, '#94673f'); }
    p.r(x + 5, 29, 10, 2, '#94673f'); p.r(x + 9, 31, 1, 11, '#d8c79a');
    p.r(x - 1, 44, 23, 18, OUT); p.r(x, 45, 21, 16, '#8b919e');
    p.r(x + 2, 45, 17, 5, '#10202f'); p.r(x + 3, 47, 15, 3, '#3f9fe0'); p.r(x + 5, 48, 5, 1, '#c3ecff');
    for (const [a, b, w] of [[1, 52, 7], [9, 52, 6], [16, 52, 4], [1, 57, 4], [6, 57, 7], [14, 57, 6]]) { p.r(x + a, b, w, 4, '#a9afbb'); p.r(x + a, b + 3, w, 1, '#6a707d'); }
  }
  const TUB_H = 18;
  // level: buckets of water, which may be part way between two while water is pouring in.
  function tub(p, x, level, needs, over) {
    const full = level >= needs;
    p.r(x, 37, 21, 25, OUT); p.r(x + 1, 38, 19, 22, '#b9683a'); p.r(x + 1, 38, 2, 22, '#e39a63'); p.r(x + 18, 38, 2, 22, '#8a4527');
    p.r(x + 3, 40, 15, TUB_H, '#22171a');
    const h = Math.round(TUB_H * clamp(level / needs));
    if (h) { p.r(x + 3, 40 + TUB_H - h, 15, h, '#2f8fd8'); p.r(x + 3, 40 + TUB_H - h, 15, 2, '#b9e8ff'); }
    for (let i = 1; i < needs; i++) { const y = 40 + TUB_H - Math.round(TUB_H * i / needs); for (let k = 0; k < 15; k += 4) p.r(x + 3 + k, y, 2, 1, '#ffe9a0'); }
    p.r(x - 1, 36, 23, 3, OUT); p.r(x, 36, 21, 2, '#f0b27a'); p.r(x + 2, 60, 4, 3, OUT); p.r(x + 15, 60, 4, 3, OUT);
    // The number plate. A full tub gets a light plate and a tick as well as the number.
    const shown = Math.floor(level + .001);
    p.r(x - 1, 21, 23, 12, OUT); p.r(x, 22, 21, 10, full ? '#ffe08a' : '#3a2f3a'); p.text(shown + '/' + needs, x + 2, 23.5, full ? '#22171a' : '#ffffff');
    if (full && !over) { p.disc(x + 10, 14, 6, 6, OUT); p.disc(x + 10, 14, 5, 5, '#3f9a55'); [[7, 14], [8, 15], [9, 16], [10, 15], [11, 14], [12, 13], [13, 12]].forEach(([a, b]) => p.r(x + a, b, 1, 2, '#fff')); }
    if (over) { p.r(x + 1, 36, 19, 2, '#8fd4ff'); for (const [a, l] of [[1, 18], [5, 10], [12, 14], [18, 20]]) { p.r(x + a, 38, 2, l, '#5bb4ee'); p.r(x + a, 38 + l, 3, 1, '#b9e8ff'); } }
  }
  function bucket(p, x, y, full, tip = 0) {
    if (tip) { p.r(x - 1, y - 1, 11, 12, OUT); p.r(x, y, 9, 10, '#9aa2b1'); p.r(x + 7, y + 1, 2, 8, full ? '#3f9fe0' : '#22171a'); p.r(x + 1, y + 2, 1, 6, '#d5dae3'); return; }
    p.r(x, y - 4, 1, 4, '#cfd4de'); p.r(x + 10, y - 4, 1, 4, '#cfd4de'); p.r(x + 1, y - 5, 9, 1, '#cfd4de');
    p.r(x - 1, y - 1, 13, 5, OUT); p.r(x, y + 4, 11, 7, OUT); p.r(x + 1, y + 10, 9, 1, OUT);
    p.r(x, y, 11, 3, full ? '#3f9fe0' : '#22171a'); p.r(x + 1, y + 3, 9, 7, '#9aa2b1'); p.r(x + 2, y + 4, 1, 5, '#d5dae3'); p.r(x + 8, y + 3, 2, 7, '#6e7686');
    if (full) { p.r(x + 1, y - 2, 9, 2, '#3f9fe0'); p.r(x + 2, y - 2, 4, 1, '#dff5ff'); p.r(x + 4, y + 5, 3, 3, '#dff5ff'); p.r(x + 5, y + 4, 1, 1, '#dff5ff'); }   // a drop on the side marks a full bucket
  }

  // The brooms. cx is the middle of the handle, y the floor under the bristles.
  function broom(p, kind, cx, y, pose) {
    const c = BROOM[kind], top = kind === 'bristle' ? y - 60 : y - 46, line = (x, yy, w, h) => { p.r(x - 1, yy - 1, w + 2, h + 2, OUT); }, wood = (x, yy, h) => { p.r(x, yy, 3, h, c.wood); p.r(x + 2, yy, 1, h, c.woodDark); };
    p.g.save(); p.g.globalAlpha = .35; p.disc(cx, y + 1, 12, 2, '#000'); p.g.restore();
    // Bristle's handle is tall and crooked; Twig's is short, with a leaf and a ribbon.
    const parts = kind === 'bristle' ? [[-3, top, 8], [-1, top + 7, 11], [-4, top + 17, 11], [-1, top + 27, 11]] : [[-1, top + 4, 24]];
    for (const [dx, yy, h] of parts) line(cx + dx, yy, 3, h);
    for (const [dx, yy, h] of parts) wood(cx + dx, yy, h);
    if (kind === 'twig') { p.r(cx + 1, top - 1, 7, 5, OUT); p.r(cx + 2, top, 5, 3, '#6fae52'); p.r(cx + 3, top + 1, 3, 1, '#a5d67f'); }
    else { p.r(cx - 8, top - 1, 6, 5, OUT); p.r(cx - 7, top, 5, 3, c.wood); }
    // Arms: one on the hip, one for the bucket.
    const bx = cx + 10 + (pose.bx || 0), by = y - 15 + (pose.by || 0);
    p.r(cx - 10, y - 21, 5, 2, OUT); p.r(cx - 11, y - 20, 2, 5, OUT); p.r(cx - 10, y - 16, 5, 2, OUT);
    // Bristles, widening to the floor.
    for (let i = 0; i < 17; i++) { const w = 6 + Math.floor(i * .42); p.r(cx - w, y - 17 + i, w * 2 + 1, 1, OUT); p.r(cx - w + 1, y - 17 + i, w * 2 - 1, 1, c.straw); }
    for (let i = -10; i <= 10; i += 4) { const lean = i / 14; for (let k = 4; k < 16; k++) if (Math.abs(i) < 5 + k * .42) p.r(cx + i * .7 + lean * k * .4, y - 17 + k, 1, 1, c.dark); }
    p.r(cx - 12, y, 25, 1, OUT);
    for (let i = -11; i < 12; i += 5) p.r(cx + i, y, 2, 1, c.dark);
    // The band, with its letter.
    p.r(cx - 7, y - 28, 15, 12, OUT); p.r(cx - 6, y - 27, 13, 10, c.band); p.text(c.letter, cx - 2, y - 25.5, '#ffffff');
    if (kind === 'twig') { p.r(cx - 13, y - 29, 7, 8, OUT); p.r(cx - 12, y - 28, 5, 2, '#ff7a9e'); p.r(cx - 12, y - 24, 5, 2, '#ff7a9e'); p.r(cx - 10, y - 26, 4, 2, '#ff7a9e'); }
    // Face
    const eye = pose.eyes || 'open';
    for (const ex of [cx - 5, cx + 2]) {
      if (eye === 'shut') p.r(ex, y - 9, 4, 1, OUT);
      else if (eye === 'happy') { p.r(ex, y - 9, 1, 1, OUT); p.r(ex + 1, y - 10, 2, 1, OUT); p.r(ex + 3, y - 9, 1, 1, OUT); }
      else { p.r(ex, y - 12, 4, 5, OUT); p.r(ex, y - 11, 4, 3, '#fff'); p.r(ex + 1 + (pose.look || 0), y - 11 + (eye === 'wide' ? 1 : 0), 2, eye === 'wide' ? 1 : 3, OUT); }
    }
    if (eye === 'wide') p.r(cx - 1, y - 6, 3, 3, OUT); else p.r(cx - 1, y - 5, 3, 1, OUT);
    // The bucket arm goes to wherever the bucket is.
    const hx = bx + 1, hy = by - 4, sx = cx + 6, sy = y - 20, n = Math.max(Math.abs(hx - sx), Math.abs(hy - sy), 1);
    for (let i = 0; i <= n; i++) p.r(sx + (hx - sx) * i / n, sy + (hy - sy) * i / n, 2, 2, OUT);
    bucket(p, bx, by, pose.full, pose.tip);
  }

  // ── One lane ──────────────────────────────────────────────
  // v: {room, lane, before, after, event, outcome, t (0..1), time (seconds), contrast}
  const columns = room => Math.max(3, ...room.lanes.map(l => l.tiles.length));
  function drawLane(canvas, v) {
    const cols = columns(v.room), W = Math.max(cols * TILE + PAD * 2, Math.min(320, Math.round(H * (v.aspect || 0) / 2) * 2)), g = canvas.getContext('2d');
    if (canvas.width !== W * K || canvas.height !== H * K) { canvas.width = W * K; canvas.height = H * K; }
    g.setTransform(K, 0, 0, K, 0, 0); g.imageSmoothingEnabled = false;
    const p = pen(g), lane = v.room.lanes[v.lane], n = lane.tiles.length, L = LOOK[v.room.chapter] || LOOK.bench, ox = (W - n * TILE) / 2, tx = i => ox + i * TILE;
    const a = v.before, b = v.after, e = v.event, t = e ? v.t : 1, moving = e && t < 1;
    // Wall
    if (v.contrast) p.r(0, 0, W, H, '#000');
    else {
      p.r(0, 0, W, FLOOR, L.wall); for (let x = 5 + v.lane * 4; x < W; x += 13) p.r(x, 0, 1, FLOOR, L.seam);
      p.r(0, 0, W, 4, L.beam); p.r(0, 4, W, 1, OUT);
      g.save(); g.globalAlpha = .8;
      const side = ox - 6, free = tx(lane.tiles.findIndex(t => !t.well && !t.tub)) + 24, pantry = v.room.chapter === 'pantry', roomy = side >= 34;   // side: the space each side of the lane
      if (roomy) { if (v.lane === 0) moonWindow(p, Math.round(W - side / 2) - 12, 11); else prop(p, 'spice-rack', side / 2, 14, true); }
      else if (free > ox) { if (pantry) prop(p, v.lane ? 'hanging-herbs' : 'hanging-pots', free, 5, true); else if (v.lane) shelf(p, free - 18, 28, 34, L, 11); else moonWindow(p, free - 12, 11); }
      if (side >= 100) { shelf(p, W - 34, 30, 30, L, 5); prop(p, 'spice-rack', 18, 9, true); }
      g.restore();
      p.r(0, FLOOR, W, H - FLOOR, L.off); for (let y = FLOOR + 9; y < H; y += 10) p.r(0, y, W, 1, L.offSeam); for (let x = 8; x < W; x += 22) for (let y = FLOOR; y < H; y += 20) { p.r(x, y, 1, 9, L.offSeam); p.r(x + 11, y + 10, 1, 9, L.offSeam); }
      p.r(0, FLOOR, W, 1, OUT);
      if (side >= 14 && !roomy) candle(p, ox - 13, 40, v.time);
      g.save(); g.globalAlpha = .82;
      if (roomy) {
        if (v.lane === 0) { prop(p, 'range' + Math.floor(v.time * 5) % 6, side / 2, 66); prop(p, 'crate', W - side / 2, 76); }
        else { prop(p, 'barrel', side / 2, 78); prop(p, 'bookshelf', W - side / 2, 62); }
      }
      if (side >= 100) { prop(p, 'barrel', 18, 76); prop(p, 'barrel', W - 20, 80); candle(p, W - side / 2, 34, v.time + .3); }
      g.restore();
    }
    // The lane's own flagstones, lighter than the rest of the floor, each with its number.
    p.r(ox - 1, FLOOR + 3, n * TILE + 2, 35, v.contrast ? '#fff' : OUT);
    for (let i = 0; i < n; i++) {
      p.r(tx(i) + 1, FLOOR + 4, TILE - 2, 32, v.contrast ? '#1c1c1c' : i % 2 ? '#7a7488' : '#857f94');
      if (!v.contrast) { p.r(tx(i) + 1, FLOOR + 4, TILE - 2, 1, '#a39db3'); p.r(tx(i) + 1, FLOOR + 34, TILE - 2, 2, '#565064'); p.r(tx(i) + 30, FLOOR + 27, 6, 1, '#6a6478'); p.r(tx(i) + 38, FLOOR + 17, 5, 1, '#6a6478'); }
      p.text(i + 1, tx(i) + 3, FLOOR + 26, v.contrast ? '#fff' : '#2b2533');
    }
    // Posts mark both ends of the lane.
    for (const x of [ox - 5, ox + n * TILE + 1]) { p.r(x - 1, 44, 6, 42, OUT); p.r(x, 45, 4, 40, '#8a5f3b'); p.r(x + 3, 45, 1, 40, '#5f3f27'); p.r(x - 1, 42, 6, 4, OUT); p.r(x, 43, 4, 2, '#e0b04a'); }

    // Fixtures
    const pouring = e && (e.type === 'pour' || e.type === 'spill');
    lane.tiles.forEach((tile, i) => {
      if (tile.well) well(p, tx(i) + 2);
      if (!tile.tub) return;
      const from = a.brooms[v.lane].fill[i], to = b.brooms[v.lane].fill[i];
      const spilled = v.outcome === 'spill' && e && e.type === 'spill' && e.tile === i && t > .5;
      tub(p, tx(i) + 25, from + (to - from) * clamp((t - .35) / .45), tile.tub, spilled);
      if (spilled) { const s = Math.round(clamp((t - .5) * 2) * 23); p.disc(tx(i) + 34, 79, s, 4, '#3f9fe0'); p.disc(tx(i) + 32, 78, Math.max(1, s - 6), 1, '#b9e8ff'); }
    });

    // The broom and its bucket
    const me = a.brooms[v.lane], now = b.brooms[v.lane], pose = { full: now.full, eyes: 'open' };
    let x = tx(now.at) + 22, y = 82;
    if (moving) {
      const reach = clamp(Math.min(t / .3, (1 - t) / .25));
      if (e.type === 'move') { x = tx(me.at) + 22 + (now.at - me.at) * TILE * ease(t); y -= Math.round(Math.sin(t * Math.PI) * 8); pose.look = e.dir === 'left' ? -1 : 1; }
      if (e.type === 'wall') { x += (e.dir === 'left' ? -5 : 5) * Math.sin(Math.min(1, t * 1.6) * Math.PI); pose.look = e.dir === 'left' ? -1 : 1; if (t > .25 && t < .7) pose.eyes = 'shut'; }
      if (e.type === 'fill') { pose.bx = -25 * ease(reach); pose.by = -23 * ease(reach); pose.full = t > .5; pose.look = -1; }
      if (pouring) { pose.bx = -2 * ease(reach); pose.by = -39 * ease(reach); pose.full = t < .5; pose.tip = t > .28 && t < .8 ? 1 : 0; }
      if (['no-well', 'no-tub', 'empty', 'already-full'].includes(e.type)) x += Math.round(Math.sin(t * Math.PI * 5) * 1.4);
    }
    if (v.outcome === 'win' && t >= 1) pose.eyes = 'happy';
    else if (v.outcome === 'spill' && t > .5) pose.eyes = 'wide';
    else if (!moving && v.time % 5 > 4.85) pose.eyes = 'shut';
    broom(p, lane.broom, x, y, pose);
    if (moving && pouring && t > .3 && t < .8) { p.r(x + 16, 40, 3, 16, '#3f9fe0'); p.r(x + 17, 40, 1, 16, '#dff5ff'); }
    if (moving && e.type === 'spill' && t > .45) for (let i = 0; i < 9; i++) { const q = (t - .45) / .55, d = (i - 4) * 5; p.r(x + 14 + d * q, 34 - Math.sin(q * Math.PI) * (12 + i % 3 * 5) + q * 26, 2, 2, '#8fd4ff'); }
    if (moving && e.type === 'wall' && t > .2 && t < .7) { const sx = e.dir === 'left' ? x - 14 : x + 14; for (const [i, j] of [[0, -46], [3, -50], [-3, -50]]) p.r(sx + i, y + j + 4, 2, 2, '#ffe08a'); }
    if (moving && ['no-well', 'no-tub', 'empty', 'already-full'].includes(e.type)) { p.r(x - 19, 23, 11, 13, OUT); p.r(x - 18, 24, 9, 11, '#fff7de'); p.text('?', x - 16, 26, OUT); }
    if (v.outcome === 'win' && t >= 1) for (let i = 0; i < 12; i++) { const s = (i * 37 + 11) % W, u = 8 + (i * 23) % 34, on = Math.floor(v.time * 3 + i) % 3; p.r(s, u, 1, 1, '#ffe08a'); if (on) { p.r(s - 1, u, 3, 1, '#ffe08a'); p.r(s, u - 1, 1, 3, '#ffe08a'); } }
    else if (!v.contrast) for (let i = 0; i < 5; i++) { const m = v.time * (2 + i % 3) + i * 41; g.save(); g.globalAlpha = .55; p.r((i * 53 + 20 + Math.sin(v.time * .5 + i) * 5) % W, 46 - m % 40, 1, 1, '#ffd98a'); g.restore(); }
  }

  // ── The people: drawn 40 wide and 40 high ─────────────────
  function apprentice(p, x, y, mood) {
    const r = (a, b, w, h, c) => p.r(x + a, y + b, w, h, c), skin = '#d99a6c', shade = '#b87a50', hair = '#4a2a1e';
    p.g.save(); p.g.beginPath(); p.g.rect(x, y - 2, 40, 42); p.g.clip(); p.disc(x + 20, y + 40, 17, 11, OUT);
    p.disc(x + 20, y + 41, 16, 11, '#3f7a5c'); r(17, 30, 7, 10, '#2f5e47'); r(18, 31, 5, 2, '#e0b04a');
    p.disc(x + 20, y + 18, 13, 14, OUT); p.disc(x + 7, y + 20, 2, 3, OUT); p.disc(x + 33, y + 20, 2, 3, OUT); p.disc(x + 8, y + 20, 1, 2, skin); p.disc(x + 32, y + 20, 1, 2, skin);
    p.disc(x + 20, y + 18, 12, 13, skin); r(12, 28, 17, 2, shade);
    // Hair that has clearly met a spell or two
    p.disc(x + 20, y + 8, 14, 6, OUT); p.disc(x + 20, y + 8, 13, 5, hair); for (const [a, b, h] of [[8, 9, 7], [12, 9, 5], [18, 10, 4], [24, 9, 5], [29, 9, 7]]) r(a, b, 4, h, hair);
    for (const [a, b] of [[10, 0], [19, -1], [27, 0]]) { r(a - 1, b, 5, 6, OUT); r(a, b + 1, 3, 6, hair); } r(14, 5, 6, 1, '#7a4a33');
    const w = mood === 'shocked';
    if (mood === 'happy') for (const a of [12, 23]) { r(a, 19, 1, 2, OUT); r(a + 1, 18, 3, 1, OUT); r(a + 4, 19, 1, 2, OUT); }
    else for (const a of [12, 23]) { r(a, 16, 6, w ? 8 : 7, OUT); r(a + 1, 17, 4, w ? 6 : 5, '#fff'); r(a + 2, w ? 19 : 18, 2, w ? 2 : 3, OUT); }
    if (mood === 'worried') { r(12, 14, 3, 1, hair); r(15, 13, 3, 1, hair); r(23, 13, 3, 1, hair); r(26, 14, 3, 1, hair); r(31, 12, 2, 3, '#8fd4ff'); r(17, 27, 2, 1, OUT); r(19, 26, 3, 1, OUT); r(22, 27, 2, 1, OUT); }
    if (mood === 'happy') { r(15, 24, 11, 1, OUT); r(16, 25, 9, 3, OUT); r(17, 25, 7, 1, '#fff'); r(18, 27, 5, 1, '#c9566a'); r(10, 23, 3, 2, '#e0835f'); r(28, 23, 3, 2, '#e0835f'); }
    if (w) { r(17, 25, 7, 5, OUT); r(18, 27, 5, 2, '#c9566a'); r(12, 13, 5, 1, hair); r(24, 13, 5, 1, hair); }
    r(19, 22, 3, 1, shade); p.g.restore();
  }
  function wizard(p, x, y, mood) {
    const r = (a, b, w, h, c) => p.r(x + a, y + b, w, h, c), cross = mood === 'cross';
    p.g.save(); p.g.beginPath(); p.g.rect(x, y, 40, 40); p.g.clip();
    p.disc(x + 20, y + 42, 18, 12, OUT); p.disc(x + 20, y + 42, 17, 11, '#5a3d86'); p.disc(x + 20, y + 21, 12, 11, OUT); p.disc(x + 20, y + 21, 11, 10, '#e9b793');
    // Beard and moustache
    for (let i = 0; i < 17; i++) { const w = 12 - Math.floor(i * .62); r(20 - w, 24 + i, w * 2 + 1, 1, OUT); r(21 - w, 24 + i, w * 2 - 1, 1, '#eef0f2'); } for (const [a, b, h] of [[14, 29, 6], [19, 31, 8], [24, 29, 6]]) r(a, b, 1, h, '#b9c0c9');
    // Hat
    for (let i = 0; i < 13; i++) { const w = 1 + Math.floor(i * .75), s = Math.floor((12 - i) * .5); r(19 - w + s, i, w * 2 + 2, 1, OUT); r(20 - w + s, i, w * 2, 1, '#5a3d86'); }
    r(4, 13, 33, 4, OUT); r(5, 13, 31, 3, '#7452a8'); r(18, 6, 5, 1, '#ffe08a'); r(20, 4, 1, 5, '#ffe08a'); r(19, 7, 3, 1, '#ffe08a');
    for (const a of [12, 23]) { if (cross) { r(a, 20, 6, 3, OUT); r(a + 1, 21, 4, 1, '#fff'); r(a + 2, 21, 2, 1, OUT); } else { r(a, 21, 1, 1, OUT); r(a + 1, 20, 4, 1, OUT); r(a + 5, 21, 1, 1, OUT); } }
    if (cross) { r(11, 17, 4, 2, '#fff'); r(14, 18, 5, 2, '#fff'); r(23, 18, 5, 2, '#fff'); r(27, 17, 4, 2, '#fff'); r(17, 29, 8, 1, OUT); r(16, 30, 1, 1, OUT); r(25, 30, 1, 1, OUT); r(9, 23, 3, 2, '#d97a63'); r(30, 23, 3, 2, '#d97a63'); }
    else { r(11, 17, 7, 2, '#fff'); r(23, 17, 7, 2, '#fff'); r(16, 28, 1, 1, OUT); r(17, 29, 8, 1, OUT); r(25, 28, 1, 1, OUT); }
    r(19, 22, 4, 4, '#d69b76'); p.g.restore();
  }
  function drawFace(canvas, who, mood) {
    const k = 4; canvas.width = 44 * k; canvas.height = 42 * k; const g = canvas.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
    const p = pen(g); p.r(0, 0, 44, 42, who === 'wizard' ? '#3a2433' : '#27384a'); p.glow(22, 20, 20, who === 'wizard' ? '#ff9d6e' : '#ffcf7a');
    (who === 'wizard' ? wizard : apprentice)(p, 2, 2, mood);
  }

  // ── The title picture, also used for the hub's cover ──────
  function drawTitle(canvas, time, who = 'apprentice', mood = 'shocked') {
    const W = 144, HH = 90; canvas.width = W * K; canvas.height = HH * K; const g = canvas.getContext('2d'); g.setTransform(K, 0, 0, K, 0, 0);
    const p = pen(g), L = LOOK.bench; g.imageSmoothingEnabled = false;
    p.r(0, 0, W, HH, L.wall); for (let x = 5; x < W; x += 13) p.r(x, 0, 1, HH, L.seam); p.r(0, 0, W, 5, L.beam); p.r(0, 5, W, 1, OUT);
    // A big moonlit window behind the apprentice
    p.r(45, 9, 54, 46, OUT); p.r(46, 10, 52, 44, '#57402f'); p.r(48, 12, 48, 40, '#1d2c4d'); p.r(48, 36, 48, 16, '#26395f'); p.disc(84, 22, 7, 7, '#e9e4c4'); p.r(81, 19, 3, 3, '#cfc79f'); p.r(86, 25, 2, 2, '#cfc79f');
    for (const [a, b] of [[53, 16], [62, 21], [57, 30], [72, 15], [91, 33]]) p.r(a, b, 1, 1, '#dfe8ff'); p.r(71, 12, 2, 40, '#57402f'); p.r(48, 30, 48, 2, '#57402f');
    shelf(p, 4, 22, 36, L, 5); shelf(p, 104, 22, 36, L, 12); candle(p, 40, 40, time); candle(p, 101, 40, time + .4);
    // The bench
    if (who === 'wizard') wizard(p, 52, 24, mood); else apprentice(p, 52, 24, mood);
    p.r(38, 62, 68, 5, OUT); p.r(39, 63, 66, 3, '#94673f'); p.r(42, 67, 5, 23, OUT); p.r(97, 67, 5, 23, OUT); p.r(43, 67, 3, 23, '#74492a'); p.r(98, 67, 3, 23, '#74492a');
    // The spell book
    p.r(54, 56, 25, 6, OUT); p.r(55, 56, 11, 5, '#eadfb6'); p.r(67, 56, 11, 5, '#eadfb6'); for (const a of [57, 69]) { p.r(a, 57, 7, 1, '#8a7a55'); p.r(a, 59, 5, 1, '#8a7a55'); }
    const bob = i => Math.round(Math.sin(time * 2 + i) * 1.4), wet = who !== 'wizard';
    broom(p, 'bristle', 21, 82 + bob(0), { full: true, look: 1, eyes: 'open' }); broom(p, 'twig', 116, 82 + bob(2), { full: true, look: -1, eyes: 'open' });
    // The flood
    if (wet) { prop(p, 'bucket', 71, 87 + bob(1)); p.g.save(); p.g.globalAlpha = .82; p.r(0, 78, W, 12, '#2f8fd8'); p.g.restore(); for (let x = 0; x < W; x += 12) { const d = Math.round(time * 3) % 12; p.r(x + d - 6, 78, 7, 1, '#dff5ff'); p.r(x - d + 4, 83, 5, 1, '#8fd4ff'); p.r(x + d - 2, 87, 4, 1, '#8fd4ff'); } }
    else { p.r(0, 84, W, 6, L.off); p.r(0, 84, W, 1, OUT); }
  }

  // ── The pictures on the spell cards ───────────────────────
  const icons = {};
  function icon(word) {
    if (icons[word]) return icons[word];
    const c = document.createElement('canvas'); c.width = c.height = 80; const g = c.getContext('2d'); g.setTransform(4, 0, 0, 4, 0, 0); const p = pen(g), ink = '#22171a';
    if (word === 'fetch') { bucket(p, 4, 9, true); }
    if (word === 'pour') { bucket(p, 2, 3, true, 1); p.r(11, 6, 5, 2, '#3f9fe0'); p.r(14, 8, 3, 6, '#3f9fe0'); p.r(9, 16, 11, 3, OUT); p.r(10, 15, 9, 2, '#2f8fd8'); }
    if (word === 'left' || word === 'right') { const q = (x, y, w, h, col) => p.r(word === 'left' ? 20 - x - w : x, y, w, h, col); q(2, 7, 10, 6, ink); for (let i = 0; i < 8; i++) q(10 + i, 2 + i, 1, 16 - i * 2, ink); q(3, 8, 8, 4, '#4f8f5a'); for (let i = 0; i < 6; i++) q(11 + i, 4 + i, 1, 12 - i * 2, '#4f8f5a'); }
    if (word === 'stop') { for (let i = 0; i < 18; i++) { const w = i < 5 ? 4 + i : i > 12 ? 4 + 17 - i : 9; p.r(10 - w, 1 + i, w * 2, 1, ink); if (i && i < 17) p.r(11 - w, 1 + i, w * 2 - 2, 1, '#b8323a'); } p.r(5, 8, 10, 4, '#fff'); }
    return icons[word] = c.toDataURL();
  }

  window.BroomScene = { drawLane, drawFace, drawTitle, icon, onReady(f) { loaded = f; if (props.naturalWidth) f(); } };
})();
