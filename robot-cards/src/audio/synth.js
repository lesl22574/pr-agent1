const SILENCE = 0.0001;
/** Короткий хвост в конце звука, чтобы он не обрывался щелчком. */
const TAIL = 0.07;

/**
 * Маленький синтезатор: из двух кирпичиков — тона и шума — собраны все звуки
 * игры, поэтому звуковых файлов в проекте нет.
 */
export class Synth {
  constructor(context) {
    this.context = context;

    // Общий выход: громкость → мягкое ограничение пиков; часть сигнала уходит в эхо.
    this.output = context.createGain();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    this.output.connect(limiter).connect(context.destination);

    const echo = context.createConvolver();
    echo.buffer = this.#roomImpulse(0.9);
    const wet = context.createGain();
    wet.gain.value = 0.16;
    this.output.connect(echo).connect(wet).connect(limiter);

    this.noiseBuffer = this.#whiteNoise(2);
  }

  /** Тон, скользящий от частоты from к частоте to. */
  tone({ type = 'sine', from, to = from, time = 0.3, delay = 0, gain = 0.2, attack = 0.006, cutoff = 0 }) {
    const { context } = this;
    const start = context.currentTime + delay;
    const source = context.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(from, start);
    source.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + time);

    let node = source;
    if (cutoff) {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      node = source.connect(filter);
    }
    node.connect(this.#envelope(start, time, gain, attack));
    source.start(start);
    source.stop(start + time + TAIL);
  }

  /** Шум через фильтр: взрывы, ветер, пар. */
  noise({ filter = 'bandpass', from = 1000, to = from, q = 1, time = 0.3, delay = 0, gain = 0.2, attack = 0.004 }) {
    const { context } = this;
    const start = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const shape = context.createBiquadFilter();
    shape.type = filter;
    shape.Q.value = q;
    shape.frequency.setValueAtTime(from, start);
    shape.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + time);
    // Полосовой фильтр пропускает лишь часть шума — возвращаем ему громкость.
    const level = filter === 'bandpass' ? gain * 2.4 : gain;
    source.connect(shape).connect(this.#envelope(start, time, level, attack));
    source.start(start, Math.random());
    source.stop(start + time + TAIL);
  }

  /** Несколько нот подряд; высота — в герцах. */
  notes(frequencies, { step = 0.09, ...options } = {}) {
    frequencies.forEach((from, i) => this.tone({ ...options, from, delay: (options.delay ?? 0) + i * step }));
  }

  #envelope(start, time, gain, attack) {
    const amp = this.context.createGain();
    const end = start + Math.max(time, attack + 0.01);
    amp.gain.setValueAtTime(SILENCE, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + attack);
    amp.gain.exponentialRampToValueAtTime(gain * 0.04, end);
    amp.gain.linearRampToValueAtTime(0, end + TAIL);
    amp.connect(this.output);
    return amp;
  }

  #whiteNoise(seconds) {
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(1, seconds * sampleRate, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  /** Отзвук небольшой каменной арены. */
  #roomImpulse(seconds) {
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(2, seconds * sampleRate, sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    }
    return buffer;
  }
}
