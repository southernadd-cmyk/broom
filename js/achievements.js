// Achievements for the Switch Game Hub (switch/docs/game-achievements.md): which ones a player's own
// progress has earned, as messages. The list players see is in hub.config.json. Words and rules only;
// hub.js sends them. The hub ignores repeats, so these can be worked out again at any time.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BroomAchievements = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const unlock = id => ({ type: 'hub-achievement-unlocked', achievementId: id });
  const step = (event, id) => ({ type: 'hub-achievement-progress', eventId: event, occurrenceId: String(id) });

  // done: the ids of the rooms solved. rooms: every room. chapters: every chapter.
  function signals(done, rooms, chapters) {
    const all = test => rooms.filter(test).every(r => done.includes(r.id)), out = done.map(id => step('room-solved', id));
    if (all(r => !chapters[r.chapter].rules.length)) out.push(unlock('master-impressed'));
    if (all(r => r.chapter === 'loop')) out.push(unlock('round-and-round'));
    if (all(r => r.chapter === 'mirror')) out.push(unlock('backwards-twig'));
    return out;
  }
  return { signals };
});
