import { BALANCE } from '../config/balance.js';
import { BUILDINGS } from '../config/buildings.js';
import { PRODUCTS, RECIPES } from '../config/dishes.js';
import { DECOR } from '../config/decor.js';
import { MAP, plotById } from '../config/map.js';
import { stageIndexFor } from '../config/stages.js';
import { WEATHER } from '../config/weather.js';

export const SAVE_VERSION = 1;

/**
 * Состояние игры — обычный объект без классов: его легко сохранить и посмотреть в консоли.
 *
 * beds       id грядки → { crop, growth 0…1, moisture 0…1 }
 * buildings  id площадки → { type, level }
 * store      id культуры → количество на складе
 * orders     карточки заказов; { wait } — заказ ещё в пути
 */
export function createState() {
  const state = {
    version: SAVE_VERSION,
    time: BALANCE.start.time * BALANCE.solSeconds,
    credits: BALANCE.start.credits,
    energy: BALANCE.start.energy,
    water: BALANCE.start.water,
    powered: true,
    life: 0,
    stage: 0,
    store: {},
    beds: {},
    buildings: {},
    orders: [],
    ordersCreated: 0,
    ordersDone: 0,
    decor: [],
    recipes: [],
    produced: {},
    quest: { index: 0, progress: 0 },
    weather: { type: 'clear', left: 140 },
    giftTimer: 0,
  };
  for (const plot of MAP.plots) {
    if (plot.built) placeBuilding(state, plot.id, plot.built);
  }
  return state;
}

export function placeBuilding(state, plotId, type) {
  state.buildings[plotId] = { type, level: 1 };
  const { beds = 0 } = BUILDINGS[type].levels[0].effects;
  for (let i = 0; i < beds; i++) {
    state.beds[`${plotId}:${i}`] ??= { crop: null, growth: 0, moisture: 0 };
  }
}

/**
 * Приводит сохранение к текущей версии данных: если при доработке из конфигов
 * исчезла культура или постройка, игра спокойно продолжится без неё.
 */
export function restoreState(raw) {
  if (!raw || raw.version !== SAVE_VERSION) return null;
  const state = { ...createState(), ...raw };

  for (const [plotId, building] of Object.entries(state.buildings)) {
    const type = BUILDINGS[building.type];
    if (!plotById[plotId] || !type) delete state.buildings[plotId];
    else building.level = Math.min(building.level, type.levels.length);
  }
  for (const [bedId, bed] of Object.entries(state.beds)) {
    if (!state.buildings[bedId.split(':')[0]]) delete state.beds[bedId];
    else if (bed.crop && !PRODUCTS[bed.crop]) Object.assign(bed, { crop: null, growth: 0 });
  }
  state.store = Object.fromEntries(Object.entries(state.store).filter(([id]) => PRODUCTS[id]));
  state.recipes = (state.recipes ?? []).filter((id) => RECIPES[id]);
  state.produced ??= {};
  state.orders = state.orders.filter(
    (order) => !order.items || Object.keys(order.items).every((id) => PRODUCTS[id]),
  );
  if (!WEATHER[state.weather.type]) state.weather = { type: 'clear', left: 60 };
  state.decor = (state.decor ?? []).filter((id) => DECOR[id]).slice(0, MAP.decorSpots.length);
  state.stage = stageIndexFor(state.life);
  return state;
}
