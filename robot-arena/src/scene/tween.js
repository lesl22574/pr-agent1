/**
 * Крошечный планировщик анимаций. Всё время идёт от игрового цикла, поэтому
 * анимации и паузы можно мгновенно отменить вызовом clearTweens().
 */
const active = new Set();

export const ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  outCubic: (t) => 1 - (1 - t) ** 3,
  inCubic: (t) => t * t * t,
  outBack: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
};

/** onUpdate получает сглаженный прогресс 0…1 и «сырой» прогресс. */
export function tween(duration, onUpdate, easing = ease.inOut) {
  return new Promise((resolve) => {
    active.add({ elapsed: 0, duration, onUpdate, easing, resolve });
  });
}

export const wait = (duration) => tween(duration, () => {}, ease.linear);

/** Плавно меняет числовые поля объекта. */
export function tweenTo(object, target, duration, easing) {
  const from = {};
  for (const key of Object.keys(target)) from[key] = object[key];
  return tween(
    duration,
    (k) => {
      for (const key of Object.keys(target)) object[key] = from[key] + (target[key] - from[key]) * k;
    },
    easing,
  );
}

export function updateTweens(dt) {
  for (const item of [...active]) {
    if (!active.has(item)) continue;
    item.elapsed += dt;
    const raw = item.duration > 0 ? Math.min(1, item.elapsed / item.duration) : 1;
    item.onUpdate(item.easing(raw), raw);
    if (raw >= 1) {
      active.delete(item);
      item.resolve();
    }
  }
}

export function clearTweens() {
  active.clear();
}
