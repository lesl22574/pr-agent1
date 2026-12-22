import '@fontsource/russo-one';
import '@fontsource/exo-2/400.css';
import '@fontsource/exo-2/600.css';
import '@fontsource/exo-2/800.css';
import './styles/base.css';
import './styles/cards.css';
import './styles/hud.css';
import './styles/screens.css';

import { Stage } from './scene/stage.js';
import { World } from './scene/world.js';
import { Sfx } from './audio/sfx.js';
import { GameController } from './game/controller.js';

const loader = document.getElementById('loader');

try {
  const stage = new Stage(document.getElementById('scene'));
  const world = new World(stage);
  const game = new GameController({ stage, world, sfx: new Sfx(), root: document.getElementById('ui') });
  stage.start();
  game.showMenu();
  loader.remove();
  if (import.meta.env.DEV) window.__arena = { game, stage, world };
} catch (error) {
  console.error(error);
  loader.textContent = 'Для 3D-арены нужен браузер с поддержкой WebGL 2.';
}
