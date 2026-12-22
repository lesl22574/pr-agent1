/** Аккорды по кругу: номера нот MIDI, первая — бас. */
const CHORDS = [
  [38, 57, 62, 66, 69], // ре мажор
  [35, 54, 62, 66, 69], // си минор 7
  [31, 55, 59, 62, 66], // соль мажор 7
  [33, 57, 61, 64, 71], // ля с девятой
  [38, 57, 61, 66, 69], // ре мажор 7
  [28, 55, 59, 62, 67], // ми минор 7
  [31, 55, 59, 62, 69], // соль с девятой
  [33, 57, 62, 64, 69], // ля с четвёртой
];
const MELODY = [62, 64, 66, 69, 71, 74, 76, 78, 81];
const BEAT = 0.72;
const BEATS_PER_CHORD = 12;
/** За сколько секунд до звучания ноты ставятся в очередь. */
const AHEAD = 0.5;

const hz = (note) => 440 * 2 ** ((note - 69) / 12);

/** Спокойная музыка, которая сочиняется на ходу и не повторяется. Ночью она тише и реже. */
export class Music {
  constructor(context, output) {
    this.context = context;
    this.beat = 0;
    this.step = 4;
    this.nextAt = context.currentTime + 0.6;

    this.pad = new BiquadFilterNode(context, { type: 'lowpass', frequency: 760, Q: 0.4 });
    this.pad.connect(output);
    // Мягкое эхо для мелодии
    this.bells = new GainNode(context, { gain: 1 });
    this.bells.connect(output);
    const delay = new DelayNode(context, { delayTime: BEAT * 1.5, maxDelayTime: 2 });
    const feedback = new GainNode(context, { gain: 0.42 });
    const damping = new BiquadFilterNode(context, { type: 'lowpass', frequency: 1700 });
    this.bells.connect(delay).connect(damping).connect(feedback).connect(delay);
    damping.connect(new GainNode(context, { gain: 0.5 })).connect(output);
  }

  tick(night) {
    const { currentTime } = this.context;
    if (this.nextAt < currentTime - 1) this.nextAt = currentTime + 0.1; // музыку включили снова
    while (this.nextAt < currentTime + AHEAD) {
      this.#playBeat(this.nextAt, night);
      this.nextAt += BEAT;
      this.beat++;
    }
  }

  #playBeat(at, night) {
    const chord = CHORDS[Math.floor(this.beat / BEATS_PER_CHORD) % CHORDS.length];
    const place = this.beat % BEATS_PER_CHORD;
    if (place === 0) {
      const length = BEAT * BEATS_PER_CHORD;
      this.#pad(chord[0], at, length, 0.12);
      for (const note of chord.slice(1)) this.#pad(note, at, length, 0.05 - night * 0.012);
    }
    // Мелодия бродит по соседним нотам и любит звуки аккорда на сильную долю
    const chance = (place % 3 === 0 ? 0.62 : 0.3) * (1 - night * 0.45);
    if (Math.random() > chance) return;
    this.step = Math.min(MELODY.length - 1, Math.max(0, this.step + Math.round((Math.random() - 0.5) * 4)));
    const note = MELODY[this.step] - (night > 0.6 ? 12 : 0);
    this.#bell(note, at + Math.random() * 0.02, 0.1 + Math.random() * 0.04);
    if (Math.random() < 0.16) this.#bell(note + 7, at + BEAT / 2, 0.05);
  }

  #pad(note, at, length, gain) {
    const envelope = new GainNode(this.context, { gain: 0 });
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(gain, at + length * 0.35);
    envelope.gain.setValueAtTime(gain, at + length * 0.7);
    envelope.gain.linearRampToValueAtTime(0, at + length * 1.3);
    envelope.connect(this.pad);
    for (const detune of [-6, 5]) {
      const osc = new OscillatorNode(this.context, { type: note < 45 ? 'sine' : 'sawtooth', frequency: hz(note), detune });
      osc.connect(envelope);
      osc.start(at);
      osc.stop(at + length * 1.32);
    }
  }

  #bell(note, at, gain) {
    for (const [ratio, level, length] of [[1, 1, 1.7], [2, 0.18, 0.9], [4.02, 0.07, 0.3]]) {
      const envelope = new GainNode(this.context, { gain: 0 });
      envelope.gain.setValueAtTime(0.0001, at);
      envelope.gain.exponentialRampToValueAtTime(gain * level, at + 0.008);
      envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
      const osc = new OscillatorNode(this.context, { frequency: hz(note) * ratio });
      osc.connect(envelope).connect(this.bells);
      osc.start(at);
      osc.stop(at + length + 0.05);
    }
  }
}
