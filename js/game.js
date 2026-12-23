// Broom, Stop! — screens, settings, saves and the switch scanner. The rules are in rules.js.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const R = BroomRules, W = BroomWords, Scene = BroomScene, { ROOMS, CHAPTERS } = BroomRooms;
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };

  // ── Saves and preferences ─────────────────────────────────
  const store = GameStore.createStore(GameStore.profileFrom(location.search, window), localStorage);
  const scan = ScanCore.defaultPrefs();
  const voice = { enabled: true, voiceName: null, voiceIndex: 0, rate: 1, pitch: 1, volume: 1 };
  const audio = { effects: true, music: false };
  const display = { contrast: null, text: null, motion: null };   // null follows the hub or the device
  const take = (to, from, keys) => { if (from && typeof from === 'object') for (const k of keys) if (from[k] !== undefined && (to[k] === null || typeof from[k] === typeof to[k])) to[k] = from[k]; };
  (function load() {
    const p = store.read('prefs') || {}, d = store.read('display') || {};
    take(scan, p.scan, Object.keys(scan)); take(voice, p.voice, Object.keys(voice)); take(audio, p.audio, Object.keys(audio));
    for (const k of Object.keys(display)) if (typeof d[k] === 'boolean') display[k] = d[k];
  })();
  const savePrefs = () => { store.write('prefs', { scan, voice, audio }); store.write('display', display); };
  // Progress: the rooms solved, the room being played, and the spell last written in each room.
  const saved = store.read('progress') || {};
  const progress = { version: 1, done: ROOMS.map(r => r.id).filter(id => Array.isArray(saved.done) && saved.done.includes(id)), current: null, spells: {} };
  for (const r of ROOMS) if (saved.spells && R.validSpell(r, saved.spells[r.id])) progress.spells[r.id] = saved.spells[r.id];
  const isDone = i => progress.done.includes(ROOMS[i].id), isOpen = i => i === 0 || isDone(i) || isDone(i - 1);
  { const i = ROOMS.findIndex(r => r.id === saved.current); if (i >= 0 && isOpen(i)) progress.current = saved.current; }
  const saveProgress = () => store.write('progress', progress);

  // ── Display ───────────────────────────────────────────────
  const HIGHLIGHTS = { yellow: '#ffd23f', cyan: '#3fe0ff', white: '#ffffff', pink: '#ff7ad9' };
  const media = q => !!window.matchMedia && window.matchMedia(q).matches;
  const highContrast = () => display.contrast ?? hub.display.highContrast ?? media('(prefers-contrast: more)');
  const largeText = () => display.text ?? !!hub.display.largeText;
  const moving = () => display.motion ?? !(hub.display.reducedMotion || media('(prefers-reduced-motion: reduce)'));
  function applyDisplay() {
    const root = document.documentElement;
    root.classList.toggle('hc', highContrast()); root.classList.toggle('large-text', largeText());
    const c = HIGHLIGHTS[hub.display.highlight]; if (c) root.style.setProperty('--highlight', c); else root.style.removeProperty('--highlight');
    paint();
  }

  // ── Speech, sound, the hub and the scanner ────────────────
  const speech = GameSpeech.createSpeech(voice, {
    synth: window.speechSynthesis || null, Utterance: window.SpeechSynthesisUtterance || null,
    setTimer: (f, ms) => setTimeout(f, ms), clearTimer: id => clearTimeout(id),
    // Screen readers hear game messages through the live region when the game's own speech is off.
    announce: text => { if (!voice.enabled) { const a = $('announcer'); a.textContent = ''; a.textContent = text; } },
  });
  const sound = BroomSound.createSound(audio);
  const hub = HubBridge.createBridge(window, scan, voice, {
    onSettings() { if (!voice.enabled) speech.cancel(); scanner.prefsChanged({ fromHub: true }); },
    onDisplay() { applyDisplay(); },
  });
  const scanner = ScanCore.createScanner({
    prefs: scan, now: () => performance.now(), setTimer: (f, ms) => setTimeout(f, ms), clearTimer: id => clearTimeout(id),
    speak: (text, done) => speech.speak(text, done), say: text => speech.speak(text), render: drawHighlight, isHidden: () => document.hidden,
  });
  // A long reading: Auto Scan waits for it, and any choice made meanwhile ends it.
  const speakHeld = text => { scanner.hold(); speech.speak(text, () => scanner.release()); };
  function drawHighlight(s) {
    for (const e of document.querySelectorAll('.scan-hi, .scan-paused')) e.classList.remove('scan-hi', 'scan-paused');
    const item = s.items[s.index];
    if (item) { item.el.classList.add('scan-hi'); if (s.braked) item.el.classList.add('scan-paused'); item.el.scrollIntoView({ block: 'nearest' }); }
    $('scan-status').textContent = item ? item.label : s.parked ? 'Parked. Press Enter to start scanning.' : scan.mode === 'auto' ? 'Scanning' : 'Space to scan';
  }

  // ── Showing a screen ──────────────────────────────────────
  // show({title, goal, paragraphs, choices: [{id, label, speak, icon, disabled, act}], cards: act(slot), room, wide, name, keepId, say, redraw})
  function show(spec) {
    const cls = document.body.classList;
    cls.toggle('room', !!spec.room); cls.toggle('page', !spec.room); cls.toggle('wide', !!spec.wide); cls.toggle('title', !!spec.isTitle);
    $('screen-title').textContent = spec.title; document.title = spec.isTitle ? 'Broom, Stop!' : spec.title + ' · Broom, Stop!';
    $('goal').textContent = spec.goal || '';
    $('body').replaceChildren(...(spec.paragraphs || []).map(t => typeof t === 'string' ? el('p', t) : el('p', t.note, 'note'))); $('body').hidden = !(spec.paragraphs || []).length;
    const items = spec.room ? drawStrip(spec) : [];
    const buttons = spec.choices.map(c => {
      const b = el('button', undefined, 'btn'); b.type = 'button'; b.disabled = !!c.disabled;
      if (c.icon) { const im = el('img'); im.alt = ''; im.src = Scene.icon(c.icon); b.append(im); }
      b.append(el('span', c.label));
      return item(b, c);
    });
    $('choices').replaceChildren(...buttons.map(i => i.el)); $('choices').className = buttons.length > 4 ? 'six' : '';
    items.push(...buttons);
    paint();
    if (spec.redraw) scanner.update(items, { focusId: spec.keepId ?? null, say: spec.say ?? null });
    else {
      if (document.activeElement !== $('screen-title')) $('screen-title').focus({ preventScroll: true });
      scanner.open(items, { keepId: spec.keepId ?? null, say: spec.say ?? null });
    }
  }
  function item(b, c) {
    const act = () => { scanner.stop(); scanner.release(); c.act(); };
    b.addEventListener('click', act);
    return { id: c.id, label: c.label, speak: c.speak, disabled: c.disabled, el: b, activate: act };
  }

  // ── The room being played ─────────────────────────────────
  let play = null;   // {i, room, spell, mode, test, editing, anim, face}
  function drawStrip(spec) {
    const s = $('strip'), n = play.spell.length, items = [];
    s.style.setProperty('--n', n); s.style.setProperty('--narrow', n <= 4 ? n : n === 5 || n === 6 || n === 9 ? 3 : 4); s.className = n < 7 ? 'short' : '';
    s.replaceChildren(...play.spell.map((w, i) => {
      const li = el('li'), card = el(spec.cards ? 'button' : 'div', undefined, 'card'), im = el('img'); im.alt = ''; im.src = Scene.icon(w);
      card.append(el('span', i + 1, 'no'), im, el('b', W.LABEL[w])); li.append(card);
      const ended = play.test && play.test.state.outcome;
      if (play.test && play.test.state.pointer === i) { li.className = 'next'; li.prepend(el('span', ended ? 'Ended here' : 'Next', 'tab')); }
      if (play.editing === i) { li.className = 'editing'; li.prepend(el('span', 'Changing', 'tab')); }
      if (spec.cards) { card.type = 'button'; items.push(item(card, { id: 'slot' + i, label: 'Slot ' + (i + 1) + ': ' + W.LABEL[w], act: () => spec.cards(i) })); }
      return li;
    }));
    return items;
  }
  // The lanes are built once for each room, then only their words and pictures change.
  function buildLanes() {
    $('lanes').replaceChildren(...play.room.lanes.map((l, i) => {
      const f = el('figure', undefined, 'lane'), who = el('div', undefined, 'who'), view = el('div', undefined, 'view'), c = el('canvas'); c.setAttribute('role', 'img');
      who.append(el('b', W.name(play.room, i)), el('span')); view.append(c); f.append(who, view, el('p', undefined, 'result')); return f;
    }));
  }
  const shownState = () => play.test ? play.test.state : R.newState(play.room);
  function paint(time = performance.now() / 1000) {
    if (document.body.classList.contains('title')) { Scene.drawTitle($('picture'), moving() ? time : 0, allDone() ? 'wizard' : 'apprentice', allDone() ? 'pleased' : 'shocked'); return; }
    if (!play || !document.body.classList.contains('room')) { if (!document.body.classList.contains('wide')) Scene.drawTitle($('picture'), 0, pageFace[0], pageFace[1]); return; }
    const state = shownState(), a = play.anim, t = a ? Math.min(1, (performance.now() - a.at) / a.ms) : 1;
    [...$('lanes').children].forEach((f, i) => {
      const c = f.querySelector('canvas'), box = c.parentNode;
      Scene.drawLane(c, { aspect: box.clientWidth / (box.clientHeight || 1), room: play.room, lane: i, before: a ? a.before : state, after: state, event: play.test && play.test.last ? play.test.last.events[i] : null, outcome: state.outcome, t, time: moving() ? time : 0, contrast: highContrast() });
    });
  }
  let pageFace = ['apprentice', 'worried'];
  function drawWords(say) {
    const state = shownState(), results = play.test ? W.results(play.test) : [];
    [...$('lanes').children].forEach((f, i) => {
      f.querySelector('.who span').textContent = 'Bucket: ' + (state.brooms[i].full ? 'full' : 'empty');
      f.querySelector('.result').textContent = results[i] || '';
      f.querySelector('canvas').setAttribute('aria-label', W.lane(play.room, i, state));
      f.classList.toggle('spilled', state.outcome === 'spill' && play.test.last.events[i].type === 'spill');
    });
    $('status').textContent = say.text; Scene.drawFace($('face'), say.who, say.mood);
  }
  // One loop draws movement; it never decides anything. With reduced motion it only draws on change.
  let lastDraw = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (play && play.anim && now - play.anim.at >= play.anim.ms) { play.anim = null; paint(); return; }
    if (!moving() || document.hidden) return;
    if ((play && play.anim) || now - lastDraw > 120) { lastDraw = now; paint(); }
  }

  const roomTitle = i => 'Room ' + (i + 1) + ': ' + ROOMS[i].name;
  function enter(i) {
    const room = ROOMS[i];
    play = { i, room, spell: (progress.spells[room.id] || R.blankSpell(room)).slice(), mode: 'board', test: null, editing: null, anim: null };
    progress.current = room.id; saveProgress(); buildLanes(); showBoard(null, true);
  }
  // Every room screen has the same title, goal, lanes and strip. Only the words and buttons change.
  function roomScreen(spec, line) { drawWords(line); show({ title: roomTitle(play.i), goal: play.room.goal, room: true, ...spec }); }

  function showBoard(keepId = null, arriving = false) {
    Object.assign(play, { mode: 'board', test: null, editing: null, anim: null });
    roomScreen({ keepId, say: arriving ? roomTitle(play.i) + '. ' + play.room.goal + ' ' + play.room.story : null, choices: [
      { id: 'edit', label: 'Edit spell', act: () => showEdit() }, { id: 'test', label: 'Test spell', act: startTest },
      { id: 'hint', label: 'Goal and hint', act: () => showHint(0) }, { id: 'pause', label: 'Pause', act: () => showPause(() => showBoard('pause')) },
    ] }, { who: 'apprentice', mood: 'worried', text: play.room.story });
  }
  function showEdit(keepId = null, say = null, line = null) {
    Object.assign(play, { mode: 'edit', test: null, editing: null, anim: null });
    roomScreen({ keepId, say: say ?? (keepId ? null : 'Choose a word to change.'), cards: showPicker, choices: [
      { id: 'test', label: 'Test spell', act: startTest }, { id: 'back', label: 'Back', act: () => showBoard('edit') },
    ] }, line || { who: 'apprentice', mood: 'worried', text: 'Choose a card to change its word. Both brooms obey every word.' });
  }
  function showPicker(slot) {
    Object.assign(play, { mode: 'pick', editing: slot });
    const now = 'Slot ' + (slot + 1) + ' is ' + W.LABEL[play.spell[slot]] + '.';
    roomScreen({ say: now + ' Choose a word.', choices: [
      ...['fetch', 'pour', 'left', 'right', 'stop'].map(w => ({ id: w, label: W.LABEL[w], icon: w, act: () => {
        play.spell[slot] = w; progress.spells[play.room.id] = play.spell.slice(); saveProgress(); showEdit('slot' + slot);
      } })),
      { id: 'back', label: 'Back', act: () => showEdit('slot' + slot) },
    ] }, { who: 'apprentice', mood: 'worried', text: now + ' What should it say?' });
  }
  function showHint(level) {
    const text = level ? play.room.hints[level - 1] : play.room.goal;
    const whole = () => play.room.goal + ' ' + play.room.lanes.map((_, i) => W.lane(play.room, i, shownState())).join(' ') + ' ' + W.spell(play.spell);
    play.mode = 'hint';
    roomScreen({ say: level ? 'Hint ' + level + '. ' + text : 'Goal. ' + text, choices: [
      ...(level < 2 ? [{ id: 'more', label: level ? 'Second hint' : 'Give me a hint', act: () => showHint(level + 1) }] : [{ id: 'more', label: 'First hint', act: () => showHint(1) }]),
      { id: 'read', label: 'Read the room and spell', act: () => speakHeld(whole()) }, { id: 'back', label: 'Back', act: () => showBoard('hint') },
    ] }, { who: 'apprentice', mood: level ? 'happy' : 'worried', text: level ? 'Hint ' + level + ': ' + text : play.room.story });
  }

  // ── Testing the spell ─────────────────────────────────────
  function startTest() { Object.assign(play, { mode: 'test', test: R.newTest(play.room, play.spell), editing: null, anim: null }); showTest({ first: true }); }
  const nextWord = () => W.LABEL[play.spell[play.test.state.pointer]];
  function showTest({ first = false, keepId = null, say = null, redraw = false } = {}) {
    const t = play.test, line = W.outcome(t), end = t.state.outcome, last = play.i === ROOMS.length - 1;
    const pause = { id: 'pause', label: 'Pause', act: () => { play.anim = null; showPause(() => showTest({ keepId: 'pause' })); } };
    const undo = { id: 'undo', label: 'Undo Step', act: undoStep }, reset = { id: 'reset', label: 'Reset test', act: () => { startTest(); } }, back = { id: 'edit', label: 'Back to edit', act: backToEdit };
    const choices = end === 'win' ? [last ? { id: 'next', label: 'Finish', act: showFinale } : { id: 'next', label: 'Next room', act: () => enter(play.i + 1) }, { id: 'replay', label: 'Replay', act: () => showBoard() }, { id: 'exit', label: exitLabel(), act: exitGame }]
      : end ? [undo, reset, back, pause]
        : [{ id: 'step', label: 'Step: ' + nextWord(), icon: play.spell[t.state.pointer], act: doStep }, undo, reset, back, pause];
    roomScreen({ choices, keepId, redraw, say: say ?? (first ? line.text + ' The first word is ' + nextWord() + '.' : null) }, line);
  }
  function doStep() {
    const t = play.test;
    // While the brooms are moving, a Step does nothing and is not remembered for later.
    if (play.anim) { showTest({ redraw: true, keepId: 'step' }); return; }
    const before = t.state;
    if (!R.stepTest(t)) return;
    if (moving()) play.anim = { before, at: performance.now(), ms: 700 };
    const end = t.state.outcome; sound.step(t.last.events, end);
    if (end === 'win' && !progress.done.includes(play.room.id)) progress.done.push(play.room.id);
    if (end === 'win') { progress.current = (ROOMS[play.i + 1] || play.room).id; saveProgress(); }
    const line = W.outcome(t), words = (end === 'win' || end === 'early' ? [] : W.results(t)).join(' ');
    if (end) showTest({ say: words + ' ' + line.text }); else showTest({ redraw: true, keepId: 'step', say: words + (t.last.repeated || t.state.pointer === 0 ? ' ' + line.text : '') + ' Next: ' + nextWord() + '.' });
  }
  function undoStep() {
    const t = play.test, ended = !!t.state.outcome; play.anim = null;
    const said = R.undoTest(t) ? 'Step undone. Next: ' + nextWord() + '.' : 'Nothing to undo yet.';
    // After a halt or a spill the buttons change, so Undo keeps the highlight on itself.
    showTest(ended ? { keepId: 'undo', say: said } : { redraw: true, keepId: 'undo', say: said });
  }
  // After a failed test, the highlight goes to the word that ended it.
  function backToEdit() {
    const t = play.test, failed = t.state.outcome && t.last ? t.last.at : null;
    if (failed === null) showEdit(); else showEdit('slot' + failed, 'Slot ' + (failed + 1) + ': ' + W.LABEL[play.spell[failed]] + ' ended the test.', { ...W.outcome(t), text: 'Word ' + (failed + 1) + ', ' + W.LABEL[play.spell[failed]] + ', ended the test. You can change any card.' });
  }

  // ── Menus ─────────────────────────────────────────────────
  const allDone = () => progress.done.length === ROOMS.length;
  const exitLabel = () => hub.embedded ? 'Return to hub' : 'Exit game';
  function showMain(keepId = null) {
    const i = ROOMS.findIndex(r => r.id === progress.current), started = i >= 0; play = null;
    show({ isTitle: true, title: 'Broom, Stop!', keepId, say: 'Broom, Stop! Main menu.',
      paragraphs: [allDone() ? 'The floor is dry, and the brooms are resting. The master is nearly smiling.' : 'The brooms are flooding the workshop, and you have forgotten the word that stops them.', { note: 'One spell. Two brooms. Take as long as you like.' }],
      choices: [
        { id: 'play', label: started ? 'Continue: room ' + (i + 1) : 'Play', act: () => enter(started ? i : 0) },
        ...(progress.done.length ? [{ id: 'rooms', label: 'Choose a room', act: () => showRooms(() => showMain('rooms')) }] : []),
        { id: 'how', label: 'How to play', act: () => showHow(0) }, { id: 'settings', label: 'Settings', act: () => showSettings(() => showMain('settings')) },
        { id: 'credits', label: 'Credits', act: showCredits }, { id: 'exit', label: exitLabel(), act: exitGame },
      ] });
  }
  function showRooms(back) {
    show({ title: 'Choose a room', wide: true, say: 'Choose a room.', paragraphs: [{ note: progress.done.length + ' of ' + ROOMS.length + ' rooms solved. Solve a room to open the next one.' }],
      choices: [...ROOMS.map((r, i) => ({ id: r.id, label: (i + 1) + '. ' + (isOpen(i) ? r.name + (isDone(i) ? ' ✓ Solved' : '') : 'Locked'), speak: 'Room ' + (i + 1) + '. ' + r.name + (isDone(i) ? '. Solved' : ''), disabled: !isOpen(i), act: () => enter(i) })), { id: 'back', label: 'Back', act: back }] });
  }
  function showPause(back) {
    pageFace = ['apprentice', 'worried'];
    show({ title: 'Paused', say: 'Paused.', paragraphs: ['Your spell is saved. Nothing moves until you come back.'], choices: [
      { id: 'resume', label: 'Resume', act: back }, { id: 'settings', label: 'Settings', act: () => showSettings(() => showPause(back)) },
      { id: 'rooms', label: 'Choose a room', act: () => showRooms(() => showPause(back)) }, { id: 'main', label: 'Main menu', act: () => showMain() }, { id: 'exit', label: exitLabel(), act: exitGame },
    ] });
  }
  function showFinale() {
    pageFace = ['wizard', 'pleased'];
    const said = ['The master looks at the tubs. He looks at the brooms. He looks at you for a very long time.', '"Dry," he says at last. "Quite dry." It is the nicest thing he has ever said to you.'];
    play = null;
    show({ title: 'The master is impressed', paragraphs: [...said, { note: 'You have solved all ' + ROOMS.length + ' rooms. Many have more than one answer.' }], say: said.join(' '), choices: [
      { id: 'rooms', label: 'Choose a room', act: () => showRooms(() => showMain()) }, { id: 'main', label: 'Main menu', act: () => showMain() }, { id: 'exit', label: exitLabel(), act: exitGame },
    ] });
  }
  const HOW = [
    ['The spell', ['A spell is a row of words. Step says the next word, and every broom obeys it at the same moment.', 'After the last word, the spell starts again. Only Stop ends it.']],
    ['The words', ['Fetch fills an empty bucket at a well. Left and Right hop one tile, or stay put at the end of the lane.', 'Pour empties a full bucket into a tub. With no tub there, the broom keeps its water. If the tub is already full, it spills.']],
    ['Winning', ['Say Stop when every tub is exactly full. Water left in a bucket is fine.', 'If it goes wrong, undo a step or change the spell. Nothing is ever lost, and there is no time limit.']],
    ['Your switches', ['One switch: the highlight moves by itself, and Enter chooses. Space pauses it, if the brake is on.', 'Two switches: Space moves the highlight and Enter chooses.']],
  ];
  function showHow(page, turned = false) {
    const [title, paras] = HOW[page], next = (page + 1) % HOW.length, read = title + '. ' + paras.join(' '); pageFace = ['apprentice', 'happy'];
    show({ title: 'How to play: ' + title, paragraphs: [...paras, { note: 'Page ' + (page + 1) + ' of ' + HOW.length }], keepId: turned ? 'next' : null, say: read, choices: [
      { id: 'next', label: 'Next page: ' + HOW[next][0], act: () => showHow(next, true) }, { id: 'read', label: 'Read this page', act: () => speakHeld(read) }, { id: 'back', label: 'Back', act: () => showMain('how') },
    ] });
  }
  function showCredits() {
    pageFace = ['wizard', 'pleased'];
    show({ title: 'Credits', say: 'Credits.', paragraphs: ['Inspired by the ballad Der Zauberlehrling by Johann Wolfgang von Goethe, first printed in 1798.', 'The words, puzzles, characters and sounds are our own. Some furniture is from the Pixor library (pixor.art), given to the public domain (CC0). Lettering: Lexend, under the SIL Open Font License.'], choices: [{ id: 'back', label: 'Back', act: () => showMain('credits') }] });
  }
  function showSettings(back, keepId = null, say = null) {
    const again = (id, said) => { savePrefs(); applyDisplay(); showSettings(back, id, said); };
    const voices = speech.voices(), cv = speech.currentVoice(), secs = Math.min(5, Math.max(1, Math.round(scan.interval / 1000))), plural = n => n + (n === 1 ? ' second' : ' seconds'), onOff = v => v ? 'On' : 'Off';
    show({ title: 'Settings', wide: true, redraw: keepId !== null, keepId, say: say ?? 'Settings', paragraphs: hub.embedded ? [{ note: 'Auto scan, scan speed, speech and voice are shared with the hub.' }] : [], choices: [
      { id: 'auto', label: 'Auto scan: ' + (scan.mode === 'auto' ? 'On, one switch' : 'Off, two switches'), act: () => {
        scan.mode = scan.mode === 'auto' ? 'manual' : 'auto'; hub.tellScan({ autoScan: scan.mode === 'auto' }); scanner.prefsChanged();
        again('auto', scan.mode === 'auto' ? 'Auto scan on. The highlight moves by itself; Enter chooses.' : 'Auto scan off. Space moves the highlight; Enter chooses.');
      } },
      { id: 'speed', label: 'Scan speed: ' + plural(secs), act: () => { const n = secs % 5 + 1; scan.interval = n * 1000; hub.tellScan({ scanInterval: scan.interval }); again('speed', 'Scan speed ' + plural(n)); } },
      { id: 'tts', label: 'Speech: ' + onOff(voice.enabled), act: () => { voice.enabled = !voice.enabled; if (!voice.enabled) speech.cancel(); hub.tellVoice({ ttsEnabled: voice.enabled }); again('tts', 'Speech ' + onOff(voice.enabled)); } },
      { id: 'voice', label: 'Voice: ' + (cv ? cv.name.replace(/ - .*/, '') : 'system default'), act: () => {
        if (voices.length < 2) { again('voice', 'No other voices on this device'); return; }
        const i = (Math.max(0, voices.indexOf(cv)) + 1) % voices.length; voice.voiceName = voices[i].name; voice.voiceIndex = i; hub.tellVoice({ voiceName: voice.voiceName, voiceIndex: i }); again('voice', 'Voice: ' + voice.voiceName);
      } },
      { id: 'effects', label: 'Sound effects: ' + onOff(audio.effects), act: () => { audio.effects = !audio.effects; again('effects', 'Sound effects ' + onOff(audio.effects)); } },
      { id: 'music', label: 'Music: ' + onOff(audio.music), act: () => { audio.music = !audio.music; sound.music(); again('music', 'Music ' + onOff(audio.music)); } },
      { id: 'contrast', label: 'Contrast: ' + (highContrast() ? 'High' : 'Standard'), act: () => { display.contrast = !highContrast(); again('contrast', highContrast() ? 'High contrast' : 'Standard contrast'); } },
      { id: 'text', label: 'Text size: ' + (largeText() ? 'Large' : 'Standard'), act: () => { display.text = !largeText(); again('text', largeText() ? 'Large text' : 'Standard text size'); } },
      { id: 'motion', label: 'Animation: ' + onOff(moving()), act: () => { display.motion = !moving(); again('motion', 'Animation ' + onOff(moving())); } },
      { id: 'back', label: 'Back', act: back },
    ] });
  }
  function exitGame() {
    saveProgress(); scanner.stop(); speech.cancel(); sound.stop(); play = null;
    if (hub.embedded) { hub.exit(); return; }
    show({ title: 'Game closed', wide: true, paragraphs: ['Your progress is saved. You can close this tab now.'], say: 'Game closed. Your progress is saved.', choices: [{ id: 'menu', label: 'Back to main menu', act: () => { sound.music(); showMain(); } }] });
  }

  // ── Input ─────────────────────────────────────────────────
  document.addEventListener('keydown', e => { if (!e.altKey && !e.ctrlKey && !e.metaKey && scanner.keyDown(e.code, e.repeat)) { e.preventDefault(); if (e.code !== 'Space') sound.music(); } });
  document.addEventListener('keyup', e => { if (scanner.keyUp(e.code)) e.preventDefault(); });
  document.addEventListener('pointerdown', () => sound.music());
  window.addEventListener('blur', () => scanner.clearKeys());
  document.addEventListener('visibilitychange', () => { if (document.hidden) speech.cancel(); else hub.request(); scanner.visibility(); });
  // Tab users: the scan highlight follows keyboard focus, so Enter chooses the button they are on.
  document.addEventListener('focusin', e => { if (!e.target.matches || !e.target.matches(':is(.btn, .card):focus-visible')) return; const it = scanner.state.items.find(i => i.el === e.target); if (it) scanner.focusItem(it.id); });

  window.addEventListener('resize', () => paint());
  hub.start();
  document.body.className = 'page title';
  applyDisplay();
  showMain();
  Scene.onReady(() => paint());
  requestAnimationFrame(frame);
})();
