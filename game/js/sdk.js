/* ============================================================
   YANDEX GAMES SDK — обёртка
   • YaGames.init()
   • LoadingAPI.ready()        — сообщаем площадке, что игра готова
   • GameplayAPI.start()/stop() — разметка геймплея
   • adv.showFullscreenAdv()    — межстраничная реклама
   • on('game_api_pause'/'game_api_resume')
   • getPlayer()/getData()/setData() — облачный прогресс
   Если SDK недоступен (локальный запуск), всё работает как заглушка.
   ============================================================ */
window.YaSDK = (function () {
  'use strict';
  const CFG = window.GAME_CONFIG || {};
  const state = {
    available: false,
    ysdk: null,
    player: null,
    lang: null,
    lastAdAt: 0,
    adPending: false,
    offline: true
  };

  function log() {
    if (!CFG.debug) return;
    try { console.log.apply(console, ['[YSDK]'].concat([].slice.call(arguments))); } catch (e) {}
  }

  function loadScript(src, timeout) {
    return new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      let settled = false;
      const to = setTimeout(function () { if (!settled) { settled = true; reject(new Error('timeout: ' + src)); } }, timeout || 5000);
      s.src = src;
      s.async = true;
      s.onload = function () { if (!settled) { settled = true; clearTimeout(to); resolve(); } };
      s.onerror = function () { if (!settled) { settled = true; clearTimeout(to); reject(new Error('fail: ' + src)); } };
      document.head.appendChild(s);
    });
  }

  /* Инициализация SDK. Возвращает промис (никогда не отклоняется). */
  function init() {
    if (!CFG.useSDK) { log('SDK отключён в настройках'); return Promise.resolve(state); }
    const paths = CFG.sdkPaths || ['https://yandex.ru/games/sdk/v2', '/sdk.js', 'sdk.js'];

    // SDK грузится ТОЛЬКО при наличии сети. Офлайн — автономный режим без единого
    // сетевого запроса; когда сеть появится, SDK инициализируется и сообщит площадке ready().
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      log('сети нет — SDK не грузим, автономный режим');
      const onOnline = function () {
        window.removeEventListener('online', onOnline);
        init().then(function () { if (state.available) ready(); });
      };
      window.addEventListener('online', onOnline);
      return Promise.resolve(state);
    }

    // SDK уже мог подключиться иначе (например, статическим тегом) — не грузим его повторно
    const loader = window.YaGames
      ? Promise.resolve(state)
      : (function tryPaths(i) {
          if (i >= paths.length) return Promise.resolve(state);
          return loadScript(paths[i], 5000).then(function () {
            if (window.YaGames) return null;
            return tryPaths(i + 1);
          }, function (e) {
            log('не удалось загрузить', paths[i], e.message);
            return tryPaths(i + 1);
          });
        })(0);

    return loader.then(function () {
      if (!window.YaGames) { log('SDK недоступен — офлайн-режим'); return state; }
      return window.YaGames.init().then(function (ysdk) {
        state.ysdk = ysdk;
        state.available = true;
        state.offline = false;
        try { state.lang = (ysdk.environment && ysdk.environment.i18n && ysdk.environment.i18n.lang) || null; } catch (e) {}
        log('SDK подключён, язык площадки:', state.lang);

        // События паузы/возврата от площадки
        try {
          ysdk.on('game_api_pause', function () { if (window.CrosswordGame) window.CrosswordGame.onPlatformPause(); });
          ysdk.on('game_api_resume', function () { if (window.CrosswordGame) window.CrosswordGame.onPlatformResume(); });
        } catch (e) { log('on() не поддерживается'); }

        // Игрок (для облачных сохранений); без авторизации — локально на устройстве
        return ysdk.getPlayer({ scopes: false }).then(function (player) {
          state.player = player;
          return state;
        }, function () {
          log('игрок недоступен, прогресс только локальный');
          return state;
        });
      }, function (e) {
        log('YaGames.init ошибка:', e && e.message);
        return state;
      });
    });
  }

  /* Язык игры. Игра одноязычная (ru), поэтому функция-заглушка:
     язык площадки запрашивается, но всегда отдаём поддерживаемый код. */
  function getLang() {
    try {
      var l = state.lang || (state.ysdk && state.ysdk.environment && state.ysdk.environment.i18n && state.ysdk.environment.i18n.lang);
      l = String(l || 'ru').slice(0, 2).toLowerCase();
      return (l === 'ru') ? 'ru' : 'ru';   // пока единственный поддерживаемый язык — ru
    } catch (e) {
      return 'ru';
    }
  }

  /* Game Ready — вызывается, когда игра полностью готова к игре */
  function ready() {
    try { if (state.ysdk && state.ysdk.features && state.ysdk.features.LoadingAPI) state.ysdk.features.LoadingAPI.ready(); }
    catch (e) { log('LoadingAPI.ready ошибка', e); }
    log('LoadingAPI.ready()');
  }

  /* Разметка геймплея */
  function gameplayStart() {
    try { if (state.ysdk && state.ysdk.features && state.ysdk.features.GameplayAPI) state.ysdk.features.GameplayAPI.start(); }
    catch (e) {}
  }
  function gameplayStop() {
    try { if (state.ysdk && state.ysdk.features && state.ysdk.features.GameplayAPI) state.ysdk.features.GameplayAPI.stop(); }
    catch (e) {}
  }

  /* Межстраничная реклама. cb(wasShown) вызывается всегда. */
  function showFullscreenAd(cb) {
    const done = function (shown) { try { cb && cb(!!shown); } catch (e) {} };
    if (!state.available || !state.ysdk || !state.ysdk.adv) {
      try { console.info('YaSDK: межстраничная реклама пропущена — SDK недоступен или adv отсутствует (офлайн/не на площадке?)'); } catch (e) {}
      done(false); return;
    }

    const now = Date.now();
    const min = CFG.adMinInterval || 60000;
    if (state.lastAdAt && now - state.lastAdAt < min) {
      try { console.info('YaSDK: реклама отклонена — не прошло', Math.round(min / 1000), 'с с прошлого показа'); } catch (e) {}
      done(false); return;
    }
    if (state.adPending) { done(false); return; }

    state.adPending = true;
    let finished = false;
    const finish = function (wasShown) {
      if (finished) return;
      finished = true;
      state.adPending = false;
      if (wasShown) state.lastAdAt = Date.now();
      done(wasShown);
    };

    try {
      state.ysdk.adv.showFullscreenAdv({
        callbacks: {
          onOpen: function () {
            try { console.info('YaSDK: реклама открылась'); } catch (e) {}
            log('реклама открылась');
            try { if (window.CrosswordGame) window.CrosswordGame.onAdOpen(); } catch (e) {}
          },
          onClose: function (wasShown) {
            try { console.info('YaSDK: реклама закрыта, показывалась:', wasShown); } catch (e) {}
            log('реклама закрыта, показывалась:', wasShown);
            try { if (window.CrosswordGame) window.CrosswordGame.onAdClose(wasShown); } catch (e) {}
            finish(wasShown);
          },
          onError: function (err) {
            try { console.info('YaSDK: ошибка рекламы', err); } catch (e) {}
            log('ошибка рекламы', err);
            try { if (window.CrosswordGame) window.CrosswordGame.onAdClose(false); } catch (e) {}
            finish(false);
          }
        }
      });
    } catch (e) {
      log('showFullscreenAdv исключение', e);
      finish(false);
    }
  }

  /* ---------- Облачный прогресс ---------- */
  function loadCloud() {
    if (!state.player) return Promise.resolve(null);
    return state.player.getData(['progress']).then(function (data) {
      return (data && data.progress) ? data.progress : null;
    }, function () { return null; });
  }
  function saveCloud(progress) {
    if (!state.player) return;
    try { state.player.setData({ progress: progress }, false).catch(function () {}); } catch (e) {}
  }

  return {
    state: state,
    init: init,
    ready: ready,
    getLang: getLang,
    gameplayStart: gameplayStart,
    gameplayStop: gameplayStop,
    showFullscreenAd: showFullscreenAd,
    loadCloud: loadCloud,
    saveCloud: saveCloud
  };
})();
