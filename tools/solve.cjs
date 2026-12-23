// Checks rooms while writing them: node tools/solve.cjs
// Tries every way to fill each room's gaps. For each room: the answers, the fewest steps in any of them where
// the two brooms do different things, and the most rounds. A spell with Stop always ends in its first round;
// in a loop room, a spell that comes back to a moment it has already been in will never end.
'use strict';
const R = require('../js/rules.js');
function solve(room) {
  const words = R.wordsFor(room), n = words.length, gaps = R.gaps(room), answers = []; let uneven = Infinity, rounds = 0;
  for (let c = 0; c < n ** gaps.length; c++) {
    const spell = room.spell.slice(); let k = c; for (const g of gaps) { spell[g] = words[k % n]; k = Math.floor(k / n); }
    let state = R.newState(room), u = 0, r = 0; const seen = new Set();
    while (!state.outcome) {
      if (state.pointer === 0) { const now = JSON.stringify(state); if (seen.has(now) || (r && !room.loop)) break; seen.add(now); r++; }
      const s = R.step(room, spell, state); state = s.state; if (new Set(s.events.map(e => e.type + (e.dir || ''))).size > 1) u++;
    }
    if (state.outcome === 'win') { answers.push(spell.join(' ')); uneven = Math.min(uneven, u); rounds = Math.max(rounds, r); }
  }
  return { answers, uneven, rounds, tries: n ** gaps.length };
}
module.exports = { solve };
if (require.main === module) for (const room of require('../js/rooms.js').ROOMS) {
  const s = solve(room); console.log(`${room.name}: ${s.answers.length} of ${s.tries} work, brooms differ on ${s.uneven} steps, ${s.rounds} rounds | ${s.answers.join(' | ')}`);
}
