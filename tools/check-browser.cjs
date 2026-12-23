// Plays the game in a real browser with switch key presses, and checks the layout at many sizes.
// node tools/check-browser.cjs [folder whose node_modules has playwright and axe-core]
'use strict';
const path = require('path'), { spawn } = require('child_process'), { createRequire } = require('module');
const from = createRequire(path.resolve(process.argv[2] || path.join(__dirname, '../../switch'), 'x.js'));
const { chromium } = from('playwright'), axe = from.resolve('axe-core/axe.min.js');
const { ROOMS } = require('../js/rooms.js'), SOLUTIONS = require('../tests/solutions.cjs'), R = require('../js/rules.js');
const PORT = Number(process.env.CHECK_PORT) || 8155, URL = `http://localhost:${PORT}/`, failures = [], ok = (c, m) => { if (!c) { failures.push(m); console.log('  FAIL ' + m); } };
const quiet = { voice: { enabled: false }, audio: { effects: false } };
const solved = (n, spells = {}) => ({ version: 1, done: ROOMS.slice(0, n).map(r => r.id), current: ROOMS[Math.min(n, ROOMS.length - 1)].id, spells });

async function open(browser, { size = [1280, 720], prefs = quiet, progress, display, motion = 'reduce', url = URL } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: motion }), page = await ctx.newPage();
  page.on('pageerror', e => ok(false, 'page error: ' + e.message)); page.on('console', m => { if (m.type() === 'error') ok(false, 'console: ' + m.text()); });
  await page.goto(URL + 'favicon.svg'); await page.evaluate(s => { for (const k in s) if (s[k]) localStorage.setItem('broom-' + k, JSON.stringify(s[k])); }, { prefs, progress, display });
  await page.goto(url); await page.evaluate(() => document.fonts.ready);
  return page;
}
const lit = p => p.evaluate(() => { const e = document.querySelector('.scan-hi'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; });
const status = p => p.textContent('#status'), title = p => p.textContent('h1'), next = p => p.evaluate(() => { const e = document.querySelector('.next .no'); return e && Number(e.textContent); });
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('broom-progress')));
const click = (p, start) => p.evaluate(s => { const b = [...document.querySelectorAll('button:not([disabled])')].find(b => b.innerText.replace(/\s+/g, ' ').trim().startsWith(s)); if (!b) throw new Error('no button ' + s + ' on ' + document.querySelector('h1').textContent); b.click(); }, start);

// Two switches: tap Space until the choice is lit, then Enter. Counts every press.
const tap = async (p, k) => { await p.keyboard.down(k); await p.waitForTimeout(8); await p.keyboard.up(k); await p.waitForTimeout(55); p.presses = (p.presses || 0) + 1; };
async function choose(p, start) {
  for (let i = 0; i < 24; i++) { const at = await lit(p); if (at && at.startsWith(start)) { await tap(p, 'Enter'); return; } await tap(p, 'Space'); }
  throw new Error('could not reach "' + start + '" on ' + await title(p));
}
const LABEL = { fetch: 'Fetch', pour: 'Pour', left: 'Left', right: 'Right', stop: 'Stop' };

