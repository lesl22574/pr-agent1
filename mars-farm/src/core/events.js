/**
 * Шина событий. Логика сообщает «что произошло», а графика, звук и интерфейс
 * подписываются на то, что им интересно, и ничего не знают друг о друге.
 */
export class EventBus {
  #listeners = new Map();
  #quiet = false;

  /** Возвращает функцию отписки. Тип '*' получает все события. */
  on(type, fn) {
    if (!this.#listeners.has(type)) this.#listeners.set(type, new Set());
    this.#listeners.get(type).add(fn);
    return () => this.#listeners.get(type)?.delete(fn);
  }

  emit(type, payload = {}) {
    if (this.#quiet) return;
    for (const fn of this.#listeners.get(type) ?? []) fn(payload, type);
    for (const fn of this.#listeners.get('*') ?? []) fn(payload, type);
  }

  /** Выполняет fn, не рассылая событий: например, когда проматывается время отсутствия. */
  quietly(fn) {
    this.#quiet = true;
    try {
      fn();
    } finally {
      this.#quiet = false;
    }
  }
}
