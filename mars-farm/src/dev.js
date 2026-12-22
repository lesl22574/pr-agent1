import { BALANCE } from './config/balance.js';
import { clamp } from './core/math.js';

/**
 * Помощники для доработки. В консоли браузера доступен объект farm:
 *   farm.sim.addLife(100)     добавить озеленения
 *   farm.sim.state.credits    посмотреть или поменять кредиты
 *   farm.skip(60)             перемотать минуту
 *
 * Параметры адреса позволяют сразу попасть в нужный момент:
 *   ?play=1        пропустить заставку
 *   ?time=0.8      время суток (0 — полночь, 0.5 — полдень)
 *   ?life=300      очки озеленения
 *   ?credits=9999  кредиты
 *   ?quality=low   графика: high, medium, low
 */
export function applyDevParams(game) {
  const { sim, world } = game;
  const params = new URLSearchParams(location.search);
  const number = (key) => (params.has(key) ? Number(params.get(key)) : null);

  game.skip = (seconds) => {
    const step = 1 / 30;
    for (let left = seconds; left > 0; left -= step) {
      sim.step(step);
      world.tick(step, step);
    }
    game.ui.update();
  };

  if (number('credits') !== null) sim.state.credits = number('credits');
  if (number('life') !== null) {
    sim.addLife(Math.max(0, number('life') - sim.state.life));
    world.life = sim.lifeRatio;
  }
  if (number('time') !== null) sim.state.time = clamp(number('time')) * BALANCE.solSeconds;
  if (params.has('quality')) game.stage.setQuality(params.get('quality'));
  if (params.has('play')) {
    game.title.el.remove();
    game.start();
    world.rig.jumpTo({ ...world.rig.goal });
  }
  window.farm = game;
}
