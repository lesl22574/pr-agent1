import { clamp, ease } from './math.js';

/** Короткие анимации «от 0 до 1». Живут в игровом цикле, поэтому встают на паузу вместе с игрой. */
export class Tweens {
  #items = new Set();

  /**
   * @param {{duration?:number, delay?:number, easing?:(t:number)=>number, update:(k:number, raw:number)=>void, done?:()=>void}} options
   * @returns {() => void} функция досрочной остановки
   */
  add({ duration = 0.4, delay = 0, easing = ease.outCubic, update, done }) {
    const item = { time: -delay, duration, easing, update, done };
    this.#items.add(item);
    if (delay <= 0) update(easing(0), 0);
    return () => this.#items.delete(item);
  }

  tick(dt) {
    for (const item of this.#items) {
      item.time += dt;
      if (item.time < 0) continue;
      const raw = clamp(item.time / item.duration);
      item.update(item.easing(raw), raw);
      if (raw >= 1) {
        this.#items.delete(item);
        item.done?.();
      }
    }
  }
}
