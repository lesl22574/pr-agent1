/** Звуки синтезируются на лету через WebAudio — без аудиофайлов. */
const STORAGE_KEY = 'arena:muted';

function readMuted() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export class Sfx {
  constructor() {
    this.muted = readMuted();
    this.context = null;
  }

  /** Браузер разрешает звук только после действия пользователя. */
  unlock() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
      const compressor = this.context.createDynamicsCompressor();
      compressor.connect(this.context.destination);
      this.master = this.context.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(compressor);

      const length = this.context.sampleRate * 2;
      this.noiseBuffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  toggle() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      /* приватный режим — просто не запоминаем */
    }
    return this.muted;
  }

  get ready() {
    return this.context && !this.muted;
  }

  envelope(gain, start, duration, peak, attack = 0.008) {
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  }

  tone({ from, to = from, duration = 0.2, type = 'sine', gain = 0.3, delay = 0, attack }) {
    if (!this.ready) return;
    const start = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const amp = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
    this.envelope(amp, start, duration, gain, attack);
    osc.connect(amp).connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  noise({ duration = 0.3, gain = 0.3, from = 1200, to = from, filter = 'lowpass', delay = 0, q = 0.8, attack }) {
    if (!this.ready) return;
    const start = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    const biquad = this.context.createBiquadFilter();
    biquad.type = filter;
    biquad.Q.value = q;
    biquad.frequency.setValueAtTime(from, start);
    biquad.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
    const amp = this.context.createGain();
    this.envelope(amp, start, duration, gain, attack);
    source.connect(biquad).connect(amp).connect(this.master);
    source.start(start, Math.random());
    source.stop(start + duration + 0.05);
  }

  laser() {
    this.tone({ from: 1500, to: 180, duration: 0.32, type: 'sawtooth', gain: 0.22 });
    this.tone({ from: 760, to: 110, duration: 0.3, type: 'square', gain: 0.08 });
  }

  shot() {
    this.noise({ duration: 0.07, gain: 0.35, from: 3000, to: 800 });
    this.tone({ from: 240, to: 70, duration: 0.07, type: 'square', gain: 0.18 });
  }

  rocket() {
    this.noise({ duration: 0.55, gain: 0.22, from: 300, to: 1800, filter: 'bandpass' });
  }

  boom(power = 1) {
    this.noise({ duration: 0.35 + power * 0.35, gain: Math.min(0.8, 0.4 * power + 0.1), from: 1400, to: 60 });
    this.tone({ from: 110, to: 30, duration: 0.3 + power * 0.25, gain: Math.min(0.9, 0.55 * power) });
  }

  charge(duration = 0.6) {
    this.tone({ from: 90, to: 720, duration, type: 'sawtooth', gain: 0.1, attack: duration * 0.8 });
    this.noise({ duration, gain: 0.1, from: 300, to: 4000, filter: 'bandpass', attack: duration * 0.8 });
  }

  plasma() {
    this.tone({ from: 520, to: 55, duration: 0.55, type: 'sawtooth', gain: 0.25 });
    this.noise({ duration: 0.45, gain: 0.2, from: 2400, to: 200 });
  }

  emp() {
    this.tone({ from: 1800, to: 90, duration: 0.55, type: 'square', gain: 0.1 });
    this.noise({ duration: 0.5, gain: 0.25, from: 5000, to: 900, filter: 'bandpass', q: 4 });
  }

  rail() {
    this.tone({ from: 2600, to: 90, duration: 0.45, type: 'sawtooth', gain: 0.2 });
    this.noise({ duration: 0.18, gain: 0.4, from: 6000, to: 1500, filter: 'highpass' });
    this.tone({ from: 90, to: 35, duration: 0.45, gain: 0.45 });
  }

  dash() {
    this.noise({ duration: 0.45, gain: 0.25, from: 200, to: 2600, filter: 'bandpass' });
  }

  clang() {
    for (const [freq, gain] of [[523, 0.16], [787, 0.12], [1217, 0.08], [1803, 0.05]]) {
      this.tone({ from: freq, to: freq * 0.97, duration: 0.45, type: 'triangle', gain });
    }
    this.noise({ duration: 0.09, gain: 0.3, from: 4000, to: 1200 });
  }

  zap() {
    for (let i = 0; i < 4; i++) {
      this.tone({ from: 600 + Math.random() * 1400, to: 200, duration: 0.07, type: 'square', gain: 0.07, delay: i * 0.05 });
    }
  }

  hit() {
    this.noise({ duration: 0.14, gain: 0.35, from: 1800, to: 200 });
    this.tone({ from: 160, to: 45, duration: 0.16, gain: 0.45 });
  }

  blocked() {
    this.tone({ from: 1100, to: 700, duration: 0.2, type: 'triangle', gain: 0.18 });
    this.noise({ duration: 0.08, gain: 0.15, from: 5000, filter: 'highpass' });
  }

  shield() {
    this.tone({ from: 180, to: 620, duration: 0.45, gain: 0.22, attack: 0.1 });
    this.tone({ from: 272, to: 930, duration: 0.45, gain: 0.1, attack: 0.1 });
  }

  armor() {
    this.noise({ duration: 0.4, gain: 0.15, from: 400, to: 1400, filter: 'bandpass' });
    this.tone({ from: 140, to: 90, duration: 0.3, type: 'square', gain: 0.08, delay: 0.4 });
  }

  repair() {
    [523, 659, 784, 1047].forEach((freq, i) => this.tone({ from: freq, duration: 0.3, gain: 0.14, delay: i * 0.11 }));
  }

  mirror() {
    this.tone({ from: 880, to: 1320, duration: 0.35, gain: 0.12 });
    this.tone({ from: 1320, to: 1760, duration: 0.35, gain: 0.07, delay: 0.06 });
  }

  phase() {
    this.tone({ from: 400, to: 1600, duration: 0.25, gain: 0.14 });
    this.tone({ from: 1600, to: 500, duration: 0.25, gain: 0.1, delay: 0.18 });
  }

  recharge() {
    this.tone({ from: 220, to: 880, duration: 0.4, type: 'triangle', gain: 0.16 });
    this.noise({ duration: 0.3, gain: 0.12, from: 3000, filter: 'highpass', delay: 0.1 });
  }

  card() {
    this.noise({ duration: 0.1, gain: 0.18, from: 900, to: 3500, filter: 'bandpass' });
  }

  tick() {
    this.tone({ from: 900, to: 700, duration: 0.05, type: 'triangle', gain: 0.1 });
  }

  turn() {
    this.tone({ from: 440, duration: 0.14, type: 'triangle', gain: 0.14 });
    this.tone({ from: 660, duration: 0.22, type: 'triangle', gain: 0.14, delay: 0.09 });
  }

  victory() {
    [523, 659, 784, 1047, 784, 1047].forEach((freq, i) => {
      this.tone({ from: freq, duration: i === 5 ? 0.8 : 0.22, type: 'triangle', gain: 0.2, delay: i * 0.14 });
    });
  }

  gentle() {
    [440, 392, 330].forEach((freq, i) => this.tone({ from: freq, duration: 0.6, gain: 0.16, delay: i * 0.22 }));
  }
}
