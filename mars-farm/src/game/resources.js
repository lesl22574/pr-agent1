import { BALANCE } from '../config/balance.js';
import { sunElevation } from './clock.js';
import { getStats } from './stats.js';

export function updateResources(game, dt) {
  const { state } = game;
  const stats = getStats(state);

  // Солнечные панели
  const sun = Math.max(0, sunElevation(state.clock.t));
  const storm = state.weather.stormLeft > 0 ? BALANCE.weather.solarFactor : 1;
  const solar = stats.solarPower * Math.min(1, sun * 1.25) * storm;
  state.energy = Math.min(state.energy + solar * dt, stats.energyCapacity);

  // Ледяной бур
  const room = Math.max(0, stats.waterCapacity - state.water);
  const affordable = state.energy / BALANCE.extractorEnergyPerWater;
  const water = Math.min(stats.waterRate * dt, room, affordable);
  if (water > 0) {
    state.water += water;
    state.energy = Math.max(0, state.energy - water * BALANCE.extractorEnergyPerWater);
  }

  game.flows.solar = solar;
  game.flows.water = dt > 0 ? water / dt : 0;
}
