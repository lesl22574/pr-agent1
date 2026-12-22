/** Синтезированные звуки на WebAudio — без аудиофайлов. */
const STORAGE_KEY = 'robot-arena:muted';

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = readMuted();
  }

  /** Браузеры разрешают звук только после действия пользователя. */
  unlock() {
    const AudioCtx = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
      const length = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggle() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      /* приватный режим — настройка живёт до перезагрузки */
    }
    return this.muted;
  }

  play(name) {
    if (this.muted || !this.ctx) return;
    RECIPES[name]?.(this);
  }

  tone({ from, to = from, duration = 0.2, type = 'sine', gain = 0.5, delay = 0 }) {
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + duration);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(amp).connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  noise({ duration = 0.3, gain = 0.5, from = 2000, to = 200, delay = 0, type = 'lowpass' }) {
    const t = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + duration);
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    source.connect(filter).connect(amp).connect(this.master);
    source.start(t);
    source.stop(t + duration + 0.05);
  }
}

function readMuted() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

const RECIPES = {
  card: (s) => s.noise({ duration: 0.12, from: 5000, to: 1500, gain: 0.25, type: 'bandpass' }),
  laser: (s) => s.tone({ from: 1600, to: 220, duration: 0.4, type: 'sawtooth', gain: 0.35 }),
  blaster: (s) => s.tone({ from: 900, to: 180, duration: 0.18, type: 'square', gain: 0.25 }),
  rocket: (s) => s.noise({ duration: 0.6, from: 600, to: 3000, gain: 0.3, type: 'bandpass' }),
  explosion: (s) => {
    s.noise({ duration: 0.55, from: 1400, to: 60, gain: 0.8 });
    s.tone({ from: 120, to: 35, duration: 0.4, gain: 0.6 });
  },
  plasma: (s) => {
    s.tone({ from: 110, to: 880, duration: 0.75, type: 'sawtooth', gain: 0.25 });
    s.tone({ from: 116, to: 930, duration: 0.75, type: 'sine', gain: 0.3 });
  },
  hammer: (s) => {
    s.tone({ from: 180, to: 40, duration: 0.35, type: 'triangle', gain: 0.9 });
    s.noise({ duration: 0.25, from: 3000, to: 200, gain: 0.45 });
  },
  drill: (s) => {
    s.tone({ from: 220, to: 620, duration: 0.55, type: 'square', gain: 0.18 });
    s.tone({ from: 233, to: 650, duration: 0.55, type: 'square', gain: 0.18 });
  },
  emp: (s) => {
    s.tone({ from: 80, to: 1400, duration: 0.55, type: 'sine', gain: 0.45 });
    s.noise({ duration: 0.4, from: 8000, to: 1000, gain: 0.2, delay: 0.4, type: 'highpass' });
  },
  shield: (s) => {
    s.tone({ from: 300, to: 660, duration: 0.45, type: 'triangle', gain: 0.4 });
    s.tone({ from: 450, to: 990, duration: 0.45, type: 'sine', gain: 0.25, delay: 0.05 });
  },
  armor: (s) => [0, 0.1, 0.2, 0.3].forEach((delay) => s.tone({ from: 520, to: 300, duration: 0.09, type: 'square', gain: 0.2, delay })),
  reflect: (s) => [880, 1320, 1760].forEach((f, i) => s.tone({ from: f, to: f * 1.02, duration: 0.35, gain: 0.22, delay: i * 0.06 })),
  dodge: (s) => s.noise({ duration: 0.4, from: 400, to: 4000, gain: 0.35, type: 'bandpass' }),
  repair: (s) => [523, 659, 784, 1046].forEach((f, i) => s.tone({ from: f, duration: 0.22, gain: 0.3, delay: i * 0.1 })),
  block: (s) => s.tone({ from: 700, to: 500, duration: 0.12, type: 'triangle', gain: 0.35 }),
  turn: (s) => [392, 587].forEach((f, i) => s.tone({ from: f, duration: 0.18, type: 'triangle', gain: 0.3, delay: i * 0.11 })),
  win: (s) => [523, 659, 784, 1046, 1318].forEach((f, i) => s.tone({ from: f, duration: 0.35, type: 'triangle', gain: 0.35, delay: i * 0.13 })),
  lose: (s) => [392, 330, 294].forEach((f, i) => s.tone({ from: f, duration: 0.4, type: 'triangle', gain: 0.3, delay: i * 0.18 })),
};
