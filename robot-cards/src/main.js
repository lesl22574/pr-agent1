import './ui/styles/base.css';
import './ui/styles/card.css';
import './ui/styles/hud.css';
import './ui/styles/screens.css';
import { Game } from './game.js';
import { h } from './ui/dom.js';

/**
 * Параметры в адресе помогают при разработке:
 *   ?fight=3   — сразу начать с третьего боя;
 *   ?seed=42   — одни и те же карты при каждом запуске;
 *   ?quality=0 — закрепить ступень графики (0 — лучшая, 3 — самая лёгкая).
 */
const params = new URLSearchParams(location.search);
const number = (name) => (params.has(name) ? Number(params.get(name)) : undefined);

const root = document.querySelector('#game');

try {
  const game = new Game(root, {
    seed: number('seed'),
    fight: number('fight'),
    quality: number('quality'),
  });
  game.run();

  // Доступ из консоли браузера: удобно пробовать эффекты и позы.
  if (import.meta.env.DEV) window.game = game;
} catch (error) {
  if (!/WebGL/.test(error.message)) throw error;
  root.replaceChildren(
    h(
      'div',
      { class: 'notice', role: 'status' },
      h('h1', {}, 'Роботы почти готовы'),
      h('p', {}, 'Для арены нужна трёхмерная графика (WebGL). Включите аппаратное ускорение в настройках браузера и обновите страницу.'),
    ),
  );
}
