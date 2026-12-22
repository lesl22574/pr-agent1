import { BALANCE } from '../config/balance.js';
import { CROPS, CROP_BY_ID } from '../config/crops.js';
import { STARTING_PLOTS } from '../config/layout.js';
import { isNight } from './clock.js';
import { addXp } from './rewards.js';

const OK = Object.freeze({ ok: true });
const no = (reason) => ({ ok: false, reason });
const missing = (need, have) => Math.ceil(need - have);

export function nextPlotCost(state) {
  const extra = state.plots.filter((p) => p.unlocked).length - STARTING_PLOTS.length;
  return BALANCE.plotCosts[Math.min(Math.max(extra, 0), BALANCE.plotCosts.length - 1)];
}

/** Если на грядках и складе пусто, а кредиты кончились — колония дарит картофель. */
export function seedPrice(state, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (cropId === CROPS[0].id && state.credits < crop.seedCost) {
    const nothingLeft =
      state.plots.every((p) => !p.crop) && Object.values(state.inventory).every((n) => !n);
    if (nothingLeft) return 0;
  }
  return crop.seedCost;
}

/** Что произойдёт при клике по грядке. */
export function getPlotAction(game, index, cropId = game.state.selectedCrop) {
  const { state } = game;
  const plot = state.plots[index];
  if (!plot.unlocked) return { type: 'clear', cost: nextPlotCost(state) };
  if (!plot.crop) return { type: 'plant', cropId, cost: seedPrice(state, cropId) };
  if (plot.crop.progress >= 1) return { type: 'harvest', cropId: plot.crop.id };
  if (plot.crop.moisture <= 0) {
    return { type: 'water', cropId: plot.crop.id, cost: BALANCE.waterPerWatering };
  }
  return { type: 'wait', cropId: plot.crop.id };
}

export function checkAction(game, action) {
  const { state } = game;
  switch (action.type) {
    case 'clear':
      return state.credits >= action.cost
        ? OK
        : no(`Накопим ещё ${missing(action.cost, state.credits)} кредитов на расчистку`);
    case 'plant': {
      const crop = CROP_BY_ID[action.cropId];
      if (crop.level > state.level) return no(`«${crop.name}» откроется на уровне ${crop.level}`);
      return state.credits >= action.cost
        ? OK
        : no(`Накопим ещё ${missing(action.cost, state.credits)} кредитов на семена`);
    }
    case 'water':
      return state.water >= action.cost ? OK : no('Подождём немного: бур добывает воду');
    case 'harvest':
      return OK;
    default:
      return no('Растение растёт');
  }
}

/**
 * Выполняет действие на грядке. `type` — ожидаемое действие: если грядка уже
 * изменилась (например, дрон успел раньше), ничего не происходит.
 */
export function performAction(game, index, type, cropId) {
  const action = getPlotAction(game, index, cropId);
  if (type && action.type !== type) return { ok: false, stale: true };
  const check = checkAction(game, action);
  if (!check.ok) return check;

  const { state, bus } = game;
  const plot = state.plots[index];

  switch (action.type) {
    case 'clear':
      state.credits -= action.cost;
      plot.unlocked = true;
      bus.emit('plot:cleared', { index });
      break;
    case 'plant':
      state.credits -= action.cost;
      plot.crop = { id: action.cropId, progress: 0, moisture: 0 };
      bus.emit('crop:planted', { index, cropId: action.cropId, free: action.cost === 0 });
      break;
    case 'water': {
      const crop = CROP_BY_ID[plot.crop.id];
      state.water -= action.cost;
      plot.crop.moisture = crop.growTime / crop.waterings;
      bus.emit('crop:watered', { index, cropId: crop.id });
      break;
    }
    case 'harvest': {
      const crop = CROP_BY_ID[plot.crop.id];
      plot.crop = null;
      state.inventory[crop.id] = (state.inventory[crop.id] ?? 0) + 1;
      state.stats.harvested += 1;
      bus.emit('crop:harvested', { index, cropId: crop.id, xp: crop.xp });
      addXp(game, crop.xp);
      break;
    }
    default:
      return { ok: false };
  }
  bus.emit('plot:changed', { index });
  return { ok: true, action };
}

export function updateGrowth(game, dt) {
  const { state } = game;
  const night = isNight(state.clock.t);
  state.plots.forEach((plot, index) => {
    const growing = plot.crop;
    if (!growing || growing.progress >= 1 || growing.moisture <= 0) return;

    const crop = CROP_BY_ID[growing.id];
    const boost = night && crop.nightBoost ? crop.nightBoost : 1;
    const step = Math.min(dt * boost, growing.moisture);
    growing.moisture -= step;
    growing.progress = Math.min(1, growing.progress + step / crop.growTime);

    if (growing.progress > 0.999) {
      growing.progress = 1;
      growing.moisture = 0;
      game.bus.emit('crop:ripe', { index, cropId: crop.id });
    } else if (growing.moisture <= 1e-6) {
      growing.moisture = 0;
      game.bus.emit('crop:thirsty', { index, cropId: crop.id });
    }
  });
}
