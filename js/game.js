// Broom, Stop! — screens, settings, saves and the switch scanner. The rules are in rules.js.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const R = BroomRules, W = BroomWords, Scene = BroomScene, { ROOMS, MASTER_ROOMS, PRACTICE_ROOMS, CHAPTERS, RULES, OPENS } = BroomRooms;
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
  const progress = { version: 1, done: ROOMS.map(r => r.id).filter(id => Array.isArray(saved.done) && saved.done.includes(id)), current: null, spells: {}, rules: Object.keys(RULES).filter(c => Array.isArray(saved.rules) && saved.rules.includes(c)) };
  for (const r of ROOMS) if (saved.spells && R.validSpell(r, saved.spells[r.id])) progress.spells[r.id] = saved.spells[r.id];
  const masterOpen = r => progress.done.includes(r.source);
  const masterSaved = store.read('master') || {};
  const masterProgress = { version: 1, done: MASTER_ROOMS.filter(masterOpen).map(r => r.id).filter(id =>
    Array.isArray(masterSaved.done) && masterSaved.done.includes(id)), spells: {} };
  for (const r of MASTER_ROOMS) if (masterOpen(r) && masterSaved.spells && R.validSpell(r, masterSaved.spells[r.id])) masterProgress.spells[r.id] = masterSaved.spells[r.id];
  const saveMaster = () => store.write('master', masterProgress);
  const practiceSaved = store.read('practice') || {};
  const practiceProgress = { version: 1, done: PRACTICE_ROOMS.map(r => r.id).filter(id =>
    Array.isArray(practiceSaved.done) && practiceSaved.done.includes(id)), spells: {} };
  for (const r of PRACTICE_ROOMS) if (practiceSaved.spells && R.validSpell(r, practiceSaved.spells[r.id])) practiceProgress.spells[r.id] = practiceSaved.spells[r.id];
  const savePractice = () => store.write('practice', practiceProgress);
  const isDone = i => progress.done.includes(ROOMS[i].id);
  // One rule for every chapter: it opens, with all its rooms, when OPENS rooms are solved in the one before.
  // A chapter with a room already solved stays open, so nobody loses anything.
  const ORDER = Object.keys(CHAPTERS), inChapter = c => ROOMS.map((r, i) => r.chapter === c ? i : -1).filter(i => i >= 0), solvedIn = c => inChapter(c).filter(isDone).length;
  const chapterOpen = c => { const k = ORDER.indexOf(c); return k === 0 || solvedIn(c) > 0 || solvedIn(ORDER[k - 1]) >= OPENS; };
  const isOpen = i => chapterOpen(ROOMS[i].chapter);
  { const i = ROOMS.findIndex(r => r.id === saved.current); if (i >= 0 && isOpen(i)) progress.current = saved.current; }
  const saveProgress = () => { store.write('progress', progress); achieve(); };
  const achieve = () => hub.achieve(BroomAchievements.signals(progress.done, ROOMS, CHAPTERS), store.profile);

  // ── Display ───────────────────────────────────────────────
  const HIGHLIGHTS = { yellow: '#ffd23f', cyan: '#3fe0ff', white: '#ffffff', pink: '#ff7ad9' };
  const media = q => !!window.matchMedia && window.matchMedia(q).matches;
  const highContrast = () => display.contrast ?? hub.display.highContrast ?? media('(prefers-contrast: more)');
  const largeText = () => display.text ?? !!hub.display.largeText;
  const moving = () => display.motion ?? !(hub.display.reducedMotion || media('(prefers-reduced-motion: reduce)'));
  function applyDisplay() {
    const root = document.documentElement; root.classList.toggle('motion', moving());
    root.classList.toggle('hc', highContrast()); root.classList.toggle('large-text', largeText());
    const c = HIGHLIGHTS[hub.display.highlight]; if (c) root.style.setProperty('--highlight', c); else root.style.removeProperty('--highlight');
    if (current) paint();
  }

  // ── Speech, sound, the hub and the scanner ────────────────
  const speech = GameSpeech.createSpeech(voice, {
    synth: window.speechSynthesis || null, Utterance: window.SpeechSynthesisUtterance || null,
    setTimer: (f, ms) => setTimeout(f, ms), clearTimer: id => clearTimeout(id),
    // Screen readers hear game messages through the live region when the game's own speech is off.
    announce: text => { if (!voice.enabled || speech.offlineNotice() === 'Offline speech unavailable') { const a = $('announcer'); a.textContent = ''; a.textContent = text; } },
  });
  const sound = BroomSound.createSound(audio);
  const hub = HubBridge.createBridge(window, scan, voice, {
    onSettings() { if (!voice.enabled) speech.cancel(); scanner.prefsChanged({ fromHub: true }); },
    onDisplay() { applyDisplay(); },
  });
  const scanner = ScanCore.createScanner({
    prefs: scan, explicitBrake: hub.explicitBrake, neutral: announceNeutral, now: () => performance.now(), setTimer: (f, ms) => setTimeout(f, ms), clearTimer: id => clearTimeout(id),
    speak: (text, done) => speech.speak(text, done), say: text => speech.speak(text), render: drawHighlight, isHidden: () => document.hidden,
  });
  // A long reading: Auto Scan waits for it, and any choice made meanwhile ends it.
  const speakHeld = text => { scanner.hold(); speech.speak(text, () => scanner.release()); };
  const neutralText = () => scan.mode === 'auto' ? 'Nothing highlighted. Wait for the highlight.' : 'Nothing highlighted. Press your Next switch to move.';
  function announceNeutral() {
    // A silent blank stop must not keep the last control in the live region. Do not call speech:
    // a blank stop is deliberately silent, and must not interrupt a screen or Park announcement.
    const a = $('announcer'); a.textContent = ''; if (!voice.enabled) a.textContent = neutralText();
  }
  function drawHighlight(s) {
    for (const e of document.querySelectorAll('.scan-hi, .scan-paused')) e.classList.remove('scan-hi', 'scan-paused');
    const item = s.items[s.index];
    if (item) { item.el.classList.add('scan-hi'); if (s.braked) item.el.classList.add('scan-paused'); item.el.scrollIntoView({ block: 'nearest' }); }
    document.body.classList.toggle('idle', !item);
    const scanText = item ? item.label : s.parked ? 'Parked. Press your switch to start scanning.' : neutralText();
    const voiceNotice = speech.offlineNotice();
    $('scan-status').textContent = [scanText, voiceNotice].filter(Boolean).join(' · ');
    // The title's notices are in the menu layout, not floating over its heading.
    // Reserve the same neutral line during scanning so choices never move.
    $('title-scan-status').textContent = s.parked ? 'Parked. Press your switch to start scanning.' : neutralText();
    $('title-voice-status').textContent = voiceNotice;
    $('title-voice-status').hidden = !voiceNotice;
  }

  // ── Showing a screen ──────────────────────────────────────
  // show({title, goal, paragraphs, choices: [{id, label, speak, icon, disabled, act}], cards: act(slot), room, won, wide, name, keepId, say, redraw})
  let current = null, lastPlace = null;
  function show(spec) {
    current = spec;
    const cls = document.body.classList;
    cls.toggle('room', !!spec.room); cls.toggle('won', !!spec.won); cls.toggle('failed', !!spec.failed); cls.toggle('rooms', !!spec.rooms);
    // A new place fades in; within a room only the choices change.
    const place = spec.room ? 'room ' + play.room.id : spec.title, fresh = place !== lastPlace; lastPlace = place;
    if (!spec.redraw) for (const [e, name] of [[$('screen'), fresh ? 'enter' : ''], [$('choices'), fresh ? '' : 'swap']]) { e.classList.remove('enter', 'swap'); if (name) { void e.offsetWidth; e.classList.add(name); } } cls.toggle('page', !spec.room); cls.toggle('wide', !!spec.wide); cls.toggle('title', !!spec.isTitle);
    $('screen-title').textContent = spec.title; document.title = spec.isTitle ? 'Broom, Stop!' : spec.title + ' · Broom, Stop!';
    $('goal').textContent = spec.goal || '';
    $('body').replaceChildren(...(spec.paragraphs || []).map(t => typeof t === 'string' ? el('p', t) : el('p', t.note, 'note'))); $('body').hidden = !(spec.paragraphs || []).length;
    const items = spec.room ? drawStrip(spec) : [];
    const buttons = spec.choices.map(c => {
      const b = el('button', undefined, 'btn'); b.type = 'button'; b.dataset.action = c.id; b.disabled = !!c.disabled;
      if (c.main) b.classList.add('main');
      if (c.solved) b.classList.add('solved');
      if (c.picture) { const cv = el('canvas'); cv.setAttribute('aria-hidden', 'true'); c.picture(cv); b.append(cv); }
      if (c.icon) { const im = el('img'); im.alt = ''; im.src = Scene.icon(c.icon); b.append(im); }
      if (c.picture && c.disabled) { const im = el('img', undefined, 'lock'); im.alt = ''; im.src = Scene.icon('lock'); b.append(im); }
      const words = el('span', c.label); if (c.note) words.append(' ', el('small', c.note)); b.append(words);
      return item(b, c);
    });
    $('choices').replaceChildren(...buttons.map(i => i.el)); $('choices').className = spec.picker ? 'words' : '';
    items.push(...buttons);
    paint();
    if (spec.redraw) scanner.update(items, { focusId: spec.keepId ?? null, say: spec.say ?? null });
    else {
      if (document.activeElement !== $('screen-title')) $('screen-title').focus({ preventScroll: true });
      scanner.open(items, { keepId: spec.keepId ?? null, say: spec.say ?? null });
    }
  }
  function item(b, c) {
    // A press that began before this screen appeared belongs to the screen before it, so the scanner
    // ignores it: a press meant for Pause cannot choose something new. A fresh press always works.
    const act = () => { scanner.stop(); scanner.release(); c.act(); };
    b.addEventListener('click', act);
    return { id: c.id, label: c.label, speak: c.speak, disabled: c.disabled, el: b, activate: act };
  }

  // ── The room being played ─────────────────────────────────
  let play = null;   // {i, room, test, picking, running, anim}
  function drawStrip(spec) {
    const s = $('strip'), t = play.test, loop = play.room.loop, n = t.spell.length + (loop ? 1 : 0), items = [], narrow = n > 5 ? Math.ceil(n / 2) : n;
    s.style.setProperty('--n', n); s.style.setProperty('--narrow', narrow); s.className = n < 8 ? 'short' : n > 8 ? 'long' : '';
    s.replaceChildren(...t.spell.map((w, i) => {
      const gap = play.room.spell[i] === null, active = gap && spec.cards, li = el('li', undefined, gap ? 'gap' : 'sealed'), card = el(active ? 'button' : 'div', undefined, 'card'), im = el('img'); im.alt = ''; im.src = Scene.icon(w || 'gap');
      card.append(el('span', i + 1, 'no'), im, el('b', w ? W.LABEL[w] : 'Gap')); if (!gap) card.append(el('span', 'Sealed', 'sr-only')); li.append(card); if (play.fresh === i) li.classList.add('fresh'); if (play.running && t.last && t.last.at === i) li.classList.add('spoken');
      if (play.picking === i) { li.classList.add('editing'); li.prepend(el('span', 'Choose', 'tab')); }
      else if (t.state.pointer === i && play.picking === null) { li.classList.add('next'); li.prepend(el('span', t.state.outcome ? 'Ended here' : 'Next', 'tab')); }
      if (active) { card.type = 'button'; items.push(item(card, { id: 'slot' + i, label: 'Word ' + (i + 1) + ': ' + (w ? W.LABEL[w] : 'gap'), act: () => spec.cards(i) })); }
      return li;
    }));
    if (loop) {
      // The end of the round, where the brooms look at the tubs.
      const li = el('li', undefined, 'round'), im = el('img'), done = t.state.outcome === 'win'; im.alt = ''; im.src = Scene.icon('loop');
      li.append(im, el('b', 'Round ' + (done || t.last && t.state.outcome ? W.round(t) : Math.floor(t.past.length / t.spell.length) + 1)), el('span', done ? 'Full. Rest!' : 'All full? Rest'));
      if (t.last && t.state.pointer === 0 && play.running) li.classList.add('spoken'); s.append(li);
    }
    play.fresh = null; return items;
  }
  // The lanes are built once for each room, then only their words and pictures change.
  function buildLanes() {
    $('lanes').replaceChildren(...play.room.lanes.map((l, i) => {
      const f = el('figure', undefined, 'lane'), who = el('div', undefined, 'who'), view = el('div', undefined, 'view'), c = el('canvas'); c.setAttribute('role', 'img');
      const tag = el('b', W.name(play.room, i), l.broom); if (l.mirror) tag.append(' ⇄', el('i', ' backwards'));
      who.append(tag, el('span')); view.append(c); f.append(who, view, el('p', undefined, 'result')); return f;
    }));
  }
  function paint(time = performance.now() / 1000) {
    if (!document.body.classList.contains('room')) {
      // The workshop fills the page. On wide screens the desk sits left of centre, beside the menu.
      const c = $('picture'), box = c.getBoundingClientRect(); if (!box.width) return;
      const W = Math.min(440, Math.max(210, Math.round(180 * box.width / box.height))), cls = document.body.classList, beside = innerWidth >= 760 && !cls.contains('wide');
      Scene.drawTitle(c, moving() && !cls.contains('wide') ? time : 0, cls.contains('title') ? storyDone() : pageDry, { W, at: Math.round(beside ? Math.max(106, W * .345) : W / 2), height: box.height * (window.devicePixelRatio || 1) }); return;
    }
    const state = play.test.state, a = play.anim, t = a ? Math.min(1, (performance.now() - a.at) / a.ms) : 1;
    [...$('lanes').children].forEach((f, i) => {
      const c = f.querySelector('canvas'), box = c.parentNode; if (!box.clientHeight) return;
      play.W = play.W || Scene.widthFor(play.room, box.clientWidth / box.clientHeight);
      Scene.drawLane(c, { W: play.W, aspect: box.clientWidth / box.clientHeight, height: box.clientHeight * (window.devicePixelRatio || 1), room: play.room, lane: i, before: a ? a.before : state, after: state, event: play.test.last ? play.test.last.events[i] : null, outcome: state.outcome, since: moving() ? (performance.now() - play.since) / 1000 : 99, t, time: moving() ? time : 0, contrast: highContrast() });
    });
  }
  let pageDry = false;
  function drawWords(say) {
    const state = play.test.state, results = W.results(play.test);
    [...$('lanes').children].forEach((f, i) => {
      f.querySelector('.who span').textContent = 'Bucket: ' + (state.brooms[i].full ? 'full' : 'empty') + ' · ' + W.tubs(play.room, i, state);
      f.querySelector('.result').textContent = results[i] || '';
      f.querySelector('canvas').setAttribute('aria-label', W.lane(play.room, i, state));
      f.classList.toggle('spilled', state.outcome === 'spill' && play.test.last.events[i].type === 'spill');
    });
    $('status').textContent = say.text; Scene.drawFace($('face'), say.who, say.mood);
  }
  // One loop draws movement; it never decides anything. With reduced motion it only draws on change.
  let lastDraw = 0, pace = 30;
  function frame(now) {
    requestAnimationFrame(frame);
    if (play && play.anim && now - play.anim.at >= play.anim.ms) { play.anim = null; paint(); return; }
    if (!moving() || document.hidden || document.body.classList.contains('wide')) return;
    if ((play && play.anim) || now - lastDraw > pace) { lastDraw = now; paint(); }
  }

  const roomTitle = i => 'Room ' + (i + 1) + ': ' + ROOMS[i].name;
  const playTitle = () => play.practice ? 'Practice: ' + play.room.name : play.master ? 'Master: ' + play.room.name : roomTitle(play.i);
  function enterPractice(i) {
    const room = PRACTICE_ROOMS[i];
    if (!room) return showPractice(() => showMain('practice'));
    pageDry = false;
    play = { i, room, practice: true, test: R.newTest(room, practiceProgress.spells[room.id] || room.spell),
      picking: null, running: false, anim: null, fresh: null, since: 0 };
    buildLanes();
    const g = unfilled();
    showRoom({ keepId: g < 0 ? 'run' : 'slot' + g, say: playTitle() + '. ' + room.goal + ' ' + room.story + (g < 0 ? ' Run.' : ' Word ' + (g + 1) + ', gap.') });
  }
  function enterMaster(i) {
    const room = MASTER_ROOMS[i];
    if (!room || !masterOpen(room)) return showMaster(() => showRooms(() => showMain('rooms')));
    play = { i, room, master: true, test: R.newTest(room, masterProgress.spells[room.id] || room.spell),
      picking: null, running: false, anim: null, fresh: null, since: 0 };
    buildLanes();
    const g = unfilled();
    showRoom({ keepId: g < 0 ? 'run' : 'slot' + g, say: playTitle() + '. ' + room.goal + ' ' + room.story + (g < 0 ? ' Run.' : ' Word ' + (g + 1) + ', gap.') });
  }
  const unfilled = () => play.test.spell.indexOf(null);
  function enter(i) {
    const room = ROOMS[i], key = CHAPTERS[room.chapter].rules.find(k => !progress.rules.includes(k));
    if (key) {
      const rule = RULES[key], read = rule.title + '. ' + rule.text.join(' '); pageDry = false; play = null; progress.current = room.id;
      show({ title: rule.title, paragraphs: [{ note: 'A new rule' }, ...rule.text], keepId: 'start', say: 'A new rule. ' + read + ' Start.', choices: [
        { id: 'start', main: true, label: 'Start', act: () => { progress.rules.push(key); enter(i); } }, { id: 'read', label: 'Read this again', act: () => speakHeld(read) }, { id: 'back', label: 'Back', act: () => showRooms(() => showMain('rooms')) },
      ] });
      return;
    }
    play = { i, room, test: R.newTest(room, progress.spells[room.id] || room.spell), picking: null, running: false, anim: null, fresh: null, since: 0 };
    progress.current = room.id; saveProgress(); buildLanes();
    // The first gap is lit at once (or Run, when there are none), so the first press already does something.
    const g = unfilled(); showRoom({ keepId: g < 0 ? 'run' : 'slot' + g, say: roomTitle(i) + '. ' + room.goal + ' ' + room.story + (g < 0 ? ' Run.' : ' Word ' + (g + 1) + ', gap.') });
  }

  // The one screen a room is played on. The gaps come first, then Run, Step, Undo (once there is a step to
  // undo) and Menu. A failed test has a screen of its own: see showFail.
  function showRoom({ keepId = null, say = null, redraw = false, line = W.outcome(play.test) } = {}) {
    const t = play.test, end = t.state.outcome, next = t.spell[t.state.pointer]; play.picking = null; play.running = false;
    const undo = { id: 'undo', label: 'Undo', act: undoStep }, menu = { id: 'menu', label: 'Menu', act: () => { play.anim = null; showMenu(); } };
    const choices = end === 'win' ? [play.practice ? { id: 'next', main: true, label: 'Practice rules', act: () => showPractice(() => showMain('practice'), play.room.id) } : play.master ? { id: 'next', main: true, label: 'Master challenges', act: () => showMaster(() => showRooms(() => showMain('rooms')), play.room.id) } : play.i === STORY - 1 ? { id: 'next', main: true, label: 'Finish', act: showFinale } : play.i === ROOMS.length - 1 ? { id: 'next', main: true, label: 'Finish', act: () => showRooms(() => showMain('rooms')) } : isOpen(play.i + 1) ? { id: 'next', main: true, label: 'Next room', act: () => enter(play.i + 1) } : { id: 'next', main: true, label: 'Choose a room', act: () => showChapter(play.room.chapter, () => showMain('rooms')) }, { id: 'again', label: 'Play again', act: replay }, menu]
      : [{ id: 'run', main: true, label: 'Run', act: run }, { id: 'step', label: 'Step' + (next ? ': ' + W.LABEL[next] : ''), act: oneStep }, ...(t.past.length ? [undo] : []), menu];
    drawWords(line);
    show({ title: end === 'win' ? play.practice ? 'Practice solved!' : play.master ? 'Master challenge solved!' : 'Room solved!' : playTitle(), goal: end === 'win' ? play.opened ? 'New chapter open: ' + play.opened + '!' : 'Every tub is exactly full.' : play.room.goal, room: true, won: end === 'win', choices, cards: end === 'win' ? null : pick, keepId, say, redraw });
  }
  function replay() { play.test = R.newTest(play.room, play.test.spell); play.anim = null; play.opened = null; showRoom({ say: 'Ready to play again.' }); }

  // Choosing a word. While there are still gaps, the next one opens by itself; then Run is ready.
  function pick(slot, said = '') {
    play.picking = slot; play.anim = null;
    const now = play.test.spell[slot], ask = 'Word ' + (slot + 1) + (now ? ' is ' + W.LABEL[now] + '. Change it?' : '. What should it say?');
    drawWords({ who: 'apprentice', mood: 'worried', text: ask });
    show({ title: playTitle(), goal: play.room.goal, room: true, picker: true, keepId: R.WORDS[0], say: said + ask + ' ' + W.LABEL[R.WORDS[0]] + '.', choices: [
      ...R.wordsFor(play.room).map(w => ({ id: w, label: W.LABEL[w], icon: w, act: () => write(slot, w) })), { id: 'back', label: 'Back', act: () => showRoom({ keepId: 'slot' + slot }) },
    ] });
  }
  function write(slot, word) {
    R.changeWord(play.test, slot, word); play.fresh = slot;
    if (play.practice) { practiceProgress.spells[play.room.id] = play.test.spell.slice(); savePractice(); }
    else if (play.master) { masterProgress.spells[play.room.id] = play.test.spell.slice(); saveMaster(); }
    else { progress.spells[play.room.id] = play.test.spell.slice(); saveProgress(); }
    const said = 'Word ' + (slot + 1) + ', ' + W.LABEL[word] + '. ', rest = play.test.spell.indexOf(null, slot + 1), gap = rest >= 0 ? rest : unfilled();
    if (gap >= 0) pick(gap, said); else showRoom({ keepId: 'run', say: said + 'Run.' });
  }

  // ── Saying the spell ──────────────────────────────────────
  function takeStep(ms = 640) {
    const t = play.test, before = t.state; if (!R.stepTest(t)) return false;
    play.anim = moving() ? { before, at: performance.now(), ms } : null;
    const end = t.state.outcome; sound.step(t.last.events, end); play.since = performance.now();
    if (end === 'win' && play.practice) {
      if (!practiceProgress.done.includes(play.room.id)) practiceProgress.done.push(play.room.id);
      savePractice();
    } else if (end === 'win' && play.master) {
      if (!masterProgress.done.includes(play.room.id)) masterProgress.done.push(play.room.id);
      saveMaster();
    } else if (end === 'win') { const next = ORDER[ORDER.indexOf(play.room.chapter) + 1], shut = next && !chapterOpen(next); if (!progress.done.includes(play.room.id)) progress.done.push(play.room.id); play.opened = shut && chapterOpen(next) ? CHAPTERS[next].name : null; progress.current = (ROOMS[play.i + 1] && isOpen(play.i + 1) ? ROOMS[play.i + 1] : play.room).id; saveProgress(); }
    return true;
  }
  function atGap(keepId) { const g = play.test.state.pointer; showRoom({ keepId: keepId || 'slot' + g, say: 'The spell stops at word ' + (g + 1) + ', which is a gap.', line: { who: 'apprentice', mood: 'worried', text: 'Word ' + (g + 1) + ' is still a gap. What comes next?' } }); }
  // A failed test: what went wrong, and one choice. Continue puts the brooms back at the start and keeps the
  // spell, with the highlight on the gap nearest to the word that ended it.
  function showFail(title, slot) {
    const line = W.outcome(play.test); play.picking = null; play.running = false; drawWords(line);
    show({ title, goal: 'Your spell is kept.', room: true, failed: true, keepId: 'on', say: title + ' ' + line.text + ' Continue.', choices: [{ id: 'on', main: true, label: 'Continue', act: () => {
      const spell = play.test.spell; play.test = R.newTest(play.room, spell); play.anim = null;
      showRoom({ keepId: 'slot' + slot, say: 'Back to the start. Word ' + (slot + 1) + ', ' + W.LABEL[spell[slot]] + '.', line: { who: 'apprentice', mood: 'worried', text: 'Last time: ' + line.text.replace(' My floor!', '') } });
    } }] });
  }
  function ended() {
    const t = play.test, line = W.outcome(t), end = t.state.outcome;
    if (end === 'win') { showRoom({ keepId: 'next', say: line.text + (play.opened ? ' New chapter open: ' + play.opened + '.' : '') + (play.practice ? ' Practice rules.' : play.master ? ' Master challenges.' : ' Next.') }); return; }
    const gaps = R.gaps(play.room), again = !play.room.loop && t.past.length > t.spell.length, g = again ? gaps[gaps.length - 1] : gaps.filter(i => i <= t.last.at).pop() ?? gaps[0];   // a spell that began again needs a look at its end
    showFail(end === 'spill' ? 'The floor is flooded!' : 'They stopped too soon!', g);
  }
  function oneStep() {
    // While the brooms are moving, a Step does nothing and is not remembered for later.
    if (play.anim) { showRoom({ redraw: true, keepId: 'step' }); return; }
    if (R.atGap(play.test)) { atGap(); return; }
    takeStep(); const t = play.test; if (t.state.outcome) { ended(); return; }
    const next = t.spell[t.state.pointer], line = W.outcome(t);
    showRoom({ redraw: true, keepId: 'step', say: W.results(t).join(' ') + (t.last.repeated || t.state.pointer === 0 ? ' ' + line.text : '') + ' Next: ' + (next ? W.LABEL[next] : 'a gap') + '.' });
  }
  // Run says one word after another, with a single choice on the screen: Pause. It stops at an ending,
  // at a gap, or when the spell is going round in circles.
  function run() {
    if (R.atGap(play.test)) { atGap(); return; }
    play.running = true; play.picking = null; drawWords(W.outcome(play.test));
    // The last word may already have decided the result while its animation is still playing.
    // Pausing in that interval must not bypass the win/fail screen or offer another Run.
    const finish = () => stopRun(play.test.state.outcome ? ended : () => showFail(play.room.loop ? 'They will never rest!' : 'They will never stop!', R.gaps(play.room)[play.room.loop ? 0 : R.gaps(play.room).length - 1]));
    show({ title: playTitle(), goal: play.room.goal, room: true, choices: [{ id: 'hold', main: true, label: 'Pause', act: () => {
      if (play.test.state.outcome || play.test.last?.repeated) { finish(); return; }
      stopRun(() => showRoom({ keepId: 'run', say: 'Paused. Run.' }));
    } }], keepId: 'hold', say: 'Running.' });
    const mine = play, ticket = play.ticket = {};
    const go = () => {
      if (play !== mine || !play.running || play.ticket !== ticket) return;
      if (document.hidden) { setTimeout(go, 500); return; }
      const t = play.test; if (R.atGap(t)) { stopRun(() => atGap()); return; }
      // By the third round the pattern is clear, so the brooms hurry, and only the round is said.
      const n = t.spell.length, round = Math.floor(t.past.length / n) + 1; takeStep(round > 2 ? 380 : 640); drawWords(W.outcome(t)); drawStrip({}); paint();
      if (!t.state.outcome && !t.last.repeated) { if (round < 3) speech.speak(W.LABEL[t.last.word]); else if (t.last.at === 0) speech.speak('Round ' + round); setTimeout(go, round > 2 ? 440 : round > 1 ? 760 : 900); return; }
      setTimeout(() => { if (play === mine && play.running && play.ticket === ticket) finish(); }, moving() ? 700 : 300);
    };
    setTimeout(go, 350);
  }
  function stopRun(then) { play.running = false; then(); }
  function undoStep() {
    play.anim = null; R.undoTest(play.test);
    const more = play.test.past.length > 0; showRoom({ keepId: more ? 'undo' : 'step', redraw: true, say: 'Step undone.' + (more ? '' : ' Back at the start.') });
  }
  function showHint(level) { const text = 'Hint ' + level + ': ' + play.room.hints[level - 1]; play.hint = level; showRoom({ say: text, line: { who: 'apprentice', mood: 'happy', text } }); }

  // ── Menus ─────────────────────────────────────────────────
  const STORY = ROOMS.findIndex(r => CHAPTERS[r.chapter].rules.length), storyDone = () => ROOMS.slice(0, STORY).every((_, i) => isDone(i));
  const exitLabel = () => hub.embedded ? 'Return to hub' : 'Exit game';
  function showMain(keepId = null) {
    const i = ROOMS.findIndex(r => r.id === progress.current), started = i >= 0; play = null;
    show({ isTitle: true, title: 'Broom, Stop!', keepId, say: 'Broom, Stop! Main menu.',
      paragraphs: [storyDone() ? 'The floor is dry, and the brooms are resting. The master is nearly smiling.' : 'The brooms are flooding the workshop, and you have forgotten the word that stops them.', { note: 'One spell. Two brooms. Take as long as you like.' }],
      choices: [
        { id: 'play', label: started ? 'Continue: room ' + (i + 1) : 'Play', act: () => enter(started ? i : 0) },
        { id: 'rooms', label: 'Choose a room', act: () => showRooms(() => showMain('rooms')) },
        { id: 'practice', label: 'Practice rules', act: () => showPractice(() => showMain('practice')) },
        { id: 'how', label: 'How to play', act: () => showHow(0) }, { id: 'settings', label: 'Settings', act: () => showSettings(() => showMain('settings')) },
        { id: 'credits', label: 'Credits', act: showCredits }, { id: 'exit', label: exitLabel(), act: exitGame },
      ] });
  }
  // First a chapter, then one of its rooms: fewer things to scan past than one long list.
  const previewRoom = (room, i) => c => { const state = R.newState(room); Scene.drawLane(c, { room, lane: i % 2, before: state, after: state, event: null, outcome: null, since: 99, t: 1, time: 0, aspect: 2.3, height: 160, contrast: highContrast() }); };
  const preview = i => previewRoom(ROOMS[i], i);
  const rooms = n => n + (n === 1 ? ' room' : ' rooms');
  // What it takes to open the chapter after c, or nothing if it is open already.
  const nextUp = c => { const next = ORDER[ORDER.indexOf(c) + 1]; return next && !chapterOpen(next) ? 'Solve ' + (solvedIn(c) ? rooms(OPENS - solvedIn(c)).replace(' room', ' more room') : 'any ' + rooms(OPENS)) + ' here to open ' + CHAPTERS[next].name + '.' : ''; };
  function showRooms(back, keepId = null) {
    const now = (ROOMS.find(r => r.id === progress.current) || ROOMS[0]).chapter, locked = ORDER.some(c => !chapterOpen(c));
    show({ title: 'Choose a chapter', wide: true, rooms: true, say: 'Choose a chapter.', paragraphs: [{ note: progress.done.length + ' of ' + ROOMS.length + ' rooms solved.' + (locked ? ' Solve any ' + OPENS + ' rooms in a chapter to open the next one.' : '') }], keepId: keepId || (chapterOpen(now) ? now : ORDER[0]), choices: [
      ...ORDER.map(c => { const all = inChapter(c), n = solvedIn(c), open = chapterOpen(c), note = !open ? 'Locked' : n === all.length ? 'Solved ✓' : n + ' of ' + all.length;
        return { id: c, label: CHAPTERS[c].name, note, speak: CHAPTERS[c].name + '. ' + note.replace(' ✓', '') + (/of/.test(note) ? ' solved' : ''), disabled: !open, solved: n === all.length, picture: preview(all[0]), act: () => showChapter(c, back) }; }),
      ...(MASTER_ROOMS.some(masterOpen) ? [{ id: 'master', label: 'Master challenges', note: masterProgress.done.length + ' of ' + MASTER_ROOMS.length,
        speak: 'Master challenges. ' + masterProgress.done.length + ' of ' + MASTER_ROOMS.length + ' solved.',
        picture: previewRoom(MASTER_ROOMS[0], 0), act: () => showMaster(() => showRooms(back, 'master')) }] : []),
      { id: 'back', label: 'Back', act: back },
    ] });
  }
  function showPractice(back, keepId = null) {
    const chosen = PRACTICE_ROOMS.find(r => !practiceProgress.done.includes(r.id)) || PRACTICE_ROOMS[0];
    show({ title: 'Practice rules', wide: true, rooms: true,
      say: 'Practice rules. Try looping spells or mirrored brooms without unlocking any chapters.',
      paragraphs: [{ note: practiceProgress.done.length + ' of ' + PRACTICE_ROOMS.length + ' solved. Your story and Master challenges stay separate.' }],
      keepId: keepId || chosen.id, choices: [
        ...PRACTICE_ROOMS.map((r,i) => {
          const done = practiceProgress.done.includes(r.id), note = done ? 'Solved ✓' : CHAPTERS[r.chapter].name;
          return { id: r.id, label: r.name, note, speak: r.name + '. ' + note.replace(' ✓','') + '. ' + r.goal, solved: done,
            picture: previewRoom(r,i), act: () => enterPractice(i) };
        }), { id: 'back', label: 'Back', act: back },
      ] });
  }
  function showMaster(back, keepId = null, page = null) {
    const opened = MASTER_ROOMS.filter(masterOpen);
    const found = MASTER_ROOMS.find(r => masterOpen(r) && !masterProgress.done.includes(r.id)) || opened[0];
    const size = 4, pages = Math.ceil(MASTER_ROOMS.length / size);
    if (page === null) page = Math.floor(Math.max(0, MASTER_ROOMS.findIndex(r => r.id === (keepId || found?.id))) / size);
    const visible = MASTER_ROOMS.slice(page * size, (page + 1) * size);
    const local = visible.find(r => masterOpen(r) && !masterProgress.done.includes(r.id)) || visible.find(masterOpen);
    const nav = page + 1 < pages ? 'Next challenges' : 'Previous challenges';
    const pageWords = 'Page ' + (page + 1) + ' of ' + pages + '.';
    show({ title: 'Master challenges', wide: true, rooms: true,
      say: 'Master challenges. ' + pageWords + ' Solve the original room to unlock each challenge.',
      paragraphs: [{ note: masterProgress.done.length + ' of ' + MASTER_ROOMS.length + ' solved. ' + pageWords + ' Solve the original room to unlock each challenge.' }],
      keepId: keepId || local?.id || 'page', choices: [
        ...visible.map((r, index) => {
          const i = page * size + index, open = masterOpen(r), done = masterProgress.done.includes(r.id), source = ROOMS.findIndex(q => q.id === r.source) + 1;
          const note = !open ? 'Solve room ' + source : done ? 'Solved ✓' : 'To do';
          return { id:r.id, label:r.name, note, speak:r.name + '. ' + note.replace(' ✓',''), disabled:!open, solved:done,
            picture:previewRoom(r,i), act:()=>enterMaster(i) };
        }), { id:'page', label:nav, act:()=>showMaster(back, null, page === 0 ? 1 : 0) },
        { id:'back', label:'Back', act:back },
      ] });
  }
  function showChapter(c, back) {
    const all = inChapter(c), here = all.find(i => ROOMS[i].id === progress.current) ?? all.find(i => !isDone(i)) ?? all[0];
    show({ title: CHAPTERS[c].name, wide: true, rooms: true, say: CHAPTERS[c].name + '. ' + nextUp(c), paragraphs: [{ note: solvedIn(c) + ' of ' + all.length + ' solved. ' + nextUp(c) }], keepId: ROOMS[here].id, choices: [
      ...all.map(i => { const r = ROOMS[i], note = isDone(i) ? 'Solved ✓' : 'To do'; return { id: r.id, label: (i + 1) + '. ' + r.name, note, speak: 'Room ' + (i + 1) + '. ' + r.name + '. ' + note.replace(' ✓', ''), solved: isDone(i), picture: preview(i), act: () => enter(i) }; }),
      { id: 'back', label: 'Back', act: () => showRooms(back, c) },
    ] });
  }
  function showMenu(keepId = null) {
    pageDry = false; const i = ROOMS.indexOf(play.room), rule = CHAPTERS[play.room.chapter].rules.map(k => RULES[k].short).join(' '), here = play, level = play.hint === 1 ? 2 : 1, back = id => () => { play = here; showMenu(id); };
    const whole = () => play.room.goal + ' ' + (rule ? rule + ' ' : '') + play.room.lanes.map((_, k) => W.lane(play.room, k, play.test.state)).join(' ') + ' ' + W.spell(play.test.spell);
    show({ title: play.practice ? 'Practice menu' : play.master ? 'Master challenge menu' : 'Room ' + (i + 1) + ' menu', keepId, say: keepId ? null : 'Menu.', paragraphs: rule ? [{ note: rule }] : [play.master ? 'Your Master spell is saved separately. Nothing moves until you come back.' : 'Your spell is saved. Nothing moves until you come back.'], choices: [
      { id: 'resume', label: 'Back to the room', act: () => showRoom({ keepId: 'menu' }) }, { id: 'hint', label: level === 1 ? 'Hint' : 'Second hint', act: () => showHint(level) },
      { id: 'read', label: 'Read the room and spell', act: () => speakHeld(whole()) }, { id: 'rooms', label: play.practice ? 'Practice rules' : play.master ? 'Master challenges' : 'Choose a room', act: () => play.practice ? showPractice(back('rooms'), play.room.id) : play.master ? showMaster(back('rooms'), play.room.id) : showRooms(back('rooms')) },
      { id: 'settings', label: 'Settings', act: () => showSettings(back('settings')) }, { id: 'main', label: 'Main menu', act: () => showMain() }, { id: 'exit', label: exitLabel(), act: exitGame },
    ] });
  }
  function showFinale() {
    pageDry = true;
    const said = ['The master looks at the tubs. He looks at the brooms. He looks at you for a very long time.', '"Dry," he says at last. "Quite dry." It is the nicest thing he has ever said to you.'];
    play = null;
    show({ title: 'The master is impressed', paragraphs: [...said, { note: 'You have finished the story: ' + STORY + ' rooms. The other chapters have new rules, and harder spells.' }], say: said.join(' '), choices: [
      { id: 'more', main: true, label: 'Try a new rule', act: () => isOpen(STORY) ? enter(STORY) : showRooms(() => showMain('rooms')) },
      { id: 'rooms', label: 'Choose a room', act: () => showRooms(() => showMain()) }, { id: 'main', label: 'Main menu', act: () => showMain() }, { id: 'exit', label: exitLabel(), act: exitGame },
    ] });
  }
  const HOW = [
    ['The spell', ['A spell is a row of words. Both brooms obey each word at the same moment, but they are in different places, so it may not do the same thing to both.', 'Some words are sealed. Fill the gaps, then choose Run. After its last word a spell starts again: only Stop ends it.']],
    ['The words', ['Fetch fills an empty bucket at a well. Left and Right hop one tile, or stay put at the end of the lane.', 'Pour empties a full bucket into a tub. With no tub there, the broom keeps its water. If the tub is already full, it spills.']],
    ['Winning', ['Stop when every tub is exactly full. Water left in a bucket is fine.', 'If it goes wrong, choose Continue. The brooms go back to the start, your spell is kept, and you can change a word. Step says one word at a time. There is no time limit.']],
    ['New rules', ['Round and round: there is no Stop. At the end of each round, the brooms rest if every tub is exactly full. If not, they go round again.', 'Backwards Twig: Twig hears Left as Right, and Right as Left. Bristle hears every word properly.']],
    ['Your switches', ['The highlight moves by itself. Wait for your choice, then press your switch.', 'Press your Next switch to move the highlight. Press your Select switch to choose. Hold your Next switch to go backwards.']],
  ];
  function showHow(page, turned = false) {
    const [title, instructions] = HOW[page], paras = title === 'Your switches' ? [instructions[scan.mode === 'auto' ? 0 : 1]] : instructions, next = (page + 1) % HOW.length, read = title + '. ' + paras.join(' '); pageDry = false;
    show({ title: 'How to play: ' + title, paragraphs: [...paras, { note: 'Page ' + (page + 1) + ' of ' + HOW.length }], keepId: turned ? 'next' : null, say: read, choices: [
      { id: 'next', label: 'Next page: ' + HOW[next][0], act: () => showHow(next, true) }, { id: 'read', label: 'Read this page', act: () => speakHeld(read) }, { id: 'back', label: 'Back', act: () => showMain('how') },
    ] });
  }
  function showCredits() {
    pageDry = true;
    show({ title: 'Credits', wide: true, say: 'Credits.', paragraphs: ['Inspired by the ballad Der Zauberlehrling by Johann Wolfgang von Goethe, first printed in 1798.', 'The master: "Wizard" by Stafford McIntyre, for the PlatForge project, CC BY-SA 3.0. The apprentice: "George" by sheep, CC BY 3.0. Both are from opengameart.org, enlarged, with expressions added.', 'Other pictures: made from Pixor library models (pixor.art, CC0). Lettering: Lexend, SIL Open Font License. Words, puzzles and sounds: our own.'], choices: [{ id: 'back', label: 'Back', act: () => showMain('credits') }] });
  }
  function showSettings(back, keepId = null, say = null) {
    const again = (id, said) => { savePrefs(); applyDisplay(); showSettings(back, id, said); };
    const voices = speech.voices(), cv = speech.currentVoice(), secs = Math.min(5, Math.max(1, Math.round(scan.interval / 1000))), plural = n => n + (n === 1 ? ' second' : ' seconds'), onOff = v => v ? 'On' : 'Off';
    show({ title: 'Settings', wide: true, redraw: keepId !== null, keepId, say: say ?? 'Settings', paragraphs: [...(hub.embedded ? [{ note: 'Auto scan, scan speed, speech and voice are shared with the hub.' }] : []), ...(speech.offlineNotice() ? [{ note: 'Offline play uses an available local device voice. Your saved voice is unchanged. Speech may not work on every device.' }] : [])], choices: [
      { id: 'auto', label: 'Auto scan: ' + (scan.mode === 'auto' ? hub.explicitBrake && scan.brake ? 'On, Select + Pause' : 'On, one switch' : 'Off, two switches'), act: () => {
        scan.mode = scan.mode === 'auto' ? 'manual' : 'auto'; hub.tellScan({ autoScan: scan.mode === 'auto' }); scanner.prefsChanged();
        again('auto', scan.mode === 'auto' ? hub.explicitBrake && scan.brake ? 'Auto scan on. Wait for your choice to be highlighted, then press your Select switch. Pause switch pauses or resumes.' : 'Auto scan on. Wait for your choice to be highlighted, then press your switch.' : 'Auto scan off. Next switch moves the highlight; Select switch chooses.');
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
    if (play?.practice) savePractice(); else if (play?.master) saveMaster(); else saveProgress(); scanner.stop(); speech.cancel(); sound.stop(); play = null;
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

  window.addEventListener('resize', () => { if (play) play.W = 0; paint(); });
  BroomSkin.apply(document.documentElement);
  hub.start(); achieve();
  document.body.className = 'page title';
  // On a slow device the picture is simpler and redrawn less often. The puzzle is the same.
  Scene.ready.then(() => { if (Scene.probe(ROOMS[0], R.newState(ROOMS[0])) > 11) { Scene.slow(); pace = 70; } applyDisplay(); showMain(); requestAnimationFrame(frame); });
})();
