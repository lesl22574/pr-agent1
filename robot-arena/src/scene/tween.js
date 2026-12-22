/** Крошечная система анимаций: run() возвращает Promise, удобно строить цепочки. */
export const ease = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
};

export class Tweens {
  constructor() {
    this.active = new Set();
  }

  run(duration, onUpdate = () => {}, easing = ease.linear) {
    onUpdate(easing(0), 0); // сразу выставляем начальное состояние
    return new Promise((resolve) => {
      this.active.add({ time: 0, duration: Math.max(duration, 1e-4), onUpdate, easing, resolve });
    });
  }

  wait(duration) {
    return this.run(duration);
  }

  update(dt) {
    for (const tween of this.active) {
      tween.time += dt;
      const k = Math.min(tween.time / tween.duration, 1);
      tween.onUpdate(tween.easing(k), k);
      if (k >= 1) {
        this.active.delete(tween);
        tween.resolve();
      }
    }
  }
}
