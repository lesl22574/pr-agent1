import { BALANCE } from '../config/balance.js';
import { CROP_BY_ID } from '../config/crops.js';
import { GRID, STARTING_PLOTS } from '../config/layout.js';
import { UPGRADES } from '../config/upgrades.js';

export const SAVE_VERSION = 1;

export function createInitialState() {
  return {
    version: SAVE_VERSION,
    clock: { sol: 1, t: BALANCE.startTime },
    credits: BALANCE.start.credits,
    water: BALANCE.start.water,
    energy: BALANCE.start.energy,
    xp: 0,
    level: 1,
    plots: Array.from({ length: GRID.cols * GRID.rows }, (_, i) => ({
      unlocked: STARTING_PLOTS.includes(i),
      crop: null, // { id, progress: 0..1, moisture: секунды роста от полива }
    })),
    inventory: {},
    upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, u.startLevel])),
    orders: [{ id: 1, items: { potato: 3 }, reward: { credits: 60, xp: 12 } }],
    nextOrderId: 2,
    orderTimer: 2,
    rocketAway: 0,
    quest: { index: 0, progress: 0 },
    stats: { earned: 0, harvested: 0 },
    weather: { nextStorm: BALANCE.weather.firstStorm, stormLeft: 0, warned: false },
    selectedCrop: 'potato',
    seenIntro: false,
    muted: false,
  };
}

/**
 * Дополняет сохранение значениями по умолчанию, поэтому старые сохранения
 * продолжают работать после добавления новых полей.
 */
export function normalizeState(saved) {
  const base = createInitialState();
  if (!saved || saved.version !== SAVE_VERSION) return base;

  const state = { ...base, ...saved };
  state.clock = { ...base.clock, ...saved.clock };
  state.weather = { ...base.weather, ...saved.weather };
  state.quest = { ...base.quest, ...saved.quest };
  state.stats = { ...base.stats, ...saved.stats };
  state.upgrades = { ...base.upgrades, ...saved.upgrades };
  state.inventory = { ...saved.inventory };
  state.plots = base.plots.map((plot, i) => ({ ...plot, ...saved.plots?.[i] }));

  // Культуры, убранные из конфига, тихо исчезают из сохранения.
  for (const plot of state.plots) {
    if (plot.crop && !CROP_BY_ID[plot.crop.id]) plot.crop = null;
  }
  for (const id of Object.keys(state.inventory)) {
    if (!CROP_BY_ID[id]) delete state.inventory[id];
  }
  state.orders = (saved.orders ?? base.orders).filter((order) =>
    Object.keys(order.items).every((id) => CROP_BY_ID[id]),
  );
  if (!CROP_BY_ID[state.selectedCrop]) state.selectedCrop = base.selectedCrop;
  return state;
}
