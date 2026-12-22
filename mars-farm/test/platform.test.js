import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Platform } from '../src/platform/Platform.js';

/** Имитация страницы: при загрузке скрипта сразу появляется YaGames. */
function fakePage({ withSdk = true, failLoad = false } = {}) {
  const calls = { scripts: [], ready: 0 };
  const scope = {};
  scope.document = {
    head: { append: (el) => calls.scripts.push(el.src) },
    createElement: () => ({}),
  };
  // Имитируем загрузку: как только добавлен скрипт, вызываем onload или onerror
  scope.document.head.append = (el) => {
    calls.scripts.push(el.src);
    if (withSdk) scope.YaGames = { init: async () => ({ features: { LoadingAPI: { ready: () => calls.ready++ } } }) };
    queueMicrotask(() => (failLoad ? el.onerror?.() : el.onload?.()));
  };
  return { scope, calls };
}

test('без SDK игра работает: init даёт false, методы не падают', async () => {
  const platform = new Platform({ scope: {}, timeout: 50 });
  assert.equal(await platform.init(), false);
  platform.gameReady();
  assert.equal(platform.language, 'ru');
  assert.deepEqual(await platform.showAd(), { kind: 'fullscreen', shown: false });
});

test('SDK загружается по адресу и вызывает gameready', async () => {
  const { scope, calls } = fakePage();
  const platform = new Platform({ url: 'https://example.test/sdk.js', scope });
  platform.gameReady();
  assert.equal(await platform.init(), true);
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(calls.scripts, ['https://example.test/sdk.js']);
  assert.equal(calls.ready, 1);
  platform.gameReady();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(calls.ready, 1, 'второй вызов не отправляет готовность повторно');
});

test('язык определяется платформой, а игра пока остаётся на русском', async () => {
  const scope = { YaGames: { init: async () => ({ environment: { i18n: { lang: 'en' } } }) } };
  const platform = new Platform({ scope });
  await platform.init();
  assert.equal(platform.detectedLanguage, 'en');
  assert.equal(platform.language, 'ru');
});

test('ошибка загрузки SDK не ломает игру', async () => {
  const { scope } = fakePage({ withSdk: false, failLoad: true });
  const platform = new Platform({ scope, timeout: 50 });
  assert.equal(await platform.init(), false);
  platform.gameReady();
});
