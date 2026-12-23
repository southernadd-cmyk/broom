// Checks rooms while writing them: node tools/solve.cjs
// Tries every way to fill each room's gaps. For each room: the answers, and the fewest steps in any of
// them where the two brooms do different things. A spell with Stop in it always ends in its first pass.
'use strict';
const R = require('../js/rules.js');
function solve(room) {
  const gaps = R.gaps(room), answers = []; let uneven = Infinity;
  for (let n = 0; n < 5 ** gaps.length; n++) {
    const spell = room.spell.slice(); let k = n; for (const g of gaps) { spell[g] = R.WORDS[k % 5]; k = Math.floor(k / 5); }
    let state = R.newState(room), u = 0;
    for (let i = 0; i < spell.length && !state.outcome; i++) { const r = R.step(room, spell, state); state = r.state; if (new Set(r.events.map(e => e.type)).size > 1) u++; }
    if (state.outcome === 'win') { answers.push(spell.join(' ')); uneven = Math.min(uneven, u); }
  }
  return { answers, uneven, tries: 5 ** gaps.length };
}
module.exports = { solve };
if (require.main === module) for (const room of require('../js/rooms.js').ROOMS) {
  const s = solve(room); console.log(`${room.name}: ${s.answers.length} of ${s.tries} work, brooms differ on ${s.uneven} steps | ${s.answers.join(' | ')}`);
}
