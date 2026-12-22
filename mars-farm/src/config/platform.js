/**
 * Настройки платформы. Адрес SDK Яндекс Игр можно поменять, если Яндекс обновит его.
 */
export const YANDEX_SDK_URL = 'https://yandex.ru/games/sdk/v2';

/** Сколько ждать загрузки SDK. Если не дождались, игра работает без платформы. */
export const SDK_TIMEOUT_MS = 5000;

/** Язык интерфейса. Пока поддерживается только русский. */
export const DEFAULT_LANGUAGE = 'ru';
