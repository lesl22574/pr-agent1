// ============================================================
// YANDEX GAMES SDK: тонкая обёртка с заглушками.
// Игра работает и без SDK (локально/офлайн): все вызовы безопасны,
// а методы рекламы пока ничего не показывают.
// Когда придёт время публикации, рекламные заглушки заменяются
// на настоящие вызовы ysdk.adv.* в одном месте — здесь.
// ------------------------------------------------------------
// Методы:
//   initYandexGames()  — подгрузить SDK и инициализировать ysdk
//   gameReady()        — сигнал готовности игры (LoadingAPI.ready)
//   detectLanguage()   — определить язык через SDK (без отдельной настройки)
//   getLanguage()      — последний определённый язык (запасной вариант 'ru')
//   showFullscreenAd() — полноэкранная реклама (пока заглушка)
//   showRewardedAd()   — реклама с наградой (пока заглушка)
// ============================================================

const SDK_URL = 'https://yandex.ru/games/sdk/v2';
const SDK_LOAD_TIMEOUT_MS = 5000;

let ysdk = null;
let initPromise = null;
let readyCalled = false;
let detectedLanguage = 'ru';

function loadSdkScript() {
  return new Promise((resolve) => {
    if (window.YaGames) { resolve(true); return; }

    let settled = false;
    const finish = (value) => { if (!settled) { settled = true; resolve(value); } };

    // В index.html SDK уже подключён тегом <script async src="...">.
    // Если такого тега нет (например, страницу открыли не через index.html) —
    // добавляем его сами по тому же URL.
    const existing = document.querySelector(`script[src="${SDK_URL}"]`);
    if (!existing) {
      const script = document.createElement('script');
      script.src = SDK_URL;
      script.async = true;
      script.onload = () => finish(!!window.YaGames);
      script.onerror = () => finish(false);
      document.head.appendChild(script);
    }

    // Страховочный опрос: async-тег мог ещё грузиться или уже завершиться с ошибкой
    const startedAt = Date.now();
    const poll = setInterval(() => {
      if (window.YaGames) { clearInterval(poll); finish(true); }
      else if (Date.now() - startedAt > SDK_LOAD_TIMEOUT_MS) { clearInterval(poll); finish(false); }
    }, 100);
  });
}

// Подключить Yandex Games SDK (если доступен) и вернуть объект ysdk.
// Без сети/Yandex-окружения возвращает null — игра продолжает работу.
export async function initYandexGames() {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const loaded = await loadSdkScript();
        if (!loaded || !window.YaGames) return null;
        ysdk = await window.YaGames.init();
        const lang = ysdk?.environment?.i18n?.lang;
        if (typeof lang === 'string' && lang) detectedLanguage = lang;
        return ysdk;
      } catch (err) {
        console.warn('[YandexGames] инициализация недоступна, игра работает локально:', err);
        ysdk = null;
        return null;
      }
    })();
  }
  return initPromise;
}

// Сигнал готовности игры для Яндекс Игр (LoadingAPI.ready).
// Вызывать один раз, когда игра отрисована и готова к взаимодействию.
export function gameReady() {
  if (readyCalled) return;
  readyCalled = true;
  try {
    ysdk?.features?.LoadingAPI?.ready?.();
  } catch (err) {
    console.warn('[YandexGames] gameReady:', err);
  }
}

// Определить язык через SDK: после инициализации просто читаем готовое
// значение ysdk.environment.i18n.lang — отдельная настройка не нужна.
// Если SDK недоступен, остаётся запасной 'ru'.
export async function detectLanguage() {
  await initYandexGames();
  try {
    const lang = ysdk?.environment?.i18n?.lang;
    if (typeof lang === 'string' && lang) detectedLanguage = lang;
  } catch (err) {
    console.warn('[YandexGames] detectLanguage:', err);
  }
  return detectedLanguage;
}

// Последний определённый язык (синхронно; до инициализации — 'ru')
export function getLanguage() {
  return detectedLanguage;
}

// Полноэкранная реклама. ЗАГЛУШКА: пока ничего не показывает.
// Для публикации заменить тело на ysdk.adv.showFullscreenAdv({...}).
export function showFullscreenAd() {
  console.debug('[YandexGames] showFullscreenAd: заглушка, реклама не показана.');
  return Promise.resolve({ shown: false });
}

// Реклама с наградой. ЗАГЛУШКА: награда не выдаётся.
// Для публикации заменить тело на ysdk.adv.showRewardedVideo({...}).
export function showRewardedAd() {
  console.debug('[YandexGames] showRewardedAd: заглушка, реклама не показана.');
  return Promise.resolve({ shown: false, rewarded: false });
}

// Короткие алиасы на всякий случай
export const showAd = showFullscreenAd;

export function isYandexAvailable() {
  return !!ysdk;
}

export function getYsdk() {
  return ysdk;
}
