// The rules of Broom, Stop! Pure functions: no screen, no clock, no randomness.
// step(room, spell, state) gives the next state and what happened to each broom.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BroomRules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const WORDS = ['fetch', 'pour', 'left', 'right', 'stop'];
  // Two rules that only some rooms have:
  // room.loop: there is no Stop. At the end of each round the brooms rest if every tub is exactly full.
  // lane.mirror: this broom hears Left as Right, and Right as Left.
  const wordsFor = room => room.loop ? WORDS.filter(w => w !== 'stop') : WORDS;
  const heard = (lane, word) => !lane.mirror ? word : word === 'left' ? 'right' : word === 'right' ? 'left' : word;

  // 'W+T2 . T1' -> [{well, tub}]: W is a well, T2 is a tub that needs two buckets, . is an empty tile.
  function parseLane(text) {
    return text.trim().split(/\s+/).map(t => {
      const tile = { well: false, tub: 0 };
      for (const part of t.split('+')) {
        if (part === 'W') tile.well = true;
        else if (/^T[1-9]$/.test(part)) tile.tub = Number(part[1]);
        else if (part !== '.') throw new Error('Unknown tile: ' + t);
      }
      return tile;
    });
  }

  function newState(room) {
    return {
      brooms: room.lanes.map(l => ({ at: l.start - 1, full: !!l.full, fill: l.tiles.map(() => 0) })),
      pointer: 0, outcome: null,   // outcome: null, 'win', 'early' or 'spill'
    };
  }

  // One broom, one word. Events: fill, already-full, no-well, move, wall, pour, spill, empty, no-tub, stop.
  function act(lane, broom, word) {
    const tile = lane.tiles[broom.at], b = { at: broom.at, full: broom.full, fill: broom.fill.slice() };
    const ev = (type, more) => ({ broom: b, event: { type, tile: broom.at, ...more } });
    if (word === 'stop') return ev('stop');
    if (word === 'fetch') {
      if (!tile.well) return ev('no-well');
      if (b.full) return ev('already-full');
      b.full = true; return ev('fill');
    }
    if (word === 'left' || word === 'right') {
      const to = b.at + (word === 'left' ? -1 : 1);
      if (to < 0 || to >= lane.tiles.length) return ev('wall', { dir: word });
      b.at = to; return ev('move', { dir: word });
    }
    if (word === 'pour') {
      if (!b.full) return ev('empty');
      if (!tile.tub) return ev('no-tub');
      b.full = false;
      if (b.fill[b.at] >= tile.tub) return ev('spill');
      b.fill[b.at]++;
      return ev('pour', { fill: b.fill[b.at], needs: tile.tub });
    }
    throw new Error('Unknown word: ' + word);
  }

  // Every tub that is not full yet.
  function shortfall(room, state) {
    const out = [];
    room.lanes.forEach((l, i) => l.tiles.forEach((t, j) => {
      if (t.tub && state.brooms[i].fill[j] < t.tub) out.push({ lane: i, tile: j, fill: state.brooms[i].fill[j], needs: t.tub });
    }));
    return out;
  }

  // Both brooms act on the same word from the same moment. After a halt or a spill nothing more can
  // happen, and the pointer stays on the word that ended the test.
  function step(room, spell, state) {
    if (state.outcome) return { state, word: null, events: [] };
    const word = spell[state.pointer];
    const done = room.lanes.map((l, i) => act(l, state.brooms[i], heard(l, word)));
    const next = { brooms: done.map(d => d.broom), pointer: state.pointer, outcome: null };
    const events = done.map(d => d.event);
    if (word === 'stop') next.outcome = shortfall(room, next).length ? 'early' : 'win';
    else if (events.some(e => e.type === 'spill')) next.outcome = 'spill';
    else if (room.loop && state.pointer === spell.length - 1 && !shortfall(room, next).length) next.outcome = 'win';
    else next.pointer = (state.pointer + 1) % spell.length;
    return { state: next, word, events };
  }

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // A test of one spell, with every step kept so that any of them can be undone. A gap in the spell
  // (null) cannot be said, so the test waits there.
  function newTest(room, spell) { return { room, spell: spell.slice(), state: newState(room), last: null, past: [] }; }
  const atGap = t => !t.state.outcome && t.spell[t.state.pointer] === null;
  function stepTest(t) {
    if (t.state.outcome || atGap(t)) return false;
    const r = step(t.room, t.spell, t.state), at = t.state.pointer;
    const repeated = !r.state.outcome && (same(r.state, t.state) || t.past.some(p => same(p.state, r.state)));
    t.past.push({ state: t.state, last: t.last });
    t.state = r.state; t.last = { word: r.word, at, events: r.events, repeated };
    return true;
  }
  function undoTest(t) {
    const p = t.past.pop(); if (!p) return false;
    t.state = p.state; t.last = p.last; return true;
  }
  // Change one word. The test goes back to just before that word was first said, and past any ending,
  // so everything already worked out before it is kept.
  function changeWord(t, slot, word) {
    if (t.state.outcome) undoTest(t);
    while (t.past.length > slot) undoTest(t);
    t.spell[slot] = word;
  }

  // room.spell holds the sealed words, with null for each gap the player fills.
  const gaps = room => room.spell.map((w, i) => w === null ? i : -1).filter(i => i >= 0);
  const validSpell = (room, s) => Array.isArray(s) && s.length === room.spell.length && s.every((w, i) => room.spell[i] === null ? w === null || wordsFor(room).includes(w) : w === room.spell[i]);

  return { WORDS, wordsFor, parseLane, newState, step, shortfall, newTest, stepTest, undoTest, changeWord, atGap, gaps, validSpell };
});
