import { UPGRADE_BY_ID } from '../config/upgrades.js';

export function getUpgradeInfo(state, id) {
  const def = UPGRADE_BY_ID[id];
  const level = state.upgrades[id] ?? def.startLevel;
  const max = def.startLevel + def.costs.length;
  const cost = level < max ? def.costs[level - def.startLevel] : null;
  const locked = (def.requiresLevel ?? 1) > state.level;
  return { def, level, max, cost, locked };
}

export function buyUpgrade(game, id) {
  const { state, bus } = game;
  const info = getUpgradeInfo(state, id);
  if (info.cost === null) return { ok: false, reason: 'Уже максимальный уровень' };
  if (info.locked) return { ok: false, reason: `Откроется на уровне ${info.def.requiresLevel}` };
  if (state.credits < info.cost) {
    return { ok: false, reason: `Накопим ещё ${Math.ceil(info.cost - state.credits)} кредитов` };
  }
  state.credits -= info.cost;
  state.upgrades[id] = info.level + 1;
  bus.emit('upgrade:bought', { id, level: info.level + 1 });
  return { ok: true };
}
