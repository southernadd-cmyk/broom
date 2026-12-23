'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const R = require('../js/rules.js'), W = require('../js/words.js'), { ROOMS, CHAPTERS } = require('../js/rooms.js');
const SOLUTIONS = require('./solutions.cjs'), { solve } = require('../tools/solve.cjs');
const room = id => ROOMS.find(r => r.id === id);
const make = (tiles, start, full) => ({ lanes: [{ broom: 'bristle', tiles: R.parseLane(tiles), start, full }] });
function run(r, words, max = 60) {
  const t = R.newTest(r, typeof words === 'string' ? words.split(' ') : words);
  while (max-- && R.stepTest(t));
  return t;
}
const types = t => t.last.events.map(e => e.type);

test('every room has exactly one answer, and it is the reference one', () => {
  assert.equal(new Set(ROOMS.map(r => r.id)).size, ROOMS.length);
  assert.deepEqual(Object.keys(SOLUTIONS).sort(), ROOMS.map(r => r.id).sort());
  for (const r of ROOMS) {
    assert.ok(CHAPTERS[r.chapter] && r.goal && r.story && r.hints.length === 2, r.id);
    for (const l of r.lanes) assert.ok(l.start >= 1 && l.start <= l.tiles.length && l.tiles.some(t => t.tub), r.id);
    assert.ok(R.validSpell(r, r.spell) && R.validSpell(r, SOLUTIONS[r.id].split(' ')), r.id);
    const s = solve(r); assert.deepEqual(s.answers, [SOLUTIONS[r.id]], r.id); assert.ok(s.uneven >= 2, r.id + ' differs on ' + s.uneven);
    assert.equal(run(r, SOLUTIONS[r.id]).state.outcome, 'win', r.id);
  }
});
test('six rooms in every chapter, and no chapter ever gets easier: the number of gaps only goes up', () => {
  const chapters = Object.keys(CHAPTERS); assert.deepEqual([...new Set(ROOMS.map(r => r.chapter))], chapters);
  for (const c of chapters) { const n = ROOMS.filter(r => r.chapter === c).map(r => R.gaps(r).length); assert.equal(n.length, 6, c); assert.deepEqual(n, [...n].sort((a, b) => a - b), c); }
  assert.equal(new Set(ROOMS.map(r => r.name)).size, ROOMS.length); assert.equal(new Set(ROOMS.map(r => JSON.stringify([r.lanes, r.loop]))).size, ROOMS.length);
});
test('hints that name a word are right', () => {
  let named = 0; for (const r of ROOMS) for (const h of r.hints) { const m = h.match(/^Words? (\d+)(?: and (\d+))? (?:is|are both) (Fetch|Pour|Left|Right|Stop)\b/); if (!m) continue; named++; for (const n of [m[1], m[2]]) if (n) assert.equal(SOLUTIONS[r.id].split(' ')[n - 1], m[3].toLowerCase(), r.id); }
  assert.ok(named >= 30);
});
test('loop rooms: no Stop to choose, and the brooms rest only at the end of a round with every tub full', () => {
  const loops = ROOMS.filter(r => r.loop); assert.equal(loops.length, 18);
  for (const r of loops) { assert.ok(!R.wordsFor(r).includes('stop')); assert.ok(!R.validSpell(r, r.spell.map(() => 'stop'))); assert.ok(solve(r).rounds >= 2, r.id); assert.match(W.outcome(run(r, SOLUTIONS[r.id])).text, /end of round [2345]/); }
  const one = { ...make('W+T1 .', 1, true), loop: true }, t = R.newTest(one, ['pour', 'right']); R.stepTest(t); assert.equal(t.state.outcome, null); R.stepTest(t); assert.equal(t.state.outcome, 'win');
  const spill = run(one, 'fetch pour fetch pour'); assert.equal(spill.state.outcome, 'spill'); assert.match(W.outcome(spill).text, /^Round 1, word 4, Pour, made Bristle spill/);
  const twice = { ...make('W+T2 .', 1), loop: true }, u = R.newTest(twice, ['fetch', 'pour']); R.stepTest(u); R.stepTest(u); assert.match(W.outcome(u).text, /That was round 1\. 1 bucket to go\. Round again/); while (R.stepTest(u)); assert.equal(u.state.outcome, 'win'); assert.equal(W.round(u), 2);
  const stuck = R.newTest(twice, ['left', 'left']); R.stepTest(stuck); R.stepTest(stuck); assert.ok(stuck.last.repeated); assert.match(W.outcome(stuck).text, /round in circles/);
});
test('the harder looping rooms need three rounds or more, and no two rooms in a chapter share a spell', () => {
  for (const r of ROOMS) if (['deep', 'both'].includes(r.chapter)) assert.ok(solve(r).rounds >= 3, r.id);
  for (const c of Object.keys(CHAPTERS)) { const words = ROOMS.filter(r => r.chapter === c).map(r => SOLUTIONS[r.id]); assert.equal(new Set(words).size, words.length, c); }
});
test('a backwards broom swaps left and right, and nothing else', () => {
  const m = { lanes: [{ ...make('W+T1 . .', 2).lanes[0], mirror: true }] }, go = w => { const t = R.newTest(m, [w]); R.stepTest(t); return [t.last.events[0].type, t.last.events[0].dir, t.state.brooms[0].at]; };
  assert.deepEqual(go('left'), ['move', 'right', 2]); assert.deepEqual(go('right'), ['move', 'left', 0]); assert.equal(go('pour')[0], 'empty'); assert.equal(go('fetch')[0], 'no-well'); assert.equal(go('stop')[0], 'stop');
  for (const r of ROOMS) { assert.equal(!!r.lanes[1].mirror, ['mirror', 'both'].includes(r.chapter)); assert.ok(!r.lanes[0].mirror); } assert.match(W.lane(ROOMS.find(r => r.chapter === 'mirror'), 1, R.newState(ROOMS.find(r => r.chapter === 'mirror'))), /hears left as right/);
});
test('sealed words cannot be changed, and gaps can be empty', () => {
  const r = room('topped-up'); assert.ok(R.validSpell(r, ['pour', null, 'pour', 'left'])); assert.ok(!R.validSpell(r, ['fetch', null, 'pour', null])); assert.ok(!R.validSpell(r, ['pour', 'jump', 'pour', null]));
});
test('a test waits at a gap', () => {
  const t = R.newTest(room('topped-up'), room('topped-up').spell); assert.ok(R.stepTest(t)); assert.ok(R.atGap(t)); assert.equal(R.stepTest(t), false); assert.equal(t.state.outcome, null);
});
test('changing a word goes back to just before it, and keeps what came earlier', () => {
  const r = room('two-trips'), good = SOLUTIONS['two-trips'].split(' '), bad = good.slice(); bad[5] = 'left';
  for (const slot of [0, 1, 5, 6]) {
    const t = run(r, bad); assert.ok(t.state.outcome); R.changeWord(t, slot, good[slot]);
    const fresh = R.newTest(r, t.spell); for (let i = 0; i < Math.min(slot, t.past.length); i++) R.stepTest(fresh);
    assert.deepEqual(t.state, fresh.state); assert.equal(t.state.outcome, null); assert.ok(t.past.length <= slot);
  }
  const t = run(r, bad); R.changeWord(t, 5, 'right'); while (R.stepTest(t)); assert.equal(t.state.outcome, 'win');
  const loop = R.newTest(make('. T1', 1), ['fetch', 'pour']); for (let i = 0; i < 7; i++) R.stepTest(loop); R.changeWord(loop, 1, 'stop'); assert.equal(loop.past.length, 1); assert.equal(loop.state.pointer, 1);
});
test('a spell with no Stop goes round and floods', () => {
  const t = run(make('W+T1', 1), 'fetch pour fetch');
  assert.equal(t.state.outcome, 'spill'); assert.equal(t.past.length, 5); assert.equal(t.last.at, 1); assert.match(W.outcome(t).text, /Word 2, Pour, made Bristle spill/);
});
test('Stop too soon shows what is missing, and Stop works anywhere', () => {
  const t = run(make('W+T1', 1), 'fetch stop pour');
  assert.equal(t.state.outcome, 'early'); assert.deepEqual(R.shortfall(t.room, t.state), [{ lane: 0, tile: 0, fill: 0, needs: 1 }]);
  assert.match(W.outcome(t).text, /has 0 of 1/); assert.equal(run(make('W+T1', 1), 'fetch pour stop fetch').state.outcome, 'win');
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
  const both = { lanes: [0, 1].map(() => ({ broom: 'twig', tiles: R.parseLane('T1'), start: 1, full: true })) };
  both.lanes[1].tiles = R.parseLane('W+T1');
  const s = run(both, 'pour fetch'); assert.equal(s.state.outcome, 'spill'); assert.deepEqual(types(s), ['empty', 'spill']);
});
test('a repeated state is reported but does not end the test', () => {
  const t = R.newTest(make('. T1', 1), ['fetch', 'pour']);
  R.stepTest(t); assert.equal(t.last.repeated, false);
  R.stepTest(t); assert.equal(t.last.repeated, true); assert.equal(t.state.outcome, null); assert.ok(R.stepTest(t));
});
test('undo brings back the exact state and words before any step, spill or Stop', () => {
  for (const [id, words] of [['topped-up', 'pour fetch pour fetch'], ['two-trips', SOLUTIONS['two-trips']], ['staggered', 'fetch right stop pour pour pour']]) {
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
