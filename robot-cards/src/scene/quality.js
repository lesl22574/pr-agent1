import { GRAPHICS } from '../config.js';

/**
 * Ступени графики, от лучшей к самой лёгкой.
 * pixelRatio — плотность пикселей, samples — сглаживание краёв,
 * shadows — размер карты теней (0 — без теней), bloom — свечение.
 */
export const QUALITY = [
  { pixelRatio: GRAPHICS.maxPixelRatio, samples: 4, shadows: 2048, bloom: true },
  { pixelRatio: 1.25, samples: 2, shadows: 1024, bloom: true },
  { pixelRatio: 1, samples: 0, shadows: 1024, bloom: false },
  { pixelRatio: 0.6, samples: 0, shadows: 0, bloom: false },
];

/** Сколько кадров и миллисекунд нужно, чтобы судить о скорости. */
const MIN_FRAMES = 8;
const MIN_MS = 1500;
/** Облегчение помогло, если кадр стал короче хотя бы на 15%. */
const HELPED = 0.85;
/** Во сколько раз кадр должен быть дольше нормы, чтобы перейти сразу через ступень. */
const FAR_BEHIND = 4;
/** До какой длительности (в долях нормы) кадры похожи на ограничение в 30 кадров в секунду. */
const CAPPED = 1.6;

/**
 * Следит за скоростью кадров и подбирает ступень графики.
 *
 * Судит по типичному кадру (середина ряда), поэтому редкие задержки, например
 * подготовка шейдеров, ступень не меняют. Телефон в режиме экономии заряда сам
 * держит 30 кадров в секунду: лёгкая графика его не ускоряет, поэтому в таком
 * случае возвращается лучшая.
 */
export class QualityWatch {
  level = 0;
  #frames = [];
  #total = 0;
  #firstSlow = null;
  #settled = false;

  /** Учитывает длительность кадра в мс. Возвращает true, если ступень изменилась. */
  frame(ms) {
    if (this.#settled) return false;
    this.#frames.push(ms);
    this.#total += ms;
    if (this.#frames.length < MIN_FRAMES || this.#total < MIN_MS) return false;

    const typical = this.#frames.sort((a, b) => a - b)[this.#frames.length >> 1];
    this.#frames = [];
    this.#total = 0;
    if (typical <= GRAPHICS.slowFrameMs) return false;

    this.#firstSlow ??= typical;
    const last = QUALITY.length - 1;
    if (this.level < last) {
      const step = typical > GRAPHICS.slowFrameMs * FAR_BEHIND ? 2 : 1;
      this.level = Math.min(last, this.level + step);
      return true;
    }

    this.#settled = true;
    const capped = typical < GRAPHICS.slowFrameMs * CAPPED && typical > this.#firstSlow * HELPED;
    if (capped) this.level = 0;
    return capped;
  }
}
