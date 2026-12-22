import { Synth } from './synth.js';

/**
 * Звуки игры. Ключ — имя, которое передают в fx.sound(name) или sound.play(name),
 * значение — рецепт для синтезатора.
 */
export const RECIPES = {
  // Интерфейс
  click: (s) => s.tone({ type: 'triangle', from: 620, to: 420, time: 0.08, gain: 0.3 }),
  play: (s) => {
    s.noise({ from: 900, to: 3200, q: 0.8, time: 0.16, gain: 0.12 });
    s.tone({ type: 'triangle', from: 320, to: 660, time: 0.14, gain: 0.2 });
  },
  refuse: (s) => s.notes([196, 165], { type: 'triangle', time: 0.1, gain: 0.18, step: 0.09 }),
  turn: (s) => s.notes([392, 523, 659], { type: 'triangle', time: 0.22, gain: 0.12, step: 0.07 }),
  turnOpponent: (s) => s.notes([330, 262], { type: 'triangle', time: 0.24, gain: 0.12, step: 0.09 }),
  reward: (s) => s.notes([523, 659, 784, 1047], { type: 'triangle', time: 0.3, gain: 0.12, step: 0.07 }),
  win: (s) => {
    s.notes([392, 523, 659, 784, 1047], { type: 'sawtooth', cutoff: 2200, time: 0.42, gain: 0.1, step: 0.13 });
    s.notes([196, 262, 330], { type: 'triangle', time: 0.9, gain: 0.14, step: 0.26 });
  },
  lose: (s) => s.notes([392, 349, 311, 262], { type: 'triangle', time: 0.5, gain: 0.14, step: 0.2 }),

  // Роботы
  drop: (s) => s.noise({ from: 2600, to: 300, q: 1.4, time: 0.42, gain: 0.12, attack: 0.2 }),
  land: (s) => {
    s.tone({ from: 110, to: 38, time: 0.45, gain: 0.7 });
    s.noise({ filter: 'lowpass', from: 900, to: 120, time: 0.4, gain: 0.4 });
    s.tone({ type: 'square', from: 420, to: 300, time: 0.12, gain: 0.05, cutoff: 1800 });
  },
  hit: (s) => {
    s.tone({ from: 190, to: 60, time: 0.2, gain: 0.42 });
    s.noise({ from: 1800, to: 500, q: 0.7, time: 0.14, gain: 0.24 });
  },
  block: (s) => {
    s.tone({ from: 880, to: 700, time: 0.28, gain: 0.22 });
    s.tone({ from: 1330, to: 1180, time: 0.2, gain: 0.13 });
    s.noise({ from: 4200, to: 2400, q: 2, time: 0.1, gain: 0.1 });
  },
  burn: (s) => s.noise({ from: 700, to: 1500, q: 0.6, time: 0.5, gain: 0.24, attack: 0.05 }),
  powerdown: (s) => {
    s.tone({ type: 'sawtooth', from: 340, to: 46, time: 1.1, gain: 0.2, cutoff: 1400 });
    s.tone({ from: 170, to: 34, time: 1.2, gain: 0.24 });
  },

  // Атака
  charge: (s) => {
    s.tone({ type: 'sawtooth', from: 160, to: 880, time: 0.42, gain: 0.07, attack: 0.3, cutoff: 2600 });
    s.tone({ from: 420, to: 1760, time: 0.42, gain: 0.07, attack: 0.3 });
  },
  laser: (s) => {
    s.tone({ type: 'sawtooth', from: 1500, to: 170, time: 0.34, gain: 0.32, cutoff: 5200 });
    s.tone({ type: 'square', from: 760, to: 90, time: 0.3, gain: 0.17, cutoff: 2400 });
    s.noise({ from: 5200, to: 1100, q: 0.9, time: 0.22, gain: 0.12 });
  },
  saw: (s) => {
    s.tone({ type: 'sawtooth', from: 520, to: 940, time: 0.4, gain: 0.15, cutoff: 3600 });
    s.noise({ from: 3200, to: 5400, q: 5, time: 0.42, gain: 0.26 });
  },
  clang: (s) => {
    for (const [from, gain] of [[523, 0.16], [1187, 0.11], [1963, 0.07], [2837, 0.04]]) s.tone({ from, to: from * 0.985, time: 0.42, gain });
    s.noise({ from: 5200, q: 1, time: 0.05, gain: 0.2 });
  },
  launch: (s) => {
    s.noise({ from: 500, to: 2300, q: 0.7, time: 0.42, gain: 0.34, attack: 0.02 });
    s.tone({ type: 'sawtooth', from: 120, to: 260, time: 0.34, gain: 0.16, cutoff: 900 });
  },
  thud: (s) => {
    s.tone({ from: 150, to: 40, time: 0.34, gain: 0.7 });
    s.noise({ filter: 'lowpass', from: 1600, to: 200, time: 0.24, gain: 0.4 });
  },
  zap: (s) => {
    for (let i = 0; i < 5; i++) {
      s.noise({ from: 2600 + Math.random() * 3600, q: 3, time: 0.06, gain: 0.26, delay: i * 0.055 });
      s.tone({ type: 'square', from: 70 + Math.random() * 90, time: 0.05, gain: 0.12, delay: i * 0.055, cutoff: 2600 });
    }
  },
  explosion: (s) => {
    s.noise({ filter: 'lowpass', from: 2400, to: 90, time: 0.75, gain: 0.55 });
    s.tone({ from: 120, to: 30, time: 0.6, gain: 0.6 });
  },
  plasma: (s) => {
    s.tone({ type: 'sawtooth', from: 70, to: 330, time: 0.7, gain: 0.14, attack: 0.4, cutoff: 1100 });
    s.tone({ from: 220, to: 660, time: 0.7, gain: 0.08, attack: 0.4 });
  },
  whoosh: (s) => s.noise({ from: 420, to: 1900, q: 1.1, time: 0.34, gain: 0.2, attack: 0.12 }),
  railcharge: (s) => {
    s.tone({ type: 'sawtooth', from: 55, to: 660, time: 1.15, gain: 0.13, attack: 0.8, cutoff: 2200 });
    s.notes([220, 277, 330, 440, 554], { type: 'square', time: 0.09, gain: 0.05, step: 0.13, delay: 0.5, cutoff: 3000 });
  },
  rail: (s) => {
    s.noise({ filter: 'lowpass', from: 7000, to: 140, time: 0.95, gain: 0.6 });
    s.tone({ type: 'sawtooth', from: 2400, to: 60, time: 0.5, gain: 0.22, cutoff: 6000 });
    s.tone({ from: 95, to: 26, time: 0.95, gain: 0.8 });
  },

  // Защита
  shield: (s) => {
    s.notes([330, 494, 659], { time: 0.55, gain: 0.12, step: 0.06 });
    s.noise({ from: 700, to: 2600, q: 2, time: 0.5, gain: 0.08, attack: 0.18 });
  },
  ice: (s) => {
    s.notes([1319, 1760, 2093, 2637, 3136], { time: 0.4, gain: 0.055, step: 0.055 });
    s.noise({ filter: 'highpass', from: 3600, time: 0.7, gain: 0.07, attack: 0.2 });
  },
  mirror: (s) => {
    s.notes([988, 1480, 1976], { time: 0.7, gain: 0.08, step: 0.045 });
    s.tone({ from: 2960, to: 2940, time: 0.5, gain: 0.04 });
  },
  smoke: (s) => s.noise({ from: 2200, to: 380, q: 0.5, time: 0.9, gain: 0.3, attack: 0.02 }),
  repair: (s) => {
    for (let i = 0; i < 5; i++) s.noise({ from: 5200, q: 4, time: 0.05, gain: 0.12, delay: 0.32 + i * 0.13 });
    s.notes([523, 659, 784, 988], { type: 'triangle', time: 0.26, gain: 0.08, step: 0.12, delay: 0.3 });
  },
  power: (s) => {
    s.tone({ type: 'sawtooth', from: 65, to: 260, time: 0.65, gain: 0.18, attack: 0.4, cutoff: 1500 });
    s.notes([262, 392, 523, 784], { type: 'triangle', time: 0.2, gain: 0.1, step: 0.1, delay: 0.3 });
  },
  plate: (s) => {
    s.tone({ from: 210, to: 90, time: 0.16, gain: 0.36 });
    for (const from of [640, 1010, 1730]) s.tone({ from, to: from * 0.98, time: 0.24, gain: 0.07 });
  },
};

const MUTE_KEY = 'steel-deck-muted';
/** Общая громкость. */
const VOLUME = 1.15;
/** Один и тот же звук не повторяется чаще, чем раз в столько секунд. */
const REPEAT_GAP = 0.05;

export class Sound {
  #synth = null;
  #lastPlayed = new Map();

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  /** Включает звук. Вызывается по первому действию игрока — раньше браузер не разрешает. */
  unlock() {
    if (!this.#synth && window.AudioContext) {
      this.#synth = new Synth(new AudioContext());
      this.setMuted(this.muted);
    }
    // Телефон приостанавливает звук, например на время звонка. Не разрешит сейчас — попробуем при следующем действии.
    const context = this.#synth?.context;
    if (context && context.state !== 'running') context.resume().catch(() => {});
  }

  play(name) {
    const synth = this.#synth;
    if (!synth || this.muted || synth.context.state !== 'running') return;
    const now = synth.context.currentTime;
    if (now - (this.#lastPlayed.get(name) ?? -1) < REPEAT_GAP) return;
    this.#lastPlayed.set(name, now);
    RECIPES[name]?.(synth);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.#synth) this.#synth.output.gain.value = muted ? 0 : VOLUME;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Настройка просто не сохранится.
    }
  }
}
