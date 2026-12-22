import { Game } from './game/Game.js';

// Точка входа: создаём игру на канвасе #scene.
const canvas = document.getElementById('scene');
try {
  const game = new Game(canvas);
  // Удобно для отладки в консоли браузера.
  window.__game = game;
} catch (error) {
  console.error('Не удалось запустить 3D-сцену:', error);
  const notice = document.createElement('div');
  notice.className = 'render-error';
  const title = document.createElement('strong');
  title.textContent = '3D-сцена не запустилась';
  const detail = document.createElement('span');
  detail.textContent = `Причина: ${error.message}. Проверьте включение аппаратного ускорения в Chrome (chrome://settings/system), затем перезапустите браузер.`;
  notice.append(title, detail);
  document.body.appendChild(notice);
}
