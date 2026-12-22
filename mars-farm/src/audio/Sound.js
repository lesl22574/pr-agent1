import { clamp } from '../core/math.js';
import { Music } from './Music.js';

/** Ноты ре-мажорной пентатоники: из них собраны все сигналы, поэтому они дружат с музыкой. */
const SCALE = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51, 1479.98, 1760];

/** Не чаще одного звука каждого вида за это время, секунды. */
const MIN_GAP = 0.045;

/**
 * Звук игры. Файлов нет: всё создаётся на лету через Web Audio.
 * Чтобы добавить звук, допишите его в SOUNDS и вызовите bus.emit('sound', { name }).
 */
const SOUNDS = {
  click: (s) => s.tone({ freq: 620, to: 760, length: 0.06, gain: 0.1, type: 'triangle' }),
  pick: (s) => s.tone({ freq: 520, to: 700, length: 0.08, gain: 0.14, type: 'sine' }),
  plant: (s) => {
    s.noise({ freq: 420, to: 240, length: 0.13, gain: 0.6, q: 0.8 });
    s.tone({ freq: 330, to: 470, length: 0.12, gain: 0.17, delay: 0.03 });
  },
  water: (s) => {
    s.noise({ freq: 1700, to: 900, length: 0.34, gain: 0.3, q: 1.4 });
    for (let i = 0; i < 4; i++) s.tone({ freq: 900 + Math.random() * 700, to: 1500 + Math.random() * 500, length: 0.07, gain: 0.06, delay: i * 0.06 });
  },
  harvest: (s) => {
    // Собираете подряд — мелодия поднимается всё выше
    s.combo = s.now - (s.comboAt ?? -9) < 1.6 ? Math.min(SCALE.length - 1, s.combo + 1) : 0;
    s.comboAt = s.now;
    s.noise({ freq: 2400, to: 1300, length: 0.09, gain: 0.1, q: 0.9 });
    s.pluck(SCALE[s.combo], 0.2);
  },
  ripe: (s) => s.pluck(SCALE[7], 0.07),
  sell: (s) => {
    s.pluck(SCALE[4], 0.13);
    s.pluck(SCALE[7], 0.15, 0.07);
  },
  build: (s) => {
    s.noise({ freq: 170, to: 80, length: 0.32, gain: 0.55, q: 0.7 });
    [0, 2, 3, 5].forEach((note, i) => s.pluck(SCALE[note], 0.15, 0.1 + i * 0.08));
  },
  upgrade: (s) => [1, 3, 5, 8].forEach((note, i) => s.pluck(SCALE[note], 0.15, i * 0.075)),
  quest: (s) => [0, 3, 5, 7].forEach((note, i) => s.pluck(SCALE[note], 0.16, 0.12 + i * 0.1)),
  gift: (s) => [3, 5, 4, 7].forEach((note, i) => s.pluck(SCALE[note], 0.14, i * 0.11)),
  stage: (s) => {
    [0, 2, 3, 5, 7, 8].forEach((note, i) => s.pluck(SCALE[note], 0.2, i * 0.13));
    for (const freq of [146.83, 220, 293.66, 369.99]) s.tone({ freq, length: 3.4, gain: 0.07, attack: 0.5, type: 'triangle', wet: 0.7 });
  },
  hint: (s) => {
    s.tone({ freq: 392, length: 0.12, gain: 0.14, type: 'triangle' });
    s.tone({ freq: 330, length: 0.18, gain: 0.14, delay: 0.1, type: 'triangle' });
  },
  rest: (s) => s.tone({ freq: 392, to: 262, length: 0.7, gain: 0.13, type: 'triangle', wet: 0.6 }),
  wake: (s) => s.tone({ freq: 262, to: 392, length: 0.6, gain: 0.13, type: 'triangle', wet: 0.6 }),
  rocket: (s) => {
    s.noise({ freq: 90, to: 420, length: 5.4, gain: 1.6, q: 0.5, attack: 0.9 });
    s.noise({ freq: 900, to: 2600, length: 4.6, gain: 0.18, q: 0.4, attack: 1.2, delay: 0.5 });
  },
};

/** Какое событие логики каким звуком сопровождается. */
const EVENTS = {
  plant: 'plant', harvest: 'harvest', ripe: 'ripe', sell: 'sell', build: 'build', upgrade: 'upgrade',
  'quest:done': 'quest', gift: 'gift', stage: 'stage', refuse: 'hint',
};

export class Sound {
  constructor({ bus, settings }) {
    this.settings = settings;
    this.lastAt = {};
    for (const [event, name] of Object.entries(EVENTS)) bus.on(event, () => this.play(name));
    bus.on('water', ({ by }) => by === 'farmer' && this.play('water'));
    bus.on('power', ({ on }) => this.play(on ? 'wake' : 'rest'));
    bus.on('sound', ({ name }) => this.play(name));
  }

  get now() {
    return this.context.currentTime;
  }

  /** Браузеры разрешают звук только после нажатия, поэтому включаемся по кнопке «Начать». */
  unlock() {
    if (this.context || !window.AudioContext) return;
    const context = new AudioContext({ latencyHint: 'interactive' });
    this.context = context;

    const limiter = new DynamicsCompressorNode(context, { threshold: -16, ratio: 5, attack: 0.004, release: 0.2 });
    limiter.connect(context.destination);
    const bus = (gain) => {
      const node = new GainNode(context, { gain });
      node.connect(limiter);
      return node;
    };
    this.effects = bus(0);
    this.music = bus(0);

    this.whiteNoise = createNoise(context, 2.5);
    this.reverb = new ConvolverNode(context, { buffer: createRoom(context, 2.8) });
    this.reverb.connect(this.effects);
    this.wind = this.#loop({ type: 'lowpass', frequency: 340, Q: 0.6 });
    this.rainfall = this.#loop({ type: 'highpass', frequency: 2300, Q: 0.3 });
    this.composer = new Music(context, this.music);
    this.nextCall = context.currentTime + 4;
    this.applySettings();

    if (context.state !== 'running') addEventListener('pointerdown', () => context.resume(), { once: true });
  }

