// The rooms. Reference answers are kept in tests/solutions.cjs, which the game never loads.
// Tiles: W well, T1/T2 a tub needing that many buckets, . empty. start counts from 1.
// Spell: the words are sealed and cannot be changed. Each ? is a gap for the player to fill.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'));
  else root.BroomRooms = factory(root.BroomRules);
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';
  // Rules that only some chapters have: a title, how it is explained the first time, and a short reminder.
  const RULES = {
    loop: { title: 'No more Stop', text: ['There is no Stop in these rooms. The spell goes round and round.', 'At the end of each round, the brooms look at the tubs. If every tub is exactly full, they rest, and you have won. If not, they start another round.'], short: 'There is no Stop. The brooms rest if every tub is exactly full at the end of a round.' },
    mirror: { title: 'Twig hears it backwards', text: ['Twig has been standing on its head. It hears Left as Right, and Right as Left.', 'Bristle still hears every word properly. Fetch, Pour and Stop are the same for both.'], short: 'Twig hears Left as Right, and Right as Left.' },
  };
  // The first three chapters are the story. The others have rules of their own.
  // One rule opens everything: solve any OPENS rooms in a chapter, and the next chapter opens, with all its rooms.
  const OPENS = 2;
  const CHAPTERS = {
    bench: { name: 'The apprentice\'s bench', rules: [] }, pantry: { name: 'The potion pantry', rules: [] }, laundry: { name: 'The laundry', rules: [] },
    loop: { name: 'Round and round', rules: ['loop'] }, mirror: { name: 'Backwards Twig', rules: ['mirror'] },
    deep: { name: 'Further round', rules: ['loop'] }, both: { name: 'Round and backwards', rules: ['loop', 'mirror'] },
  };
  const lane = (broom, tiles, start, full = false) => ({ broom, tiles: R.parseLane(tiles), start, full });
  const room = (id, chapter, name, spell, bristle, twig, goal, story, hints) => ({ id, chapter, name, spell: spell.split(' ').map(w => w === '?' ? null : w), lanes: [lane('bristle', ...bristle), { ...lane('twig', ...twig), mirror: CHAPTERS[chapter].rules.includes('mirror') }], goal, story, hints, loop: CHAPTERS[chapter].rules.includes('loop') });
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
    room('after-you', 'bench', 'After you', '? ? ? ? fetch right pour stop', ['W+T1 .', 2], ['. W T1', 1],
      'Fill both tubs with one bucket each.', 'They cannot both be at a well at once. Somebody will have to wait.',
      ['Let Bristle finish first. Twig is stuck against its wall anyway.', 'Word 4 is Right, which brings Twig to its well.']),
    room('scenic-route', 'bench', 'The scenic route', '? fetch left left ? ? pour ?', ['T1 . W .', 4], ['. W+T1 . .', 1, true],
      'Fill both tubs with one bucket each.', 'Twig is one hop from its tub, and it is going to miss it completely.',
      ['While Bristle walks left, Twig cannot move.', 'Word 5 is Pour, for Bristle.']),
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
    room('second-helping', 'pantry', 'A second helping', 'pour ? ? right fetch right ? ? ?', ['W T2', 2, true], ['. W . T1', 1],
      'Bristle\'s tub needs two buckets. Twig\'s needs only one.', 'Bristle wants more. Twig has not even had its first one yet.',
      ['Bristle can wait at its tub with a full bucket while Twig walks.', 'Word 3 is Fetch, for Bristle.']),
    room('back-for-more', 'pantry', 'Back for more', 'fetch left ? ? ? pour ? pour ?', ['T2 W', 2], ['W T1', 1, true],
      'Bristle\'s tub needs two buckets. Twig\'s needs only one.', 'Whenever one of them is at a tub, the other one is at a well. I think they do it on purpose.',
      ['Twig pours while Bristle is fetching its second bucket.', 'Word 4 is Right. It takes Bristle to its well, and Twig to its tub.']),
    room('long-way', 'laundry', 'The long way round', '? ? ? pour right right ? ? stop', ['. T1 . W', 4], ['W . . T1', 1],
      'Fill both tubs with one bucket each.', 'Bristle goes left. Twig goes right. The spell cannot do both at once.',
      ['Twig is safe against its wall while Bristle walks left.', 'Words 2 and 3 are the same.']),
    room('back-forth', 'laundry', 'Back and forth', '? ? ? left ? ? left pour stop', ['T1 . W', 1], ['. W+T1 .', 3],
      'Fill both tubs with one bucket each.', 'Twig starts on the wrong side of everything. Typical.',
      ['Both brooms start by going the same way, even though Twig cannot move.', 'Word 5 is Fetch, for Twig. Bristle is already full.']),
    room('two-for-you', 'laundry', 'Two for you', 'fetch ? ? ? ? right ? left ? stop', ['T2 W', 2], ['W . T1', 1],
      'Bristle\'s tub needs two buckets. Twig\'s needs only one.', 'Bristle has to come and go. Every time it does, Twig comes too.',
      ['Twig\'s bucket stays full until it is beside its tub.', 'Word 5 is Fetch, for Bristle\'s second bucket.']),
    room('rinse-repeat', 'laundry', 'Rinse and repeat', '? ? ? ? fetch left pour right ? ?', ['T1 . W', 3], ['W T2', 1],
      'Twig\'s tub needs two buckets. Bristle\'s needs only one.', 'Ten words. I have started writing them on my sleeve.',
      ['Twig goes to its tub twice. Bristle drifts across in between.', 'Word 3 is Pour, for Twig.']),
    room('spin-cycle', 'laundry', 'The spin cycle', '? ? ? pour ? right ? pour ?', ['. . W+T2 .', 4, true], ['. . W+T1', 1],
      'Bristle\'s tub needs two buckets. Twig\'s needs only one.', 'Poor Twig has been pressed up against that wall all morning.',
      ['Bristle can finish before Twig has gone anywhere at all.', 'Word 2 is Pour, for Bristle.']),
    room('great-flood', 'laundry', 'The great flood', 'fetch ? ? ? ? pour left ? ? stop', ['T1 T1 W', 3], ['W T1', 1],
      'Bristle has two tubs to fill. Twig has one.', 'This is the spell that started it all. The master is watching. No pressure.',
      ['Bristle fills the nearer tub first. Twig must not have water when it meets its full tub.', 'Word 4 is Right. It takes Bristle back to its well.']),

    room('three-words', 'loop', 'Three little words', '? ? ?', ['W+T2 .', 2], ['. . W+T1', 3],
      'No Stop here. Bristle needs two buckets, and Twig one.', 'Three words, said over and over. Twig is ready to start. Bristle is not!',
      ['Once its tub is full, Twig must get away from it before the next Pour.', 'The last word is Left. It helps both of them.']),
    room('take-turns', 'loop', 'Taking turns', '? ? ? ?', ['T1 . W', 1, true], ['W T1', 2],
      'No Stop here. One bucket for each tub.', 'One of them has water now. The other will be ready next time round.',
      ['Bristle can pour in round 1, and Twig in round 2.', 'Word 1 is Pour. Word 3 is Fetch, for Twig.']),
    room('there-and-back', 'loop', 'There and back', '? ? ? ?', ['. W+T2 .', 2], ['W+T1 T1', 1, true],
      'No Stop here. Two buckets for Bristle, two tubs for Twig.', 'Twig needs to end up somewhere new. How, if the words are always the same?',
      ['A broom that bumps into a wall does not go as far as one that hops.', 'The last two words are Left, then Right. They bring Bristle home, but not Twig.']),
    room('long-way-home', 'loop', 'The long way home', '? ? ? ? ?', ['W+T1 . . .', 2], ['. . T1 W', 1, true],
      'No Stop here. One bucket for each tub.', 'Bristle will be done in no time. Then what is it supposed to do?',
      ['Twig ends each round one tile further along than the last.', 'Word 1 is Left. It brings Bristle to its tub.']),
    room('all-at-once', 'loop', 'All at once', '? ? ? ? ?', ['. . W+T2', 3], ['T1 . W .', 4],
      'No Stop here. Bristle needs two buckets, and Twig one.', 'Bristle is sitting on everything it needs. Twig is not sitting on anything.',
      ['Bristle can fill its whole tub in the first round, without moving.', 'Words 2 and 4 are both Pour.']),
    room('never-ending', 'loop', 'The never-ending spell', '? ? ? ? ?', ['T1 W .', 1], ['T3 W', 1, true],
      'No Stop here. Twig needs three buckets, and Bristle one.', 'Three buckets for Twig! And Bristle must somehow stay out of trouble.',
      ['In every round, Twig must fetch at its well and pour at its tub.', 'Words 1 and 5 are both Right. Bristle drifts away from its tub.']),

    room('wrong-way', 'mirror', 'The wrong way round', '? ? ? ? stop', ['. W T1', 3], ['W T1 .', 3, true],
      'One bucket each. Twig goes the wrong way.', 'I said left, Twig. LEFT. Oh, never mind.',
      ['Twig already has water, and its tub is on its left. So which word does it need?', 'Word 1 is Left, to take Bristle to its well.']),
    room('mirror-pour', 'mirror', 'One at a time', '? ? ? ? ? stop', ['W+T1 .', 2, true], ['T1 W . .', 2],
      'One bucket each. Twig goes the wrong way.', 'One comes home as the other goes out. A little dance!',
      ['Twig can fill its tub first, while Bristle waits by the wall.', 'Word 2 is Right. Twig goes left, and Bristle cannot move.']),
    room('passing-by', 'mirror', 'Passing by', '? ? ? ? ? stop', ['. T1 . W', 1, true], ['T1 . W', 3],
      'One bucket each. Twig goes the wrong way.', 'They are walking towards each other. Mind the buckets!',
      ['Both brooms can get where they need to go with the same word.', 'Words 2 and 4 are both Right.']),
    room('trading-places', 'mirror', 'Trading places', '? ? ? ? ? ? stop', ['. W+T1 .', 3], ['W+T1 . . .', 2],
      'One bucket each. Twig goes the wrong way.', 'As soon as one of them gets home, it has to leave again.',
      ['Twig can finish first, while Bristle leans on its wall.', 'Word 1 is Right. It takes Twig to its tub.']),
    room('see-saw', 'mirror', 'The see-saw', '? ? ? ? ? ? stop', ['. W+T1 . .', 3], ['W+T1 . .', 3, true],
      'One bucket each. Twig goes the wrong way.', 'One goes in and the other goes out. I am getting dizzy.',
      ['Bristle finishes first, and then has to get out of the way.', 'Word 1 is Left, to take Bristle to its tub.']),
    room('upside-down', 'mirror', 'Upside down', '? ? ? ? ? ? stop', ['. W+T1 . .', 4], ['W T1 . .', 3, true],
      'One bucket each. Twig goes the wrong way.', 'No sealed words but the last. The master says this one is impossible. He is smiling.',
      ['Twig can finish its tub before Bristle has even started walking.', 'Word 1 is Right. Bristle bumps the wall, and Twig goes to its tub.']),

    room('on-the-way', 'deep', 'On the way', '? ? ?', ['W+T1 . .', 1], ['. T1 W T1', 1, true],
      'No Stop here. One bucket for Bristle. Two tubs for Twig.', 'Twig has a long way to go. It may as well be useful on the way.',
      ['Twig can do a different job in each round, if it moves a little every time.', 'Word 3 is Right. It also takes Bristle safely away from its tub.']),
    room('one-step-back', 'deep', 'One step back', '? ? ? ?', ['W . T1 .', 1, true], ['T1 W . .', 2, true],
      'No Stop here. One bucket for each tub.', 'Twig\'s tub is behind it. Bristle\'s is ahead. We need to go both ways at once!',
      ['Both buckets are full already. Does anybody need to fetch?', 'Words 3 and 4 are both Right.']),
    room('in-step', 'deep', 'Falling into step', '? ? ? ? ?', ['. W+T3 .', 3, true], ['W+T1 .', 1],
      'No Stop here. Bristle needs three buckets, and Twig one.', 'Bristle has a lot to do. Twig has hardly anything to do, which is worse.',
      ['After it bumps into a wall, a broom can do exactly the same thing in every round.', 'Words 3 and 4 are both Left.']),
    room('long-goodbye', 'deep', 'The long goodbye', '? ? ? ? ? ?', ['. . T1 W+T2', 1, true], ['T1 W . .', 2],
      'No Stop here. Two tubs for Bristle, and one for Twig.', 'Six words, and not one of them sealed. The master has gone to fetch a chair.',
      ['Twig can finish in round 1, then wander off while Bristle is still arriving.', 'Words 5 and 6 are both Right.']),

    room('two-jobs', 'deep', 'Two jobs', '? ? ? ? ? ?', ['W T3', 2], ['W+T1 T1 . .', 3, true],
      'No Stop here. Three buckets for Bristle, two tubs for Twig.', 'Bristle has one big job. Twig has two small ones, and it keeps forgetting the second.',
      ['Bristle does the same thing in every round after the first. Twig does not.', 'Word 2 is Right, which takes Bristle back to its tub.']),
    room('five-rounds', 'deep', 'Five times round', '? ? ? ? ? ?', ['. . W+T3 .', 3], ['. T1 W+T1', 2, true],
      'No Stop here. Three buckets for Bristle, two tubs for Twig.', 'Five rounds! The master has put his feet up. He has asked for a biscuit.',
      ['Bristle takes two rounds to find its feet, and then it never misses.', 'Words 5 and 6 are both Left.']),
    room('get-ready', 'both', 'Get ready', '? ? ?', ['. W+T3', 2], ['W+T3 . .', 3, true],
      'No Stop, and Twig goes the wrong way. Three buckets each.', 'Round and round AND backwards? I need to sit down.',
      ['The end of one round can get you ready for the start of the next.', 'Word 1 is Right. Bristle bumps the wall, and Twig comes home.']),
    room('late-start', 'both', 'A late start', '? ? ? ?', ['W+T3 . .', 3, true], ['W+T2 . . .', 1, true],
      'No Stop, and Twig goes the wrong way. Bristle needs three.', 'Bristle does nothing for ages, and then it does everything at once.',
      ['A broom that comes to its tub with a full bucket can fill it twice in one round.', 'Words 1 and 3 are both Pour.']),
    room('drifting-apart', 'both', 'Drifting apart', '? ? ? ? ?', ['. W+T3 . .', 2, true], ['W+T1 . . .', 2],
      'No Stop, and Twig goes the wrong way. Bristle needs three.', 'Every round they end up further from each other. I hope they are still friends.',
      ['Twig drifts away from its tub. Bristle drifts to its wall, which holds it in step.', 'Word 1 is Right. It brings Twig to its tub.']),
    room('head-start', 'both', 'A head start', '? ? ? ? ? ?', ['W+T2 . . .', 2, true], ['. T1 W .', 4, true],
      'No Stop, and Twig goes the wrong way. Bristle needs two.', 'Bristle is quick and Twig is slow. Neither of them is any help.',
      ['Bristle can finish in round 1. Twig needs two more rounds to get home.', 'Words 2 and 4 are both Pour.']),
    room('worlds-apart', 'both', 'Worlds apart', '? ? ? ? ? ?', ['T1 . W .', 4], ['W+T3 . .', 1, true],
      'No Stop, and Twig goes the wrong way. Twig needs three.', 'They could not be further from agreeing about anything.',
      ['Twig can fill its whole tub in the first round.', 'Word 6 is Left. It brings Bristle one tile nearer each time.']),
    room('last-word', 'both', 'The last word', '? ? ? ? ? ?', ['T1 W+T1 . .', 3, true], ['. W+T2 .', 1],
      'No Stop, and Twig goes the wrong way. Two buckets each.', 'The master wrote this one himself. He says nobody has ever solved it. He says it a lot.',
      ['Bristle does something different in every one of the four rounds.', 'Words 1 and 3 are both Pour. At first, neither of them does anything.']),
  ];
  // Optional Master challenges use familiar lanes, but change one broom's
  // starting situation and, where possible, unseal an additional word. Their
  // verified answers differ from the originals; no campaign room is changed.
  function master(source, name, unseal, which, start, full, story, hints) {
    const original = ROOMS.find(r => r.id === source);
    const spell = original.spell.slice(); if (unseal != null) spell[unseal - 1] = null;
    const lanes = original.lanes.map((l, i) => ({ ...l, tiles: l.tiles.map(t => ({...t})),
      ...(i === which ? { start, full } : {}) }));
    return { ...original, id: 'master-' + source, source, name, spell, lanes, story, hints };
  }
  const MASTER_ROOMS = [
    master('staggered', 'A different delivery', 5, 0, 3, true,
      'Bristle starts at the far wall with a full bucket. A different word is missing this time!',
      ['Bristle can wait against the right wall while Twig reaches its tub.', 'Word 1 is Right.']),
    master('two-trips', 'The other end', 4, 1, 3, true,
      'Twig has wandered to the wrong end. Bristle still has two tubs to fill.',
      ['Let Twig travel left with its full bucket while Bristle goes back for more.', 'Word 2 is Right.']),
    master('scenic-route', 'One more detour', 2, 0, 2, false,
      'Bristle starts between the tub and the well, with an empty bucket.',
      ['Bristle must reach the well before visiting its tub.', 'Word 1 is Right.']),
    master('too-full', 'Not quite at the well', 6, 1, 3, false,
      'Twig is close to its well, but starts empty. Bristle still needs two buckets.',
      ['Bristle begins beside its tub. Twig needs its well before it can pour.', 'Word 6 is Fetch.']),
    master('never-ending', 'Third time lucky', null, 0, 3, true,
      'Bristle starts at the far end, already full. Twig needs three buckets, but Bristle must wait for its moment.',
      ['Twig can pour in each round while Bristle gradually moves left towards its tub.', 'Word 1 is Pour.']),
    master('upside-down', 'The other way up', null, 1, 1, false,
      'Twig has turned up at its well with an empty bucket. It still hears the directions backwards.',
      ['Fill Twig’s tub first. Bristle can move towards its well while Twig moves towards its tub.', 'Word 1 is Fetch.']),
    master('two-jobs', 'A shift at the well', null, 1, 1, false,
      'Twig starts empty beside its well and first tub. It must finish both jobs before Bristle has finished its three buckets.',
      ['Twig can fill its first tub without moving, then reach its other tub in the next round.', 'Word 1 is Fetch.']),
    master('last-word', 'Across the workshop', null, 0, 1, false,
      'Bristle starts at its first tub with an empty bucket. Twig hears everything backwards and the spell never stops.',
      ['Get Bristle to its well first. A later word brings it back to its first tub while Twig reaches its own well.', 'Word 1 is Right.']),
  ];
  // Two short, original practice rooms. They explain the advanced rules
  // early and have independent progress; no story chapter is unlocked here.
  const PRACTICE_ROOMS = [
    room('practice-loop', 'loop', 'Twice round', 'left ? ? pour', ['W T2', 2], ['W T2 .', 1],
      'Fill both tubs with two buckets. No Stop: the spell repeats until every tub is exactly full at the end of a round.',
      'Bristle starts at its tub. Twig starts at its well. Get them into the same rhythm.',
      ['The sealed Left takes Bristle to its well; Twig stays by the wall. Then both need to fill their buckets and reach their tubs.', 'Words 2 and 3 are Fetch and Right.']),
    room('practice-mirror', 'mirror', 'Opposite directions', '? ? ? pour stop', ['W T1', 2], ['T1 W', 1],
      'Fill both tubs exactly. Twig hears Left as Right and Right as Left.',
      'Bristle starts at the right-hand tub; Twig starts at the left-hand tub. One word can send both to their wells.',
      ['Send both to their wells before filling the buckets. Twig hears Left as Right.', 'Words 1, 2 and 3 are Left, Fetch and Right.']),
  ];
  return { ROOMS, MASTER_ROOMS, PRACTICE_ROOMS, CHAPTERS, RULES, OPENS };
});
