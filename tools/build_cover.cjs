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
    g.drawImage(document.getElementById('picture'), 0, 18 * 4, 288 * 4, 162 * 4, 0, 0, 1280, 720);
    g.font = '130px Workshop'; g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillStyle = '#170f12'; for (let x = -12; x <= 12; x += 6) for (let y = -12; y <= 18; y += 6) g.fillText('Broom, Stop!', 640 + x, 14 + y);
    g.fillStyle = '#ffd23f'; g.fillText('Broom, Stop!', 640, 14); return c.toDataURL('image/webp', .9);
  });
  fs.writeFileSync(path.join(__dirname, '../cover.webp'), Buffer.from(url.split(',')[1], 'base64')); await browser.close(); server.kill();
})();
