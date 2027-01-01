'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const { GAME_ID, profileFrom, createStore } = require('../js/store.js');
test('the hub manifest is valid, and matches the game', () => {
  const m = read('hub.config.json');
  assert.equal(m.schemaVersion, 1); assert.equal(m.id, GAME_ID); assert.equal(m.profileSaves, 1);
  assert.equal(typeof m.hubs.switch, 'boolean'); assert.equal(typeof m.hubs.benny, 'boolean');
  assert.ok(m.title.length <= 80 && m.description.length <= 200); assert.ok(read('package.json').version.startsWith(m.version)); assert.ok(fs.existsSync(path.join(root, m.image)));
});
test('each hub player has their own progress, and a bad launch saves nothing', () => {
  const data = new Map(), storage = { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
  const win = p => ({ location: { origin: 'https://x' }, parent: { location: { origin: 'https://x', pathname: p } } }), open = (id, p = '/switch/') => createStore(profileFrom(id === null ? '' : '?hubProfile=' + id, win(p)), storage);
  const a = open('a'.repeat(32)), b = open('b'.repeat(32)), alone = open(null);
  a.write('progress', { done: ['topped-up'] }); alone.write('progress', { done: [] });
  assert.equal(b.read('progress'), null); assert.deepEqual(a.read('progress'), { done: ['topped-up'] }); assert.deepEqual(alone.read('progress'), { done: [] });
  assert.ok(data.has('switch-hub-save-v1:' + 'a'.repeat(32) + ':broom:progress'));
  for (const bad of [open('nonsense'), open('a'.repeat(32), '/elsewhere/')]) { assert.equal(bad.write('progress', {}), false); assert.equal(bad.read('progress'), null); }
});


test('explicit Pause protocol is restricted to the same-origin Switch Game Hub', () => {
  const { createBridge } = require('../js/hub.js');
  const bridge = (origin, pathname, alone = false) => {
    const win = { document: { referrer: origin + pathname }, location: { origin: 'https://x' }, parent: { location: { origin, pathname } } };
    if (alone) win.parent = win;
    return createBridge(win, {}, {}, {});
  };
  assert.equal(bridge('https://x', '/switch/').explicitBrake, true);
  assert.equal(bridge('https://x', '/switch/index.html').explicitBrake, true);
  assert.equal(bridge('https://x', '/other/').explicitBrake, false);
  assert.equal(bridge('https://other', '/switch/').explicitBrake, false);
  assert.equal(bridge('https://x', '/switch/', true).explicitBrake, false);
});
