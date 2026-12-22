/**
 * Палитра суток: между соседними ключами цвета плавно перетекают.
 *
 * t               время суток: 0 — полночь, 0.5 — полдень
 * top, mid, low   цвет неба: зенит, середина, горизонт (горизонт — ещё и дымка вдали)
 * sun, sunPower   цвет и сила солнца
 * sky, ground     рассеянный свет сверху и отражённый от грунта; ambient — его сила
 * halo            сияние вокруг солнца: на Марсе закаты голубые
 */
export const DAY_KEYS = [
  { t: 0.0, top: '#0b1033', mid: '#1b1f52', low: '#3d3268', sun: '#ff9a62', sunPower: 0, sky: '#6a7ad0', ground: '#4a2d48', ambient: 1.35, halo: '#000000' },
  { t: 0.15, top: '#121742', mid: '#2f2b66', low: '#6a477c', sun: '#ff9a62', sunPower: 0, sky: '#7480cf', ground: '#54304a', ambient: 1.35, halo: '#20306a' },
  { t: 0.2, top: '#2f3a80', mid: '#8a628f', low: '#f0a08a', sun: '#ff9d66', sunPower: 0.5, sky: '#9a92d2', ground: '#8a4a48', ambient: 1.45, halo: '#8fc6ff' },
  { t: 0.25, top: '#6a6fae', mid: '#d69a9c', low: '#ffcb9e', sun: '#ffb87c', sunPower: 2.9, sky: '#b0a4dc', ground: '#a8583f', ambient: 1.5, halo: '#a8d6ff' },
  { t: 0.34, top: '#b38c9c', mid: '#edb596', low: '#ffdfba', sun: '#ffd8a8', sunPower: 3.7, sky: '#bdb2e2', ground: '#b8623f', ambient: 1.42, halo: '#ffe9c9' },
  { t: 0.5, top: '#cf9477', mid: '#eebc92', low: '#ffe4c4', sun: '#fff0d8', sunPower: 3.5, sky: '#c4bbe4', ground: '#bd6a45', ambient: 1.3, halo: '#fff3dc' },
  { t: 0.68, top: '#bd8886', mid: '#efb088', low: '#ffd9a8', sun: '#ffdca6', sunPower: 3.4, sky: '#bdb0e0', ground: '#b8623f', ambient: 1.4, halo: '#ffe4bd' },
  { t: 0.76, top: '#7a6ba0', mid: '#e3988c', low: '#ffc187', sun: '#ffb068', sunPower: 2.9, sky: '#ab9cd8', ground: '#a8553f', ambient: 1.5, halo: '#b8dcff' },
  { t: 0.82, top: '#39407f', mid: '#a0709c', low: '#f8a582', sun: '#ff9258', sunPower: 0.6, sky: '#948cd0', ground: '#84464a', ambient: 1.5, halo: '#9ad4ff' },
  { t: 0.87, top: '#1a2056', mid: '#4f4484', low: '#a96688', sun: '#ff9258', sunPower: 0, sky: '#7a80cc', ground: '#5c354c', ambient: 1.4, halo: '#4a7ac0' },
  { t: 0.93, top: '#0e1339', mid: '#22255a', low: '#4b3a70', sun: '#ff9258', sunPower: 0, sky: '#6c7bd0', ground: '#4a2d48', ambient: 1.35, halo: '#000000' },
];

/** Дневное небо ожившей планеты: к нему постепенно стремится палитра. */
export const LIVING_SKY = { top: '#4a97de', mid: '#93cdf0', low: '#e3f3f1' };

/**
 * Стороны света для солнца: углы вокруг фермы в радианах (0 — к камере, положительные — вправо).
 * Закат виден за фермой, в просвете между горами, см. world/Terrain.js.
 */
export const SUN_PATH = { sunrise: 1.2, sunset: -2.55, height: 0.95 };

export const MOONLIGHT = { color: '#93a8ff', power: 1.6 };
