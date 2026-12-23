'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { ROOMS, CHAPTERS } = require('../js/rooms.js'), { signals } = require('../js/achievements.js');
const { achievements } = JSON.parse(fs.readFileSync(path.join(__dirname, '../hub.config.json'), 'utf8'));
const earned = done => { const s = signals(done, ROOMS, CHAPTERS); return achievements.filter(a => a.progress ? new Set(s.filter(m => m.eventId === a.progress.event).map(m => m.occurrenceId)).size >= a.progress.target : s.some(m => m.achievementId === a.id)).map(a => a.id); };
const ids = test => ROOMS.filter(test).map(r => r.id);
test('achievements are earned by the rooms solved', () => {
  assert.deepEqual(earned([]), []);
  assert.deepEqual(earned([ROOMS[0].id]), ['first-spell']);
  assert.deepEqual(earned(ids(r => !CHAPTERS[r.chapter].rules.length)), ['first-spell', 'ten-tidy-rooms', 'master-impressed']);
  assert.deepEqual(earned(ids(r => r.chapter === 'loop')), ['first-spell', 'round-and-round']);
  assert.deepEqual(earned(ids(r => r.chapter === 'mirror')), ['first-spell', 'backwards-twig']);
  assert.ok(!earned(ROOMS.slice(1).map(r => r.id)).includes('every-room'));
  assert.deepEqual(earned(ROOMS.map(r => r.id)), achievements.map(a => a.id));
});
test('the last one asks for every room there is', () => assert.equal(achievements.at(-1).progress.target, ROOMS.length));
