// Makes cover.webp, the picture the hub shows: the game's own title picture and lettering.
// Usage: node tools/build_cover.cjs [folder whose node_modules has playwright]
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), { createRequire } = require('module');
const { chromium } = createRequire(path.resolve(process.argv[2] || path.join(__dirname, '../../switch'), 'x.js'))('playwright');
(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, 'serve.cjs'), 8156], { stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => server.stdout.once('data', r));
  const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })).newPage();
  await page.goto('http://localhost:8156/', { waitUntil: 'networkidle' }); await page.waitForSelector('.btn'); await page.evaluate(() => document.fonts.ready);
  const url = await page.evaluate(async () => {
    await document.fonts.load('140px Workshop');
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1280; c.height = 720; g.imageSmoothingEnabled = false;
const art = document.createElement('canvas'); BroomScene.slow(false); BroomScene.drawTitle(art, 1.2, false, { W: 320, at: 160, height: 720 }); g.drawImage(art, 0, 0, 1280, 720);
    g.font = '130px Workshop'; g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillStyle = '#1a0d0a'; for (let x = -12; x <= 12; x += 6) for (let y = -12; y <= 18; y += 6) g.fillText('Broom, Stop!', 640 + x, 22 + y);
    const gold = g.createLinearGradient(0, 30, 0, 150); gold.addColorStop(.1, '#fff6c8'); gold.addColorStop(.5, '#ffd14d'); gold.addColorStop(1, '#d98a24'); g.fillStyle = gold; g.fillText('Broom, Stop!', 640, 22); return c.toDataURL('image/webp', .9);
  });
  fs.writeFileSync(path.join(__dirname, '../cover.webp'), Buffer.from(url.split(',')[1], 'base64')); await browser.close(); server.kill();
})();
