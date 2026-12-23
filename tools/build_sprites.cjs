// Renders assets/sprites.png and js/sprites.js from 3D models in the Pixor library (CC0 1.0).
// node tools/build_sprites.cjs <folder of .glb files> <folder whose node_modules has three> [folder whose node_modules has playwright]
// Models: https://pixor.art/library/files/<name>/pixor-library-<name>.glb, saved as <name>.glb.
// The brooms, pails and tubs are reshaped and recoloured here; their faces and water are drawn by js/scene.js.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), { createRequire } = require('module');
const [glb, three] = process.argv.slice(2, 4).map(p => path.resolve(p));
const { chromium } = createRequire(path.resolve(process.argv[4] || path.join(__dirname, '../../switch'), 'x.js'))('playwright');

const straw = { wide: 1.9 }, B = { ...straw, paint: { Straw: '#e9b840', Rope: '#2f6fc4', Wood: '#8f5a30' } }, T = { ...straw, wide: 1.75, paint: { Straw: '#dd8450', Rope: '#c4305f', Wood: '#c79c68' } };
const pail = { pitch: 26, paint: { Galvanised: '#aeb9c8', Iron: '#5d6678' } }, tub = { hide: 'handle', wide: 1.3, pitch: 20, paint: { Wood: '#b5653a', 'Light wood': '#d98a55', 'Dark iron': '#e8b04a' } };
const LIST = [   // name, model, height in pixels, options
  ['bristle', 'broom', 100, B], ['bristle-l', 'broom', 100, { ...B, roll: 11 }], ['bristle-r', 'broom', 100, { ...B, roll: -11 }],
  ['twig', 'broom', 78, T], ['twig-l', 'broom', 78, { ...T, roll: 11 }], ['twig-r', 'broom', 78, { ...T, roll: -11 }],
  ['pail', 'bucket-metal', 29, pail], ['pail-full', 'bucket-metal', 29, { ...pail, water: true }], ['pail-tip', 'bucket-metal', 29, { ...pail, roll: 62 }],
  ['well', 'well', 74, { pitch: 20 }], ['tub', 'bucket', 45, tub],
  ['wizard', 'wizard-npc', 112, { pitch: 6 }], ['wizard-side', 'wizard-npc', 112, { pitch: 6, yaw: -38 }], ['apprentice', 'villager', 92, { pitch: 6 }],
  ['wizard-face', 'wizard-npc', 250, { pitch: 3, yaw: 14, top: 92 }], ['apprentice-face', 'villager', 190, { pitch: 3, yaw: 14, top: 62 }],
  ['bookshelf', 'bookshelf', 84], ['globe', 'globe', 52, { yaw: 30 }], ['clock', 'clock-grandfather', 86], ['candelabra', 'candelabra', 34], ['books', 'book-stack', 20, { yaw: 20 }], ['telescope', 'telescope', 56, { yaw: 20 }], ['crate', 'crate', 32, { yaw: 20 }],
  ['herbs', 'hanging-herbs', 34], ['pots', 'hanging-pots', 34], ['spices', 'spice-rack', 30], ['stove', 'stove-kitchen', 82, { yaw: 12 }], ['barrel', 'barrel', 44], ['cauldron', 'cauldron', 46],
  ['washing', 'washing-line', 30], ['basin', 'washbasin', 46, { yaw: 14 }], ['rain', 'barrel-rain', 78, { yaw: -10 }], ['desk', 'desk-wood', 44, { pitch: 10 }], ['book', 'open-book', 13, { pitch: 30 }],
  ['torch', 'torch-sconce', 30],
];
const PAGE = `<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><body>`;
async function render(list) {
  const THREE = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const R = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true }), done = [];
  for (const [name, model, h, o = {}] of list) {
    const obj = (await new GLTFLoader().loadAsync('/glb/' + model + '.glb')).scene, s = new THREE.Scene(), w = new THREE.Group();
    obj.traverse(m => { if (!m.isMesh) return; if (o.hide && m.name.includes(o.hide)) m.visible = false; const c = o.paint && o.paint[m.material.name]; if (c) { m.material = m.material.clone(); m.material.color.set(c); } });
    if (o.hide) { const gone = []; obj.traverse(m => { if (m.isMesh && !m.visible) gone.push(m); }); gone.forEach(m => m.removeFromParent()); }
    if (o.wide) obj.scale.set(o.wide, 1, o.wide);
    if (o.water) { const b = new THREE.Box3().setFromObject(obj.getObjectByName('Pail_body') || obj), z = b.getSize(new THREE.Vector3()), d = new THREE.Mesh(new THREE.CylinderGeometry(z.x * .47, z.x * .47, z.y * .05, 20), new THREE.MeshBasicMaterial({ color: '#4db4ff' })); d.position.set((b.min.x + b.max.x) / 2, b.max.y + z.y * .02, (b.min.z + b.max.z) / 2); obj.add(d); }
    obj.rotation.y = (o.yaw || 0) * Math.PI / 180; w.add(obj); w.rotation.z = (o.roll || 0) * Math.PI / 180; s.add(w);
    s.add(new THREE.HemisphereLight(0xfff0dd, 0x4a4470, 1.5)); const k = new THREE.DirectionalLight(0xffdca8, 2.7); k.position.set(-3, 5, 4); s.add(k); const r = new THREE.DirectionalLight(0x7a9cff, .9); r.position.set(4, 2, -2); s.add(r);
    const b = new THREE.Box3().setFromObject(w), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), rad = z.length() / 2, p = (o.pitch ?? 14) * Math.PI / 180;
    const flat = o.roll ? h : h, up = name.includes('-l') || name.includes('-r') || name.endsWith('-tip') ? null : z.y * Math.cos(p) + z.z * Math.sin(p);
    // A tilted piece keeps the scale of the upright one.
    let size = up; if (!size) { w.rotation.z = 0; w.updateMatrixWorld(true); const q = new THREE.Box3().setFromObject(w).getSize(new THREE.Vector3()); size = q.y * Math.cos(p) + q.z * Math.sin(p); w.rotation.z = o.roll * Math.PI / 180; }
    const ppu = flat / size, N = Math.ceil(rad * 2 * ppu) + 4, half = N / ppu / 2, cam = new THREE.OrthographicCamera(-half, half, half, -half, .01, rad * 10);
    cam.position.set(c.x, c.y + Math.sin(p) * rad * 3, c.z + Math.cos(p) * rad * 3); cam.lookAt(c); R.setSize(N, N, false); R.setClearColor(0, 0); R.render(s, cam);
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(R.domElement, 0, 0);
    // A dark line one pixel wide round the outside, as in the rest of the game's art.
    const im = g.getImageData(0, 0, N, N), d = im.data, a = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { a[i] = d[i * 4 + 3] > 100 ? 1 : 0; d[i * 4 + 3] = a[i] * 255; }
    let x0 = N, y0 = N, x1 = 0, y1 = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!a[i] && ((x && a[i - 1]) || (x < N - 1 && a[i + 1]) || (y && a[i - N]) || (y < N - 1 && a[i + N]))) { d.set([26, 16, 22, 255], i * 4); } if (d[i * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    g.putImageData(im, 0, 0); if (o.top) y1 = Math.min(y1, y0 + o.top);
    if (x1 < x0) throw new Error('nothing drawn for ' + name); done.push({ name, cv, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  // Pack in rows, tallest first.
  const W = 512; let x = 0, y = 0, row = 0; for (const s of [...done].sort((a, b) => b.h - a.h)) { if (x + s.w > W) { x = 0; y += row; row = 0; } s.x = x; s.y = y; x += s.w; row = Math.max(row, s.h); }
  const out = document.createElement('canvas'); out.width = W; out.height = y + row; const g = out.getContext('2d'); for (const s of done) g.drawImage(s.cv, s.x0, s.y0, s.w, s.h, s.x, s.y, s.w, s.h);
  return { url: out.toDataURL(), at: Object.fromEntries(done.map(s => [s.name, [s.x, s.y, s.w, s.h]])) };
}
(async () => {
  const roots = { glb, three: path.join(three, 'node_modules/three') };
  const server = http.createServer((q, a) => { const m = q.url.match(/^\/(glb|three)\/(.+)$/); if (!m) { a.setHeader('Content-Type', 'text/html'); a.end(PAGE); return; } const f = path.join(roots[m[1]], m[2]); if (!f.startsWith(roots[m[1]]) || !fs.existsSync(f)) { a.statusCode = 404; a.end(); return; } a.setHeader('Content-Type', f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'); a.end(fs.readFileSync(f)); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  page.on('console', m => { if (m.type() === 'error') console.error(m.text()); });
  const r = await page.evaluate(render, LIST), root = path.join(__dirname, '..');
  fs.writeFileSync(path.join(root, 'assets/sprites.png'), Buffer.from(r.url.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(root, 'js/sprites.js'), '// Made by tools/build_sprites.cjs: where each picture is in assets/sprites.png, as x, y, width, height.\nwindow.BroomSprites = {\n' + Object.entries(r.at).map(([k, v]) => `  '${k}': [${v.join(', ')}],`).join('\n') + '\n};\n');
  await browser.close(); server.close();
})().catch(e => { console.error(e.message); process.exit(1); });
