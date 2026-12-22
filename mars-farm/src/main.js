import { Timer } from 'three';
import { Game } from './Game.js';
import { clamp } from './core/math.js';
import { applyDevParams } from './dev.js';

const container = document.querySelector('#game');

if (document.createElement('canvas').getContext('webgl2')) {
  const game = new Game(container);
  applyDevParams(game);

  const timer = new Timer();
  timer.connect(document); // пока вкладка скрыта, время не копится
  game.stage.renderer.setAnimationLoop((now) => {
    timer.update(now);
    const dt = timer.getDelta(); // в самом первом кадре бывает меньше нуля
    game.tick(clamp(dt, 0, 0.1));
    game.render(dt);
  });
} else {
  container.innerHTML = '<p class="no-webgl">Этой игре нужна трёхмерная графика WebGL 2. Откройте её в свежей версии Chrome, Firefox, Safari или Edge.</p>';
}
