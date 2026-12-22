import { DEFAULT_LANGUAGE, SDK_TIMEOUT_MS, YANDEX_SDK_URL } from '../config/platform.js';

/**
 * Связь с платформой (Яндекс Игры). Без SDK, например при запуске на своём компьютере,
 * все методы просто ничего не делают, и игра работает как обычно.
 *
 *   const platform = new Platform();
 *   await platform.init();      // загрузить SDK по адресу и инициализировать
 *   platform.gameReady();       // сообщить платформе, что игра загрузилась
 *   platform.language;          // язык интерфейса (пока всегда 'ru')
 *   await platform.showAd();    // реклама (заглушка)
 */
export class Platform {
  /**
   * @param {{ url?: string, timeout?: number, scope?: object }} [options]
   *   scope — где искать YaGames и document; по умолчанию глобальный объект браузера.
   */
  constructor({ url = YANDEX_SDK_URL, timeout = SDK_TIMEOUT_MS, scope = globalThis } = {}) {
    this.url = url;
    this.timeout = timeout;
    this.scope = scope;
    this.ysdk = null;
    /** Язык, который определила платформа (например 'ru', 'en'), или null, если SDK недоступен. */
    this.detectedLanguage = null;
    this.#initing = null;
    this.#readyCalled = false;
  }

  #initing;
  #readyCalled;

  /** Загружает SDK по адресу и вызывает YaGames.init(). Возвращает true, если SDK доступен. */
  init() {
    this.#initing ??= this.#load().then(
      (ysdk) => {
        this.ysdk = ysdk;
        this.detectedLanguage = ysdk?.environment?.i18n?.lang ?? null;
        return Boolean(ysdk);
      },
      () => false,
    );
    return this.#initing;
  }

  /** Сообщает платформе, что игра загрузилась и готова к игре. Можно вызвать до init(). */
  gameReady() {
    if (this.#readyCalled) return;
    this.#readyCalled = true;
    this.#initing?.then(() => this.ysdk?.features?.LoadingAPI?.ready?.());
    // если init ещё не вызывали, вызываем сейчас: ready уйдёт сразу после загрузки SDK
    if (!this.#initing) this.init().then(() => this.ysdk?.features?.LoadingAPI?.ready?.());
  }

  /**
   * Язык интерфейса. Определяется платформой (см. detectedLanguage), но игра пока поддерживает
   * только русский, поэтому возвращается он. Когда появятся другие языки, здесь будет выбор.
   */
  get language() {
    return DEFAULT_LANGUAGE;
  }

  /** Показ рекламы. Заглушка: сразу возвращает результат, реклама не показывается. */
  async showAd(kind = 'fullscreen') {
    return { kind, shown: false };
  }

  async #load() {
    const { scope } = this;
    if (!scope.YaGames) await this.#loadScript(this.url);
    if (!scope.YaGames) return null;
    return scope.YaGames.init();
  }

  #loadScript(url) {
    const doc = this.scope.document;
    if (!doc) return Promise.resolve();
    return new Promise((resolve) => {
      const script = doc.createElement('script');
      const done = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, this.timeout);
      script.src = url;
      script.async = true;
      script.onload = done;
      script.onerror = done;
      doc.head.append(script);
    });
  }
}
