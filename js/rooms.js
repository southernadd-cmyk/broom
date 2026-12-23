// The rooms. Reference solutions are kept in tests/solutions.cjs, which the game never loads.
// Tiles: W well, T1/T2 a tub needing that many buckets, . empty. start counts from 1.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'));
  else root.BroomRooms = factory(root.BroomRules);
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';
  const CHAPTERS = { bench: 'The apprentice\'s bench', pantry: 'The potion pantry' };
  const lane = (broom, tiles, start, full = false) => ({ broom, tiles: R.parseLane(tiles), start, full });
  const ROOMS = [
    {
      id: 'one-bucket', chapter: 'bench', name: 'One bucket, please', slots: 3, starter: ['fetch', 'pour', 'fetch'],
      goal: 'Fill the tub with one bucket, then stop the broom.',
      story: 'The spell gets the broom going. But which word makes it stop? I have forgotten!',
      lanes: [lane('bristle', 'W+T1', 1)],
      hints: ['After its last word, the spell starts again from the first. The tub only needs one bucket.', 'Change word 3 to Stop.'],
    },
    {
      id: 'far-tub', chapter: 'bench', name: 'The far tub', slots: 5,
      goal: 'Carry one bucket to the far tub, then stop.',
      story: 'This time the tub is right across the room. One word, one hop.',
      lanes: [lane('bristle', 'W . T1', 1)],
      hints: ['Pour only works when the broom is beside the tub. Count the hops from the well.', 'Words 2 and 3 are both Right.'],
    },
    {
      id: 'topped-up', chapter: 'bench', name: 'All topped up?', slots: 4,
      goal: 'Bristle\'s tub needs two buckets. Twig\'s needs only one.',
      story: 'Now there are two brooms! They both obey the same spell, at the same time.',
      lanes: [lane('bristle', 'W+T2', 1, true), lane('twig', 'T1', 1, true)],
      hints: ['Both buckets start full. Only Bristle has a well, so only Bristle can fill up again.', 'Word 1 is Pour. Word 2 is Fetch, which does nothing for Twig.'],
    },
    {
      id: 'staggered', chapter: 'bench', name: 'The staggered delivery', slots: 6,
      goal: 'Fill both tubs with one bucket each.',
      story: 'Twig has further to go. Will it pour its water on the floor?',
      lanes: [lane('bristle', 'W T1 .', 1), lane('twig', '. . T1', 1, true)],
      hints: ['A broom with no tub beside it keeps its water when you say Pour.', 'Word 3 is Pour. It fills Bristle\'s tub, and Twig keeps its water for later.'],
    },
    {
      id: 'opposite-ends', chapter: 'bench', name: 'Opposite ends', slots: 6,
      goal: 'Fill both tubs with one bucket each.',
      story: 'They need to go opposite ways, but they both hear the same word.',
      lanes: [lane('bristle', 'W T1', 1), lane('twig', 'T1 W', 2)],
      hints: ['A broom at the end of its lane stays put. Twig cannot go any further right.', 'Word 2 is Right: Bristle moves and Twig stays. Word 4 is Left.'],
    },
    {
      id: 'two-trips', chapter: 'bench', name: 'Two trips', slots: 8,
      goal: 'Bristle has two tubs to fill. Twig has one.',
      story: 'Twig will finish first. Then it must not cause any trouble!',
      lanes: [lane('bristle', 'T1 W T1', 2), lane('twig', 'T1 . .', 1, true)],
      hints: ['Twig has no well, so once its bucket is empty it cannot spill anything.', 'Words 1 to 3 are Fetch, Left, Pour. Then take Bristle back to the well.'],
    },
    {
      id: 'fussy-tubs', chapter: 'pantry', name: 'The fussy tubs', slots: 8,
      goal: 'Bristle\'s tub needs two buckets. Twig\'s needs only one.',
      story: 'When one of them is at its tub, the other is at its well. Oh dear.',
      lanes: [lane('bristle', 'W T2', 2, true), lane('twig', 'T1 W', 2)],
      hints: ['Watch who is at a well each time you say Fetch. The other broom gets nothing.', 'Word 1 is Pour, while Bristle is already at its tub. Word 2 is Fetch, for Twig.'],
    },
    {
      id: 'master-back', chapter: 'pantry', name: 'The master is back', slots: 9,
      goal: 'Fill both tubs with one bucket each, before the master looks in.',
      story: 'I can hear his boots on the stairs. Take your time, though. He is very slow.',
      lanes: [lane('bristle', 'T1 W .', 1), lane('twig', 'W . T1', 1)],
      hints: ['They get their water at different times, so you will need Fetch twice.', 'Words 1 to 3 are Fetch, Right, Fetch. Now both buckets are full.'],
    },
  ];
  return { ROOMS, CHAPTERS };
});
