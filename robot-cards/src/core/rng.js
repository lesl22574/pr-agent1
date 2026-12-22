/**
 * Случайные числа с зерном: одно и то же зерно даёт одну и ту же партию.
 * Удобно для тестов и для повторения интересных боёв (`?seed=42` в адресе).
 */
export function createRng(seed = (Math.random() * 2 ** 32) >>> 0) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Новый перемешанный массив, исходный не меняется. */
export function shuffle(items, rng) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Несколько разных элементов из массива. */
export function sample(items, count, rng) {
  return shuffle(items, rng).slice(0, count);
}
