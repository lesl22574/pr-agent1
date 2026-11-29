/* ============================================================
   ЗВУК: все эффекты синтезируются через WebAudio (без файлов)
   ============================================================ */
window.Sfx = (function () {
  'use strict';
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  function tone(opts) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + (opts.delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.freqTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqTo), t0 + opts.dur);
    const vol = (opts.vol == null ? 0.25 : opts.vol);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + opts.dur + 0.03);
  }

  function noise(dur, vol) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = vol == null ? 0.18 : vol;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1400;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
  }

  const sounds = {
    tap: function () { tone({ freq: 520, freqTo: 660, dur: 0.07, type: 'triangle', vol: 0.12 }); },
    type: function () { tone({ freq: 660, freqTo: 880, dur: 0.06, type: 'sine', vol: 0.14 }); },
    erase: function () { tone({ freq: 380, freqTo: 240, dur: 0.08, type: 'triangle', vol: 0.12 }); },
    correct: function () {
      tone({ freq: 660, dur: 0.16, type: 'sine', vol: 0.2 });
      tone({ freq: 880, dur: 0.22, type: 'sine', vol: 0.18, delay: 0.08 });
      tone({ freq: 1320, dur: 0.26, type: 'sine', vol: 0.12, delay: 0.16 });
    },
    error: function () {
      tone({ freq: 200, freqTo: 130, dur: 0.28, type: 'sawtooth', vol: 0.16 });
      noise(0.12, 0.1);
    },
    reveal: function () { tone({ freq: 880, freqTo: 1500, dur: 0.18, type: 'sine', vol: 0.16 }); },
    star: function (i) { tone({ freq: 700 + i * 220, dur: 0.2, type: 'triangle', vol: 0.2, delay: i * 0.14 }); },
    win: function () {
      [523, 659, 784, 1046].forEach(function (f, i) { tone({ freq: f, dur: 0.32, type: 'triangle', vol: 0.2, delay: i * 0.12 }); });
      tone({ freq: 1318, dur: 0.7, type: 'sine', vol: 0.14, delay: 0.52 });
    },
    lose: function () {
      [440, 370, 294, 220].forEach(function (f, i) { tone({ freq: f, dur: 0.3, type: 'sine', vol: 0.18, delay: i * 0.14 }); });
    },
    tick: function () { tone({ freq: 1000, dur: 0.05, type: 'square', vol: 0.07 }); },
    unlock: function () { tone({ freq: 400, freqTo: 1200, dur: 0.3, type: 'triangle', vol: 0.18 }); }
  };

  return {
    init: ensure,
    play: function (name, arg) { try { (sounds[name] || function () {})(arg); } catch (e) {} },
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; },
    /* короткая вибрация для мобильных */
    vibrate: function (pattern) {
      if (muted) return;
      if (!window.GAME_CONFIG || window.GAME_CONFIG.vibrate !== false) {
        try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
      }
    }
  };
})();
