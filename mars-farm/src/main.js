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
  notice.innerHTML = '<strong>3D-сцена не запустилась</strong><span>Проверьте, что в Chrome включено аппаратное ускорение, затем перезапустите браузер и откройте index.html снова.</span>';
  document.body.appendChild(notice);
}
