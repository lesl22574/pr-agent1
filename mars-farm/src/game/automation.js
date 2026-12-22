import { BALANCE } from '../config/balance.js';
import { checkAction, getPlotAction, performAction } from './farming.js';
import { getStats } from './stats.js';

/** Роли дронов: какое действие выполняют и какая характеристика задаёт их число. */
const ROLES = [
  { kind: 'harvest', stat: 'harvestDrones' },
  { kind: 'water', stat: 'waterDrones' },
  { kind: 'plant', stat: 'seederDrones' },
];

function syncCrew(game, stats) {
  for (const { kind, stat } of ROLES) {
    let have = game.drones.filter((d) => d.kind === kind).length;
    while (have < stats[stat]) {
      game.drones.push({ id: `${kind}-${have}`, kind, target: null, timer: 0, rest: 0.6 });
      have += 1;
    }
  }
}

function findTarget(game, drone) {
  const taken = new Set(game.drones.map((d) => d.target).filter((t) => t !== null));
  return game.state.plots.findIndex((plot, index) => {
    if (taken.has(index) || !plot.unlocked) return false;
    const action = getPlotAction(game, index);
    return action.type === drone.kind && checkAction(game, action).ok;
  });
}

export function updateDrones(game, dt) {
  syncCrew(game, getStats(game.state));
  const { state, bus } = game;

  for (const drone of game.drones) {
    if (drone.target !== null) {
      drone.timer -= dt;
      if (drone.timer > 0) continue;
      const plotIndex = drone.target;
      const result = performAction(game, plotIndex, drone.kind, state.selectedCrop);
      if (result.ok) state.energy = Math.max(0, state.energy - BALANCE.drone.energyPerTask);
      drone.target = null;
      drone.rest = BALANCE.drone.rest;
      bus.emit('drone:done', { drone, plotIndex, ok: result.ok });
      continue;
    }

    drone.rest -= dt;
    if (drone.rest > 0 || state.energy < BALANCE.drone.energyPerTask) continue;
    const target = findTarget(game, drone);
    if (target >= 0) {
      drone.target = target;
      drone.timer = BALANCE.drone.travelTime;
      bus.emit('drone:assign', { drone, plotIndex: target });
    }
  }
}
