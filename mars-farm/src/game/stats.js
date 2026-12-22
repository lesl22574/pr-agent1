import { BALANCE } from '../config/balance.js';
import { UPGRADES } from '../config/upgrades.js';

/** Суммарные характеристики колонии с учётом всех улучшений. */
export function getStats(state) {
  const stats = {
    solarPower: 0,
    waterRate: 0,
    waterCapacity: BALANCE.baseCapacity.water,
    energyCapacity: BALANCE.baseCapacity.energy,
    waterDrones: 0,
    harvestDrones: 0,
    seederDrones: 0,
  };
  for (const upgrade of UPGRADES) {
    const level = state.upgrades[upgrade.id] ?? upgrade.startLevel;
    for (const [key, value] of Object.entries(upgrade.effects(level))) {
      stats[key] = (stats[key] ?? 0) + value;
    }
  }
  return stats;
}
