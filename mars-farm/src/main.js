import { Clock } from 'three';
import { Game } from './Game.js';
import { clamp } from './core/math.js';
import { applyDevParams } from './dev.js';
import { Platform } from './platform/Platform.js';

// Игра сама обрабатывает нажатия: правая кнопка и долгое нажатие на телефоне не открывают меню браузера.
// Запрет на весь документ, а не только на холст, потому что стартовый экран лежит поверх холста.
document.addEventListener('contextmenu', (event) => event.preventDefault());

const container = document.querySelector('#game');

function showNoWebGL(reason = '') {
  container.innerHTML = `<div class="no-webgl">
    <p><strong>Игре нужна трёхмерная графика WebGL.</strong></p>
    <p>Откройте её в свежей версии Chrome, Firefox, Safari или Edge.
    Если браузер уже новый, включите аппаратное ускорение в настройках и обновите драйвер видеокарты.</p>
    ${reason ? `<p class="no-webgl-note">${reason}</p>` : ''}
  </div>`;
}

let game = null;
try {
  const probe = document.createElement('canvas');
  if (!probe.getContext('webgl2') && !probe.getContext('webgl')) throw new Error('webgl unavailable');
  game = new Game(container);
  game.platform = new Platform();
  game.platform.init();
  game.platform.gameReady();
} catch (error) {
  showNoWebGL(`Причина: ${error.message}`);
}

if (game) {
  applyDevParams(game);
  const clock = new Clock();
  game.stage.renderer.setAnimationLoop(() => {
    // Пока вкладка скрыта, кадры не приходят, поэтому время не копится; большие скачки обрезаем
    const dt = clock.getDelta();
    game.tick(clamp(dt, 0, 0.1));
    game.render(dt);
  });
}
