// Sound effects and a quiet music-box tune, all made here with the Web Audio API. Nothing is only a
// sound: every effect goes with words and a picture. prefs: {effects, music}, read on every use.
(function () {
  'use strict';
  function createSound(prefs) {
    let ctx = null, timer = null, beat = 0;
    function audio() {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      try { ctx = ctx || new C(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (_) { return null; }
    }
    function tone(freq, at, len, vol, type = 'sine', to = freq) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02);
    }
    function water(at, len, vol, freq) {
      const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
      s.buffer = b; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.frequency.linearRampToValueAtTime(freq * 1.6, t + len); f.Q.value = 1.2;
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .05); g.gain.linearRampToValueAtTime(.0001, t + len);
      s.connect(f).connect(g).connect(ctx.destination); s.start(t);
    }
    const PLAY = {
      fill: () => { tone(300, .2, .1, .08, 'sine', 520); tone(380, .32, .12, .08, 'sine', 700); water(.18, .25, .05, 700); },
      pour: () => water(.2, .45, .1, 900),
      spill: () => { water(.2, .9, .16, 600); tone(320, .4, .5, .06, 'triangle', 90); },
      move: () => { tone(200, 0, .08, .07, 'triangle', 300); tone(150, .42, .07, .08, 'triangle', 90); },
      wall: () => tone(120, .2, .12, .1, 'triangle', 70),
      nothing: () => tone(260, .05, .1, .03, 'sine', 230),
      early: () => { tone(330, 0, .2, .06, 'triangle'); tone(262, .2, .3, .06, 'triangle'); },
      win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .12, .35, .07, 'triangle')),
    };
    // A slow lullaby in A minor, two bars at a time.
    const TUNE = [440, 0, 523, 659, 0, 587, 523, 0, 494, 0, 392, 494, 0, 440, 0, 0, 349, 0, 440, 523, 0, 494, 440, 0, 415, 0, 494, 415, 0, 330, 0, 0], BASS = [110, 98, 87.3, 82.4];
    function tick() { if (document.hidden || !audio()) return; const n = TUNE[beat % 32]; if (n) tone(n, 0, .9, .018); if (beat % 8 === 0) tone(BASS[beat / 8 % 4], 0, 2.4, .022, 'triangle'); beat++; }
    return {
      // Both brooms' effects play together, once each kind.
      step(events, outcome) {
        if (!prefs.effects || !audio()) return;
        if (outcome === 'win' || outcome === 'early') { PLAY[outcome](); return; }
        for (const type of new Set(events.map(e => PLAY[e.type] ? e.type : 'nothing'))) if (type !== 'nothing' || events.every(e => !PLAY[e.type])) PLAY[type]();
      },
      music() { if (prefs.music && timer === null) { beat = 0; timer = setInterval(tick, 420); } else if (!prefs.music && timer !== null) { clearInterval(timer); timer = null; } },
      stop() { if (timer !== null) { clearInterval(timer); timer = null; } },
    };
  }
  window.BroomSound = { createSound };
})();
