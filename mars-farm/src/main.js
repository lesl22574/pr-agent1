import { Timer } from 'three';
import { Game } from './Game.js';
import { clamp } from './core/math.js';
import { applyDevParams } from './dev.js';

const container = document.querySelector('#game');

function showNoWebGL(reason = '') {
  container.innerHTML = `<div class="no-webgl">
    <p><strong>Игре нужна графика WebGL 2.</strong></p>
    <p>Откройте её в свежей версии Chrome, Firefox, Safari или Edge.
    Если браузер уже новый, включите аппаратное ускорение в настройках и обновите драйвер видеокарты.</p>
    ${reason ? `<p class="no-webgl-note">${reason}</p>` : ''}
  </div>`;
}

let game = null;
try {
  const supported = !!document.createElement('canvas').getContext('webgl2');
  if (!supported) throw new Error('webgl2 unavailable');
  game = new Game(container);
} catch (error) {
  showNoWebGL(`Причина: ${error.message}`);
}

if (game) {
  applyDevParams(game);
  const timer = new Timer();
  timer.connect(document); // пока вкладка скрыта, время не копится
  game.stage.renderer.setAnimationLoop((now) => {
    timer.update(now);
    const dt = timer.getDelta(); // в самом первом кадре бывает меньше нуля
    game.tick(clamp(dt, 0, 0.1));
    game.render(dt);
  });
}
