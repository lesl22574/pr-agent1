/** Звуки синтезируются в браузере — без аудиофайлов. */
export function createSound(isMuted) {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  const lastPlayed = new Map();

  function unlock() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function envelope(start, duration, volume, attack = 0.01) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    gain.connect(master);
    return gain;
  }

  function tone(freq, { at = 0, duration = 0.16, type = 'sine', volume = 0.4, slide } = {}) {
    const start = ctx.currentTime + at;
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, start);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(slide, start + duration);
    oscillator.connect(envelope(start, duration, volume));
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  function noise({ at = 0, duration = 0.3, filter = 'lowpass', freq = 600, volume = 0.4, attack = 0.02 } = {}) {
    const start = ctx.currentTime + at;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const biquad = ctx.createBiquadFilter();
    biquad.type = filter;
    biquad.frequency.value = freq;
    source.connect(biquad);
    biquad.connect(envelope(start, duration, volume, attack));
    source.start(start);
    source.stop(start + duration + 0.05);
  }

  const arpeggio = (notes, step, options) => notes.forEach((f, i) => tone(f, { ...options, at: i * step }));

  const effects = {
    click: () => tone(620, { duration: 0.07, type: 'triangle', volume: 0.22 }),
    soft: () => tone(300, { duration: 0.2, volume: 0.3, slide: 220 }),
    plant: () => arpeggio([330, 494], 0.08, { type: 'triangle' }),
    water: () => {
      noise({ duration: 0.45, filter: 'bandpass', freq: 1900, volume: 0.25 });
      tone(900, { at: 0.05, duration: 0.2, slide: 420, volume: 0.12 });
    },
    harvest: () => arpeggio([523, 659, 784], 0.07, { type: 'triangle', duration: 0.2 }),
    dig: () => {
      noise({ duration: 0.3, freq: 520, volume: 0.6 });
      noise({ at: 0.28, duration: 0.3, freq: 420, volume: 0.5 });
    },
    coin: () => {
      tone(988, { duration: 0.09, type: 'square', volume: 0.1 });
      tone(1319, { at: 0.07, duration: 0.26, type: 'square', volume: 0.09 });
    },
    build: () => arpeggio([392, 523, 659, 784], 0.06, { type: 'triangle', volume: 0.3 }),
    quest: () => arpeggio([659, 784, 988, 1319], 0.1, { duration: 0.32, volume: 0.26 }),
    level: () => arpeggio([523, 659, 784, 1047, 1319], 0.09, { type: 'triangle', duration: 0.35, volume: 0.3 }),
    rocket: () => {
      noise({ duration: 3.2, freq: 320, volume: 0.8, attack: 0.5 });
      tone(70, { duration: 3, type: 'sawtooth', volume: 0.12, slide: 150 });
    },
    wind: () => noise({ duration: 2.6, filter: 'bandpass', freq: 650, volume: 0.35, attack: 1 }),
  };

  return {
    unlock,
    play(name) {
      if (!ctx || isMuted()) return;
      const now = performance.now();
      if (now - (lastPlayed.get(name) ?? -1e9) < 90) return;
      lastPlayed.set(name, now);
      effects[name]?.();
    },
  };
}
