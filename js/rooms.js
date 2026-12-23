// The rooms. Reference answers are kept in tests/solutions.cjs, which the game never loads.
// Tiles: W well, T1/T2 a tub needing that many buckets, . empty. start counts from 1.
// Spell: the words are sealed and cannot be changed. Each ? is a gap for the player to fill.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'));
  else root.BroomRooms = factory(root.BroomRules);
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';
  const CHAPTERS = { bench: 'The apprentice\'s bench', pantry: 'The potion pantry', laundry: 'The laundry' };
  const lane = (broom, tiles, start, full = false) => ({ broom, tiles: R.parseLane(tiles), start, full });
  const room = (id, chapter, name, spell, bristle, twig, goal, story, hints) => ({ id, chapter, name, spell: spell.split(' ').map(w => w === '?' ? null : w), lanes: [lane('bristle', ...bristle), lane('twig', ...twig)], goal, story, hints });
  const ROOMS = [
    room('topped-up', 'bench', 'All topped up?', 'pour ? pour ?', ['W+T2', 1, true], ['T1', 1, true],
      'Bristle\'s tub needs two buckets. Twig\'s needs only one.', 'Both brooms obey every word, and I have forgotten two of them! What stops them?',
      ['Only Bristle has a well, so only Bristle can fill up again.', 'The last word is Stop. After that, the spell would start again.']),
    room('opposite-ends', 'bench', 'Opposite ends', '? ? ? left pour stop', ['W T1', 1], ['T1 W', 2],
      'Fill both tubs with one bucket each.', 'They need to go opposite ways, but they both hear the same word.',
      ['A broom at the end of its lane stays put. A broom with no tub beside it keeps its water.', 'Word 2 is Right. Bristle moves, and Twig cannot.']),
    room('staggered', 'bench', 'The staggered delivery', '? right ? ? pour stop', ['W T1 .', 1], ['. . T1', 1, true],
      'Fill both tubs with one bucket each.', 'Twig has further to go. Will it pour its water on the floor?',
      ['Twig keeps its water if you say Pour too early.', 'Word 3 is Pour, for Bristle.']),
    room('two-trips', 'bench', 'Two trips', '? ? pour right fetch ? ? stop', ['T1 W T1', 2], ['T1 . .', 1, true],
      'Bristle has two tubs to fill. Twig has one.', 'Twig will finish first. Then it must not cause any trouble!',
      ['Twig has no well, so once its bucket is empty it cannot spill.', 'Word 2 is Left, to Bristle\'s first tub.']),
    room('fussy-tubs', 'pantry', 'The fussy tubs', 'pour ? ? ? fetch ? pour stop', ['W T2', 2, true], ['T1 W', 2],
      'Bristle\'s tub needs two buckets. Twig\'s needs only one.', 'When one of them is at its tub, the other is at its well. Oh dear.',
      ['Watch who is at a well each time you say Fetch. The other broom gets nothing.', 'Word 2 is Fetch, for Twig.']),
    room('too-full', 'pantry', 'Mind the wall', '? ? ? right ? right pour stop', ['W T2', 2, true], ['. . . W+T1', 1, true],
      'Bristle\'s tub needs two buckets. Twig\'s needs only one.', 'Twig is a long way from anywhere. It will spend some time bumping into things.',
      ['Bristle is already at its tub with a full bucket. Twig keeps its water.', 'Word 2 is Left, to take Bristle to its well.']),
    room('master-back', 'pantry', 'The master is back', '? ? ? right ? left ? pour stop', ['T1 W .', 1], ['W . T1', 1],
      'Fill both tubs with one bucket each.', 'I can hear his boots on the stairs. Take your time, though. He is very slow.',
      ['They get their water at different times, so you need Fetch twice.', 'Word 3 is Fetch, for Bristle.']),
    room('waste-not', 'pantry', 'Leave it to Twig', '? ? ? ? left ? left pour stop', ['T1 . . .', 4, true], ['T1 W+T1', 1],
      'Twig has two tubs to fill. Bristle has one.', 'Bristle has the longest walk in the house. Twig can be busy while it waits.',
      ['Once Twig is at its well, it can fill that tub and its bucket without moving. Bristle just keeps its water.', 'Word 1 is Right. Bristle cannot go any further that way.']),
    room('long-way', 'laundry', 'The long way round', '? ? ? pour right right ? ? stop', ['. T1 . W', 4], ['W . . T1', 1],
      'Fill both tubs with one bucket each.', 'Bristle goes left. Twig goes right. The spell cannot do both at once.',
      ['Twig is safe against its wall while Bristle walks left.', 'Words 2 and 3 are the same.']),
    room('back-forth', 'laundry', 'Back and forth', '? ? ? left ? ? left pour stop', ['T1 . W', 1], ['. W+T1 .', 3],
      'Fill both tubs with one bucket each.', 'Twig starts on the wrong side of everything. Typical.',
      ['Both brooms start by going the same way, even though Twig cannot move.', 'Word 5 is Fetch, for Twig. Bristle is already full.']),
    room('two-for-you', 'laundry', 'Two for you', 'fetch ? ? ? ? right ? left ? stop', ['T2 W', 2], ['W . T1', 1],
      'Bristle\'s tub needs two buckets. Twig\'s needs only one.', 'Bristle has to come and go. Every time it does, Twig comes too.',
      ['Twig\'s bucket stays full until it is beside its tub.', 'Word 5 is Fetch, for Bristle\'s second bucket.']),
    room('great-flood', 'laundry', 'The great flood', 'fetch ? ? ? ? pour left ? ? stop', ['T1 T1 W', 3], ['W T1', 1],
      'Bristle has two tubs to fill. Twig has one.', 'This is the spell that started it all. The master is watching. No pressure.',
      ['Bristle fills the nearer tub first. Twig must not have water when it meets its full tub.', 'Word 4 is Right. It takes Bristle back to its well.']),
  ];
  return { ROOMS, CHAPTERS };
});
