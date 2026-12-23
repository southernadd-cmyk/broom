// What the game says about each step. Every result is said in words, never by colour or sound alone.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'));
  else root.BroomWords = factory(root.BroomRules);
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';
  const LABEL = { fetch: 'Fetch', pour: 'Pour', left: 'Left', right: 'Right', stop: 'Stop' };
  const BROOM = { bristle: 'Bristle', twig: 'Twig' };
  const name = (room, i) => BROOM[room.lanes[i].broom];
  const many = lane => lane.tiles.filter(t => t.tub).length > 1;
  const tubName = (room, i, tile) => name(room, i) + '\'s tub' + (many(room.lanes[i]) ? ' on tile ' + (tile + 1) : '');

  function result(room, i, e, full) {
    const n = name(room, i), heard = room.lanes[i].mirror, its = 'its tub' + (many(room.lanes[i]) ? ' on tile ' + (e.tile + 1) : '');
    switch (e.type) {
      case 'fill': return n + ' filled its bucket.';
      case 'already-full': return n + '\'s bucket was already full.';
      case 'no-well': return n + ' has no well here' + (full ? ' and keeps its water.' : '.');
      case 'move': return heard ? n + ' heard "' + e.dir + '" and hopped ' + e.dir + '.' : n + ' hopped ' + e.dir + '.';
      case 'wall': return heard ? n + ' heard "' + e.dir + '", but stayed put at the end.' : n + ' stayed put at the end of the lane.';
      case 'pour': return n + ' poured into ' + its + '. ' + (e.fill === e.needs ? 'It is full.' : 'It has ' + e.fill + ' of ' + e.needs + '.');
      case 'spill': return n + ' spilled! ' + 'Its tub was already full.';
      case 'empty': return n + '\'s bucket is empty, so nothing happened.';
      case 'no-tub': return n + ' has no tub here and keeps its water.';
      case 'stop': return n + ' stopped.';
    }
    throw new Error(e.type);
  }
  const results = t => t.last ? t.last.events.map((e, i) => result(t.room, i, e, t.state.brooms[i].full)) : [];

  // The line beside the portrait: who says it, how they look, and the words.
  const missing = t => R.shortfall(t.room, t.state).map(s => tubName(t.room, s.lane, s.tile) + ' has ' + s.fill + ' of ' + s.needs + '.').join(' ');
  const toGo = t => { const n = R.shortfall(t.room, t.state).reduce((a, s) => a + s.needs - s.fill, 0); return n + (n === 1 ? ' bucket' : ' buckets') + ' to go'; };
  // Which time round the last word was said.
  const round = t => Math.max(1, Math.ceil(t.past.length / t.spell.length));
  function outcome(t) {
    const loop = t.room.loop, L = t.last, word = L && (loop ? 'Round ' + round(t) + ', word ' : 'Word ') + (L.at + 1) + ', ' + LABEL[L.word];
    if (t.state.outcome === 'win' && loop) return { who: 'apprentice', mood: 'happy', text: 'It worked! At the end of round ' + round(t) + ' every tub was exactly full, so the brooms are resting.' };
    if (t.state.outcome === 'win') return { who: 'apprentice', mood: 'happy', text: 'It worked! Every tub is exactly full, and nobody spilled a drop.' };
    if (t.state.outcome === 'early') return { who: 'apprentice', mood: 'worried', text: word + ', came too soon. ' + missing(t) };
    if (t.state.outcome === 'spill') return { who: 'wizard', mood: 'cross', text: word + ', made ' + L.events.map((e, i) => e.type === 'spill' ? name(t.room, i) : null).filter(Boolean).join(' and ') + ' spill. My floor!' + (!loop && t.past.length > t.spell.length ? ' Nothing stopped the spell, so it began again.' : '') };
    if (!L) return { who: 'apprentice', mood: 'worried', text: t.room.story };
    if (L.repeated && loop) return { who: 'apprentice', mood: 'worried', text: 'They are going round in circles, and nothing will ever change. Still ' + toGo(t) + '.' };
    if (L.repeated) return { who: 'apprentice', mood: 'worried', text: word + '. Everything is just as it was before. The spell is going round in circles.' };
    if (t.state.pointer === 0 && loop) return { who: 'apprentice', mood: 'worried', text: 'That was round ' + round(t) + '. ' + toGo(t) + '. Round again!' };
    if (t.state.pointer === 0) return { who: 'apprentice', mood: 'shocked', text: word + '. That was the last word, so the spell starts again!' };
    return { who: 'apprentice', mood: 'worried', text: word + '.' };
  }

  // The whole lane in words, for speech, screen readers and the picture's label.
  function lane(room, i, state) {
    const l = room.lanes[i], b = state.brooms[i];
    const tiles = l.tiles.map((t, j) => {
      const has = []; if (t.well) has.push('a well'); if (t.tub) has.push('a tub with ' + b.fill[j] + ' of ' + t.tub);
      return 'Tile ' + (j + 1) + ': ' + (has.join(' and ') || 'empty') + '.';
    });
    return name(room, i) + ' is on tile ' + (b.at + 1) + ' of ' + l.tiles.length + ' with ' + (b.full ? 'a full' : 'an empty') + ' bucket. ' + (l.mirror ? 'It hears left as right, and right as left. ' : '') + tiles.join(' ');
  }
  const spell = s => 'The spell is: ' + s.map((w, i) => (i + 1) + ', ' + (w ? LABEL[w] : 'a gap')).join('. ') + '.';
  const tubs = (room, i, state) => { const t = room.lanes[i].tiles.map((t, j) => t.tub ? state.brooms[i].fill[j] + ' of ' + t.tub : null).filter(Boolean); return (t.length > 1 ? 'Tubs: ' : 'Tub: ') + t.join(', '); };
  return { LABEL, BROOM, name, result, results, outcome, round, lane, spell, tubs };
});