  applySettings() {
    if (!this.context) return;
    this.effects.gain.setTargetAtTime(this.settings.sound ? 0.9 : 0, this.now, 0.08);
    this.music.gain.setTargetAtTime(this.settings.music ? 0.34 : 0, this.now, 0.25);
  }

  setPaused(paused) {
    if (!this.context) return;
    if (paused) this.context.suspend();
    else this.context.resume();
  }

  play(name) {
    if (this.context?.state !== 'running' || !this.settings.sound || !SOUNDS[name]) return;
    if (this.now - (this.lastAt[name] ?? -1) < MIN_GAP) return;
    this.lastAt[name] = this.now;
    SOUNDS[name](this);
  }

  // ── Кирпичики, из которых собраны звуки ──────────────────────────────

  /** Простой тон. to — к какой частоте он скользит, wet — доля эха. */
  tone({ freq, to = freq, length, gain, type = 'sine', delay = 0, attack = 0.006, wet = 0.15 }) {
    const at = this.now + delay;
    const osc = new OscillatorNode(this.context, { type, frequency: freq });
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    this.#send(osc, { at, length, gain, attack, wet });
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  /** Мягкий щипок, похожий на калимбу. */
  pluck(freq, gain, delay = 0) {
    this.tone({ freq, length: 0.75, gain, delay, wet: 0.4 });
    this.tone({ freq: freq * 3.01, length: 0.16, gain: gain * 0.22, delay, wet: 0.3 });
  }

  /** Шум через фильтр: земля, вода, двигатель. */
  noise({ freq, to = freq, length, gain, q = 1, delay = 0, attack = 0.008 }) {
    const at = this.now + delay;
    const source = new AudioBufferSourceNode(this.context, { buffer: this.whiteNoise, loop: true });
    const filter = new BiquadFilterNode(this.context, { type: 'bandpass', frequency: freq, Q: q });
    filter.frequency.setValueAtTime(freq, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    source.connect(filter);
    this.#send(filter, { at, length, gain, attack, wet: 0.1 });
    source.start(at, Math.random() * 2);
    source.stop(at + length + 0.05);
  }

  #send(node, { at, length, gain, attack, wet }) {
    const envelope = new GainNode(this.context, { gain: 0 });
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(gain, at + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
    node.connect(envelope);
    envelope.connect(this.effects);
    const echo = new GainNode(this.context, { gain: wet });
    envelope.connect(echo);
    echo.connect(this.reverb);
  }

  #loop(filterOptions) {
    const source = new AudioBufferSourceNode(this.context, { buffer: this.whiteNoise, loop: true });
    const filter = new BiquadFilterNode(this.context, filterOptions);
    const gain = new GainNode(this.context, { gain: 0 });
    source.connect(filter).connect(gain).connect(this.effects);
    source.start();
    return { filter, gain };
  }

  // ── Голос планеты ────────────────────────────────────────────────────

  /** Каждый кадр: ветер, дождь, птицы днём и сверчки ночью, когда планета оживает. */
  tick({ night, dust, rain, life }) {
    if (this.context?.state !== 'running') return;
    const { now } = this;
    const gust = 0.5 + 0.5 * Math.sin(now * 0.37) * Math.sin(now * 0.23 + 1);
    this.wind.gain.gain.setTargetAtTime(0.04 + gust * 0.05 + dust * 0.2, now, 0.4);
    this.wind.filter.frequency.setTargetAtTime(260 + gust * 160 + dust * 420, now, 0.5);
    this.rainfall.gain.gain.setTargetAtTime(rain * 0.05, now, 0.4);

    if (now > this.nextCall) {
      this.nextCall = now + 2.5 + Math.random() * 5;
      if (this.settings.sound && Math.random() < clamp((life - 0.3) * 2.2)) {
        if (night > 0.7) this.#cricket();
        else if (night < 0.3 && rain < 0.3) this.#bird();
      }
    }
    if (this.settings.music) this.composer.tick(night);
  }

  #bird() {
    const base = 2300 + Math.random() * 1300;
    const count = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) {
      this.tone({ freq: base * (1 + Math.random() * 0.12), to: base * (1.15 + Math.random() * 0.25), length: 0.09, gain: 0.03, delay: i * 0.13, wet: 0.8 });
    }
  }

  #cricket() {
    for (let i = 0; i < 9; i++) this.tone({ freq: 4100, length: 0.035, gain: 0.015, delay: i * 0.055 + Math.floor(i / 3) * 0.12, wet: 0.5 });
  }
}

function createNoise(context, seconds) {
  const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Отклик просторного помещения для эха: затухающий шум. */
function createRoom(context, seconds) {
  const length = context.sampleRate * seconds;
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let soft = 0;
    for (let i = 0; i < length; i++) {
      soft += (Math.random() * 2 - 1 - soft) * 0.35; // чуть глуше, чем чистый шум
      data[i] = soft * (1 - i / length) ** 3.2;
    }
  }
  return buffer;
}
