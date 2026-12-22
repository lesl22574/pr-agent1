import { BALANCE } from '../config/balance.js';
import { CROPS } from '../config/crops.js';
import { UPGRADES } from '../config/upgrades.js';
import { getStats } from './stats.js';

export function addXp(game, amount) {
  if (!amount) return;
  const { state } = game;
  state.xp += amount;
  while (state.level < BALANCE.levelXp.length && state.xp >= BALANCE.levelXp[state.level]) {
    state.level += 1;
    game.bus.emit('level:up', {
      level: state.level,
      crops: CROPS.filter((c) => c.level === state.level),
      upgrades: UPGRADES.filter((u) => u.requiresLevel === state.level),
    });
  }
}

export function grant(game, { credits = 0, water = 0, xp = 0 } = {}) {
  const { state } = game;
  state.credits += credits;
  if (water) state.water = Math.min(state.water + water, getStats(state).waterCapacity);
  addXp(game, xp);
}