const jobs = {
  async 'the highlight is always plain to see'(b) {
    for (const contrast of [false, true]) {
      const p = await open(b, { display: { contrast } });
      const seen = async where => { await tap(p, 'Space'); ok(await p.evaluate(() => { const e = document.querySelector('.scan-hi'); return !!e && getComputedStyle(e).boxShadow.includes('rgb(255, 210, 63)'); }), 'the highlight shows on ' + where + (contrast ? ' in high contrast' : '')); };
      await seen('a menu'); await click(p, 'Play'); await seen('the board'); await click(p, 'Edit'); await seen('a card'); await click(p, '1'); await seen('a word'); await click(p, 'Back'); await click(p, 'Test'); await seen('Step');
      await p.context().close();
    }
  },
  async 'one switch solves room 1 after a flood'(b) {
    const p = await open(b, { prefs: { ...quiet, scan: { mode: 'auto', interval: 1000 } } });
    const wait = async start => { await p.waitForFunction(s => { const e = document.querySelector('.scan-hi'); return e && e.innerText.replace(/\s+/g, ' ').trim().startsWith(s); }, start, { timeout: 15000 }); await tap(p, 'Enter'); };
    await wait('Play'); await wait('Test spell'); for (let i = 0; i < 5; i++) await wait('Step');
    ok(/made Bristle spill/.test(await status(p)), 'the starting spell floods');
    await wait('Undo Step'); ok(await next(p) === 2 && /Step/.test(await p.innerText('#choices')), 'undo takes back the spill'); await wait('Back to edit');
    await wait('3 Fetch'); await wait('Stop'); await wait('Test spell'); for (let i = 0; i < 3; i++) await wait('Step');
    ok(/It worked/.test(await status(p)), 'room 1 is won with one switch');
  },
  async 'moving brooms ignore extra steps, and nothing happens by itself'(b) {
    const p = await open(b, { motion: 'no-preference', prefs: { ...quiet, scan: { mode: 'auto', interval: 1000 } } });
    await click(p, 'Play'); await click(p, 'Test spell'); await click(p, 'Step'); await click(p, 'Step'); await click(p, 'Step');
    ok(await next(p) === 2, 'extra steps while moving are dropped'); await p.waitForTimeout(900); ok(await next(p) === 2, 'and not remembered');
    await click(p, 'Step'); await click(p, 'Undo'); ok(await next(p) === 2, 'undo works while moving');
    await p.waitForTimeout(800); await click(p, 'Step'); await click(p, 'Pause'); ok(await title(p) === 'Paused', 'pause works while moving'); await click(p, 'Resume'); ok(await next(p) === 3, 'resume keeps the test');
    // Let the scan reach Step, then hold the switch down: only the release counts, once.
    await p.waitForFunction(() => { const e = document.querySelector('.scan-hi'); return e && e.innerText.includes('Undo'); }); const before = await next(p);
    await p.keyboard.down('Enter'); for (let i = 0; i < 20; i++) { await p.keyboard.down('Enter'); await p.waitForTimeout(40); } ok(await next(p) === before, 'holding Enter does nothing');
    await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await p.keyboard.up('Enter'); ok(await next(p) === before, 'a press is forgotten when the window loses focus');
    await p.waitForTimeout(12000); ok(await next(p) === before, 'left alone, only the highlight moves');
  },
  async 'failed tests, saves and going back'(b) {
    const p = await open(b, { progress: solved(4, { 'opposite-ends': ['fetch', 'right', 'stop', 'stop', 'stop', 'stop'] }) });
    await click(p, 'Continue: room 5'); await click(p, 'Test'); for (let i = 0; i < 3; i++) await click(p, 'Step');
    ok(/Word 3, Stop, came too soon. Bristle's tub has 0 of 1. Twig's tub has 0 of 1./.test(await status(p)), 'stopping early says what is missing');
    await click(p, 'Back to edit'); ok(await lit(p) === '3 Stop', 'the word that ended the test is lit');
    await click(p, '3 Stop'); await click(p, 'Pour'); await p.reload(); await click(p, 'Continue: room 5');
    ok(/3\s*Pour/.test(await p.innerText('#strip')), 'the spell is kept after closing the page');
    await click(p, 'Test'); await click(p, 'Step'); await click(p, 'Reset'); ok(await next(p) === 1 && /3\s*Pour/.test(await p.innerText('#strip')), 'reset keeps the spell');
    await click(p, 'Pause'); await click(p, 'Choose a room'); ok(await p.locator('.btn[disabled]').count() === 3, 'rooms past the next one are locked');
    await click(p, '1.'); await click(p, 'Goal'); await click(p, 'Give me'); await click(p, 'Second'); ok(/Change word 3 to Stop/.test(await status(p)), 'the second hint names a slot');
    ok((await saved(p)).done.length === 4, 'replaying keeps the record');
  },
  async 'inside a hub'(b) {
    const p = await open(b, { url: URL + 'tools/hub-fixture.html', prefs: null }), f = p.frame({ url: /index\.html/ }); await p.waitForTimeout(400);
    ok(await f.evaluate(() => document.documentElement.classList.contains('hc') && getComputedStyle(document.documentElement).getPropertyValue('--highlight').trim() === '#3fe0ff'), 'the hub\'s display settings are used');
    ok(/Parked/.test(await f.textContent('#scan-status')), 'the hub\'s parking is used');
    await f.evaluate(() => [...document.querySelectorAll('.btn')].find(b => b.textContent === 'Return to hub').click()); await p.waitForTimeout(100);
    ok(await p.evaluate(() => received.some(m => m.action === 'focusBackButton')), 'Return to hub asks the hub to close the game');
  },
  async 'automated accessibility rules'(b) {
    for (const contrast of [false, true]) {
      const p = await open(b, { progress: solved(8), display: { contrast } }); await p.addScriptTag({ path: axe });
      const check = async where => { const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => v.id + ': ' + v.nodes[0].html.slice(0, 120))); for (const m of v) ok(false, 'axe ' + where + (contrast ? ' (contrast)' : '') + ': ' + m); };
      await check('title'); await click(p, 'Continue'); await check('board'); await click(p, 'Edit'); await check('edit'); await click(p, '2'); await check('picker'); await click(p, 'Fetch'); await click(p, 'Test'); await click(p, 'Step'); await check('test'); await click(p, 'Pause'); await click(p, 'Choose'); await check('rooms');
    }
  },
};
// The rooms in three parts, to run side by side.
for (const [first, end] of [[0, 4], [4, 6], [6, 8]]) jobs[`two switches solve rooms ${first + 1} to ${end}`] = async b => {
  const p = await open(b, { progress: first ? solved(first) : undefined });
  await choose(p, first ? 'Continue' : 'Play');
  for (let i = first; i < end; i++) {
    const room = ROOMS[i];
    const start = p.presses, want = SOLUTIONS[room.id].split(' '); let have = R.blankSpell(room), edits = 0;
    ok((await title(p)).startsWith('Room ' + (i + 1)), 'room ' + (i + 1) + ' opens');
    await choose(p, 'Edit spell');
    for (let s = 0; s < want.length; s++) if (have[s] !== want[s]) {
      await choose(p, String(s + 1) + ' '); await choose(p, LABEL[want[s]]); edits++;
      const at = await lit(p); ok(at === (s + 1) + ' ' + LABEL[want[s]], 'focus comes back to the edited card, got ' + at);
    }
    const editing = p.presses - start;
    await choose(p, 'Test spell');
    for (let s = 0; s < want.length; s++) await choose(p, 'Step');
    ok(/It worked/.test(await status(p)), 'room ' + (i + 1) + ' is won'); ok((await saved(p)).done.includes(room.id), 'room ' + (i + 1) + ' is saved');
    console.log(`  room ${i + 1}: ${edits} edits, ${editing} presses to edit, ${p.presses - start} in all`);
    await choose(p, i === ROOMS.length - 1 ? 'Finish' : 'Next room');
  }
  if (end === ROOMS.length) ok(await title(p) === 'The master is impressed', 'the ending shows');
};
// Each size is a job of its own, so the sizes can be checked side by side.
for (const size of [[1920, 1080], [1280, 720], [1024, 768], [1024, 600], [768, 1024], [844, 390], [390, 844], [390, 664], [360, 640]]) jobs['every screen fits at ' + size.join('x')] = async b => {
  const S = { 'master-back': SOLUTIONS['master-back'].split(' '), 'one-bucket': ['fetch', 'pour', 'fetch'] };
  for (const text of [false, true]) for (const contrast of [false, true]) {
    if (contrast && size[0] !== 1280) continue;
    const tag = size.join('x') + (text ? ' large' : '') + (contrast ? ' contrast' : '');
    const p = await open(b, { size, progress: solved(8, { ...S }), display: { text, contrast } });
    const check = async where => {
      const bad = await p.evaluate(() => {
        const out = [], de = document.documentElement, mayScroll = de.classList.contains('large-text') && innerWidth < 760 && innerHeight <= 760; if (!mayScroll && de.scrollHeight > innerHeight + 1) out.push('scrolls by ' + (de.scrollHeight - innerHeight)); if (de.scrollWidth > innerWidth + 1) out.push('too wide');
        for (const e of document.querySelectorAll('.btn, .card, #status, #goal, h1, .result, .who')) { const r = e.getBoundingClientRect(); if (!r.width) continue; if ((!mayScroll && r.bottom > innerHeight + 1) || r.right > innerWidth + 1 || (!mayScroll && r.top < -1)) out.push('off screen: ' + e.textContent); if (e.scrollWidth > e.clientWidth + 1) out.push('clipped: ' + e.textContent); }
        for (const e of document.querySelectorAll('.card')) { const w = e.querySelector('b').getBoundingClientRect(), n = e.querySelector('.no').getBoundingClientRect(), c = e.getBoundingClientRect(); if (w.right > c.right || w.left < c.left || (n.right > w.left && n.bottom > w.top && n.top < w.bottom)) out.push('card words collide: ' + e.textContent); }
        for (const e of document.querySelectorAll('.lane .view')) if (e.offsetParent && e.clientHeight < (innerHeight < 400 || de.classList.contains('large-text') ? 70 : 88)) out.push('picture only ' + e.clientHeight + ' high');
        const ids = ['head', 'lanes', 'say', 'strip', 'body', 'choices'].map(i => document.getElementById(i).getBoundingClientRect()).filter(r => r.height); for (let i = 1; i < ids.length; i++) if (ids[i - 1].bottom > ids[i].top + 1) out.push('overlap');
        return [...new Set(out)];
      });
      for (const m of bad) ok(false, tag + ', ' + where + ': ' + m);
    };
    await check('title'); await click(p, 'Continue'); await check('board'); await click(p, 'Goal'); await check('goal'); await click(p, 'Give me'); await check('hint 1'); await click(p, 'Second'); await check('hint 2'); await click(p, 'Back');
    await click(p, 'Edit'); await check('edit'); await click(p, '5'); await check('picker'); await click(p, 'Back'); await click(p, 'Test'); await check('test'); for (let i = 0; i < 9; i++) { await click(p, 'Step'); await check('step ' + (i + 1)); }
    await click(p, 'Finish'); await check('ending'); await click(p, 'Choose a room'); await check('rooms'); await click(p, '1.'); await click(p, 'Test'); for (let i = 0; i < 5; i++) await click(p, 'Step'); await check('flood'); await click(p, 'Back to edit'); await check('after a flood');
    await click(p, 'Back'); await click(p, 'Pause'); await check('pause'); await click(p, 'Settings'); await check('settings'); await click(p, 'Back'); await click(p, 'Main menu'); await click(p, 'How'); for (let i = 0; i < 4; i++) { await check('how ' + i); await click(p, 'Next page'); } await click(p, 'Back'); await click(p, 'Credits'); await check('credits');
    await p.context().close();
  }
};
(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, 'serve.cjs'), PORT], { stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => server.stdout.once('data', r));
  const browser = await chromium.launch(), only = new RegExp(process.env.CHECK_ONLY || '');
  const queue = Object.entries(jobs).filter(([name]) => only.test(name)).sort(([a], [b]) => /switch|moving/.test(b) - /switch|moving/.test(a));   // the longest first
  const worker = async () => { for (let next; (next = queue.shift());) { const [name, job] = next, at = Date.now(); try { await job(browser); } catch (e) { ok(false, name + ': ' + e.message.split('\n')[0]); } console.log(`${name}: ${((Date.now() - at) / 1000).toFixed(0)}s`); } };
  await Promise.all([1, 2, 3, 4].map(worker));   // four at a time, so the timings stay true
  await browser.close(); server.kill();
  console.log(failures.length ? failures.length + ' problems' : 'All good'); process.exitCode = failures.length ? 1 : 0;
})();
