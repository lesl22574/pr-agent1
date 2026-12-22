/** Кривые движения: t идёт от 0 до 1. */
export const ease = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  outExpo: (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)),
  inExpo: (t) => (t <= 0 ? 0 : 2 ** (10 * t - 10)),
  /** Туда и обратно: 0 → 1 → 0. */
  bump: (t) => Math.sin(Math.PI * t),
};

/**
 * Игровые часы. Анимации записываются как обычный async-код:
 *
 *   await ticker.wait(0.2);
 *   await ticker.tween(0.5, (t) => { mesh.scale.setScalar(t); }, ease.out);
 *
 * Часы идут вместе с кадрами: если вкладка неактивна, всё ждёт её возвращения.
 */
export class Ticker {
  #jobs = new Set();

  tween(seconds, onUpdate, curve = ease.linear) {
    return new Promise((resolve) => {
      onUpdate(curve(0));
      this.#jobs.add({ time: 0, seconds, onUpdate, curve, resolve });
    });
  }

  wait(seconds) {
    return this.tween(seconds, () => {});
  }

  update(dt) {
    for (const job of [...this.#jobs]) {
      job.time += dt;
      const t = job.seconds > 0 ? Math.min(job.time / job.seconds, 1) : 1;
      job.onUpdate(job.curve(t));
      if (t >= 1) {
        this.#jobs.delete(job);
        job.resolve();
      }
    }
  }
}
