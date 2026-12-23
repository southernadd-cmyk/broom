'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const R = require('../js/rules.js'), W = require('../js/words.js'), { ROOMS, CHAPTERS } = require('../js/rooms.js');
const SOLUTIONS = require('./solutions.cjs'), { solve } = require('../tools/solve.cjs');
const room = id => ROOMS.find(r => r.id === id);
const make = (tiles, start, full, slots = 4) => ({ slots, lanes: [{ broom: 'bristle', tiles: R.parseLane(tiles), start, full }] });
function run(r, words, max = 60) {
  const t = R.newTest(r, typeof words === 'string' ? words.split(' ') : words);
  while (max-- && R.stepTest(t));
  return t;
}
const types = t => t.last.events.map(e => e.type);

test('every room is well formed, and its reference spell wins without a spill', () => {
  assert.equal(new Set(ROOMS.map(r => r.id)).size, ROOMS.length);
  assert.deepEqual(Object.keys(SOLUTIONS).sort(), ROOMS.map(r => r.id).sort());
  for (const r of ROOMS) {
    assert.ok(CHAPTERS[r.chapter] && r.goal && r.story && r.hints.length === 2, r.id);
    for (const l of r.lanes) assert.ok(l.start >= 1 && l.start <= l.tiles.length && l.tiles.some(t => t.tub), r.id);
    const spell = SOLUTIONS[r.id].split(' ');
    assert.ok(R.validSpell(r, spell) && R.validSpell(r, R.blankSpell(r)), r.id);
    assert.equal(run(r, spell).state.outcome, 'win', r.id);
    assert.notEqual(run(r, R.blankSpell(r)).state.outcome, 'win', r.id + ' starts unsolved');
  }
});
test('the solver finds a spell for every room, and two-broom rooms need the brooms to differ', () => {
  for (const r of ROOMS) {
    const s = solve(r); assert.ok(s.shortest && s.shortest.length <= r.slots, r.id);
    const padded = [...s.shortest, ...Array(r.slots - s.shortest.length).fill('stop')];
    assert.equal(run(r, padded).state.outcome, 'win', r.id);
    if (r.lanes.length > 1) assert.ok(s.uneven >= 2, r.id + ' differs on ' + s.uneven);
  }
});
test('the solver agrees with trying every spell', () => {
  for (const r of ROOMS.filter(r => r.slots <= 6)) {
    let wins = 0;
    for (let n = 0; n < 5 ** r.slots; n++) { const s = []; for (let i = 0, k = n; i < r.slots; i++, k = Math.floor(k / 5)) s.push(R.WORDS[k % 5]); if (run(r, s).state.outcome === 'win') wins++; }
    assert.equal(wins, solve(r).ways, r.id);
  }
});
test('the first room\'s starting spell goes round and floods', () => {
  const t = run(room('one-bucket'), 'fetch pour fetch');
  assert.equal(t.state.outcome, 'spill'); assert.equal(t.past.length, 5); assert.equal(t.last.at, 1);
  assert.match(W.outcome(t).text, /Word 2, Pour, made Bristle spill/);
});
test('Stop too soon shows what is missing, and Stop works anywhere', () => {
  const t = run(room('one-bucket'), 'fetch stop pour');
  assert.equal(t.state.outcome, 'early'); assert.deepEqual(R.shortfall(t.room, t.state), [{ lane: 0, tile: 0, fill: 0, needs: 1 }]);
  assert.match(W.outcome(t).text, /has 0 of 1/);
  assert.equal(run(make('W+T1', 1), 'fetch pour stop fetch').state.outcome, 'win');
});
test('Pour keeps the water with no tub, and does nothing with an empty bucket, even at a full tub', () => {
  let t = R.newTest(make('. T1', 1, true), ['pour', 'right', 'pour', 'pour']);
  R.stepTest(t); assert.deepEqual(types(t), ['no-tub']); assert.equal(t.state.brooms[0].full, true);
  R.stepTest(t); R.stepTest(t); assert.deepEqual(types(t), ['pour']);
  R.stepTest(t); assert.deepEqual(types(t), ['empty']); assert.equal(t.state.outcome, null);
});
test('Fetch and moving at the end of a lane change nothing they should not', () => {
  const t = R.newTest(make('W .', 1), ['fetch', 'fetch', 'left', 'right', 'right', 'fetch']), seen = [];
  for (let i = 0; i < 6; i++) { R.stepTest(t); seen.push(types(t)[0]); }
  assert.deepEqual(seen, ['fill', 'already-full', 'wall', 'move', 'wall', 'no-well']);
});
test('winning with water left over is fine', () => { assert.equal(run(make('W+T1', 1), 'fetch pour fetch stop').state.outcome, 'win'); });
test('both brooms act on the same word at once, each in its own way', () => {
  const t = R.newTest(room('opposite-ends'), SOLUTIONS['opposite-ends'].split(' ')), seen = [];
  while (R.stepTest(t)) seen.push(types(t).join('/'));
  assert.deepEqual(seen, ['fill/fill', 'move/wall', 'pour/no-tub', 'move/move', 'empty/pour', 'stop/stop']);
  const both = { slots: 2, lanes: [0, 1].map(() => ({ broom: 'twig', tiles: R.parseLane('T1'), start: 1, full: true })) };
  both.lanes[1].tiles = R.parseLane('W+T1');
  const s = run(both, 'pour fetch'); assert.equal(s.state.outcome, 'spill'); assert.deepEqual(types(s), ['empty', 'spill']);
});
test('a repeated state is reported but does not end the test', () => {
  const t = R.newTest(make('. T1', 1), ['fetch', 'pour']);
  R.stepTest(t); assert.equal(t.last.repeated, false);
  R.stepTest(t); assert.equal(t.last.repeated, true); assert.equal(t.state.outcome, null); assert.ok(R.stepTest(t));
});
test('undo brings back the exact state and words before any step, spill or Stop', () => {
  for (const [id, words] of [['one-bucket', 'fetch pour fetch'], ['two-trips', SOLUTIONS['two-trips']], ['staggered', 'fetch right stop pour pour pour']]) {
    const t = R.newTest(room(id), words.split(' ')), shots = [], shot = () => JSON.stringify([t.state, t.last, W.results(t), W.outcome(t)]);
    do shots.push(shot()); while (R.stepTest(t) && shots.length < 40);
    assert.ok(t.state.outcome); shots.pop();
    while (R.undoTest(t)) assert.equal(shot(), shots.pop());
    assert.equal(shots.length, 0);
  }
});
test('stepping never changes the room, the spell or an earlier state', () => {
  const r = room('fussy-tubs'), before = JSON.stringify(r), s = R.newState(r), was = JSON.stringify(s), spell = ['pour', 'fetch'];
  R.step(r, spell, s); assert.equal(JSON.stringify(s), was); assert.equal(JSON.stringify(r), before); assert.deepEqual(spell, ['pour', 'fetch']);
});
test('every room says something clear for every kind of result', () => {
  for (const type of ['fill', 'already-full', 'no-well', 'wall', 'spill', 'empty', 'no-tub', 'stop']) assert.match(W.result(room('two-trips'), 0, { type, tile: 0 }, true), /^Bristle/);
});
test('the game never loads the reference solutions', () => {
  const root = path.join(__dirname, '..');
  for (const f of ['index.html', ...fs.readdirSync(path.join(root, 'js')).map(f => 'js/' + f)]) if (fs.existsSync(path.join(root, f))) assert.doesNotMatch(fs.readFileSync(path.join(root, f), 'utf8'), /solutions\.cjs['"]|solution:/, f);
});
