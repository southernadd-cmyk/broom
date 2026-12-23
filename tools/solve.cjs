// Checks rooms while writing them: node tools/solve.cjs
// For each room: the shortest winning spell, how many winning spells fit its slots, and the fewest
// steps in any of them where the two brooms do different things (0 means the room is not a real
// two-broom puzzle). A spell with Stop in it always ends in its first pass, so one pass is enough.
'use strict';
const R = require('../js/rules.js');
const MOVES = R.WORDS.filter(w => w !== 'stop');

function solve(room) {
  let layer = new Map([[key(R.newState(room)), { state: R.newState(room), ways: 1, uneven: 0, path: [] }]]);
  let shortest = null, ways = 0, uneven = Infinity;
  for (let used = 0; used < room.slots; used++) {
    const next = new Map(), spare = room.slots - used - 1;   // slots after Stop can hold any word
    for (const n of layer.values()) {
      if (!R.shortfall(room, n.state).length) {
        ways += n.ways * 5 ** spare; uneven = Math.min(uneven, n.uneven);
        if (!shortest) shortest = [...n.path, 'stop'];
      }
      for (const w of MOVES) {
        const r = R.step(room, [w, w], n.state); if (r.state.outcome) continue;
        const state = { ...r.state, pointer: 0 }, k = key(state), u = n.uneven + (new Set(r.events.map(e => e.type)).size > 1 ? 1 : 0), old = next.get(k);
        if (old) { old.ways += n.ways; old.uneven = Math.min(old.uneven, u); }
        else next.set(k, { state, ways: n.ways, uneven: u, path: [...n.path, w] });
      }
    }
    layer = next;
  }
  return { shortest, ways, uneven };
}
const key = s => JSON.stringify(s.brooms);
module.exports = { solve };
if (require.main === module) {
  for (const room of require('../js/rooms.js').ROOMS) {
    const s = solve(room);
    console.log(`${room.name} (${room.slots} slots): ${s.shortest ? s.shortest.join(' ') : 'NO SOLUTION'} | ${s.ways} winning spells of ${5 ** room.slots} | brooms differ on at least ${s.uneven} steps`);
  }
}
