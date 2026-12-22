import { BALANCE } from '../config/balance.js';

const between = (game, [min, max]) => min + game.rng() * (max - min);

/** Изредка налетает пыльный ветер: панели дают меньше энергии. */
export function updateWeather(game, dt) {
  const weather = game.state.weather;
  const cfg = BALANCE.weather;

  if (weather.stormLeft > 0) {
    weather.stormLeft = Math.max(0, weather.stormLeft - dt);
    if (weather.stormLeft === 0) {
      weather.nextStorm = between(game, cfg.gap);
      weather.warned = false;
      game.bus.emit('weather:clear');
    }
    return;
  }

  weather.nextStorm -= dt;
  if (!weather.warned && weather.nextStorm <= cfg.warning) {
    weather.warned = true;
    game.bus.emit('weather:warning', { seconds: Math.ceil(weather.nextStorm) });
  }
  if (weather.nextStorm <= 0) {
    weather.stormLeft = between(game, cfg.duration);
    game.bus.emit('weather:storm', { duration: weather.stormLeft });
  }
}
