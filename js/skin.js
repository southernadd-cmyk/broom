// The wood, brass and parchment of the buttons and panels: small pixel pictures, painted once and given
// to the style sheet as --tx-... (textures that repeat) and --fr-... (frames cut into nine).
(function () {
  'use strict';
  const OUT = '#0d0709';
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); return { c, r: (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); } }; };
  const random = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // Planks, 16 pixels high, with grain that joins up at the edges.
  function planks([base, light, dark, gap], seed) {
    const { c, r } = canvas(96, 48), q = random(seed); r(0, 0, 96, 48, base);
    for (let y = 0; y < 48; y += 16) {
      for (let i = 0; i < 26; i++) { const x = q() * 96, w = 8 + q() * 30, yy = y + 2 + Math.floor(q() * 13), col = q() < .5 ? light : dark; r(Math.floor(x), yy, Math.floor(w), 1, col); r(Math.floor(x) - 96, yy, Math.floor(w), 1, col); }
      r(0, y, 96, 1, light); r(0, y + 15, 96, 1, gap); const x = Math.floor(q() * 90); r(x, y, 1, 16, gap); r(x + 3, y + 4, 1, 1, gap); r(x + 3, y + 11, 1, 1, gap);
      const k = Math.floor(q() * 80) + 6; r(k, y + 6, 5, 3, dark); r(k + 1, y + 7, 3, 1, gap);
    }
    return c;
  }
  function speckle(base, marks, seed) {
    const { c, r } = canvas(64, 64), q = random(seed); r(0, 0, 64, 64, base);
    for (let i = 0; i < 150; i++) r(Math.floor(q() * 64), Math.floor(q() * 64), 1 + Math.floor(q() * 3), 1, marks[Math.floor(q() * marks.length)]);
    return c;
  }
  // A frame 24 pixels square: a dark edge, a metal strip lit from above, and a stud in each corner.
  function frame([hi, mid, lo], { stud = true, inner = OUT } = {}) {
    const { c, r } = canvas(24, 24);
    r(1, 0, 22, 1, OUT); r(1, 23, 22, 1, OUT); r(0, 1, 1, 22, OUT); r(23, 1, 1, 22, OUT);
    r(1, 1, 22, 1, hi); r(1, 2, 22, 1, mid); r(1, 1, 1, 21, hi); r(2, 2, 1, 20, mid); r(1, 21, 22, 1, mid); r(1, 22, 22, 1, lo); r(21, 2, 1, 20, mid); r(22, 2, 1, 21, lo);
    r(3, 3, 18, 1, inner); r(3, 20, 18, 1, inner); r(3, 3, 1, 18, inner); r(20, 3, 1, 18, inner);
    if (stud) for (const [x, y] of [[1, 1], [17, 1], [1, 17], [17, 17]]) { r(x, y, 6, 6, OUT); r(x, y, 5, 5, mid); r(x, y, 5, 1, hi); r(x, y, 1, 5, hi); r(x, y + 4, 5, 1, lo); r(x + 4, y, 1, 5, lo); r(x + 2, y + 2, 1, 1, OUT); }
    return c;
  }
  const BRASS = ['#ffe29a', '#d19a3c', '#7d5420'], IRON = ['#8d8794', '#5c5664', '#332e3a'], GOLD = ['#fff3bd', '#f0bd4a', '#a3701f'];
  function apply(root) {
    const set = (name, c) => root.style.setProperty(name, `url(${c.toDataURL()})`);
    set('--tx-wood', planks(['#5e3d2a', '#6d4a33', '#4f3222', '#33201a'], 7)); set('--tx-green', planks(['#1c5f45', '#257455', '#164d38', '#0d3326'], 11)); set('--tx-desk', planks(['#33211c', '#3d2922', '#2a1a17', '#170d0d'], 23));
    set('--tx-paper', speckle('#f2e4b8', ['#e9d8a6', '#f8eecb', '#dfcb94'], 5)); set('--tx-slate', speckle('#3d3138', ['#463942', '#352a31', '#4d3f49'], 9)); set('--tx-gold', planks(['#8a5a1c', '#a06d26', '#754a15', '#4b2e0c'], 31)); set('--tx-blue', planks(['#1f4475', '#2a5590', '#18375f', '#0e2340'], 41));
    set('--fr-brass', frame(BRASS)); set('--fr-gold', frame(GOLD)); set('--fr-iron', frame(IRON, { stud: false })); set('--fr-thin', frame(BRASS, { stud: false }));
  }
  window.BroomSkin = { apply };
})();
