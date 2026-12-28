import { BALANCE } from '../config/balance.js';
import { BUILDINGS } from '../config/buildings.js';
import { CROPS } from '../config/crops.js';
import { ANIMAL_IDS, ANIMAL_PRODUCTS } from '../config/animals.js';
import { DECOR } from '../config/decor.js';
import { DISHES, PRODUCTS, RECIPES } from '../config/dishes.js';
import { MAP, plotById } from '../config/map.js';
import { LIFE_MAX, STAGES, stageIndexFor } from '../config/stages.js';
import { WEATHER } from '../config/weather.js';
import { clamp } from '../core/math.js';
import { createRng } from '../core/rng.js';
import { createState, placeBuilding } from './state.js';
import { QuestTracker } from './quests.js';
import { SYSTEMS } from './systems.js';

/** Самый длинный шаг логики: при лагах и перемотке время делится на такие отрезки. */
const MAX_STEP = 0.5;

/** Ниже этой влажности грядку можно полить заранее. */
const WATER_BELOW = 0.55;

/**
 * Логика игры. Ничего не знает о графике и интерфейсе, поэтому её легко тестировать.
 *
 * Действия возвращают { ok: true, … } или { ok: false, reason }.
 *
 * События в шине:
 *   plant { bedId, cropId }          water { bedId, by: 'farmer' | 'drone' }
 *   harvest { bedId, cropId, amount, life }
 *   ripe / dry { bedId, cropId }     sell { cropId, amount, credits }
 *   build { plotId, type }           upgrade { plotId, type, level }
 *   order:new { order }              order:done { order, credits }
 *   stage { index, stage }           weather { type, info }
 *   power { on }                     sol { sol }
 *   gift { credits }
 *   quest:progress | quest:done | quest:new { quest }
 */
export class Simulation {
  constructor({ bus, state = createState(), rng = createRng(Date.now()) }) {
    this.bus = bus;
    this.state = state;
    this.rng = rng;
    this.quests = new QuestTracker(this);
  }

  step(dt) {
    for (let left = dt; left > 1e-6; left -= MAX_STEP) {
      const part = Math.min(left, MAX_STEP);
      for (const system of SYSTEMS) system(this, part);
    }
  }

  // ── Время ────────────────────────────────────────────────────────────

  /** Номер марсианских суток, начиная с 1. */
  get sol() {
    return Math.floor(this.state.time / BALANCE.solSeconds) + 1;
  }

  /** Время суток от 0 до 1: 0 — полночь, 0.5 — полдень. */
  get dayTime() {
    return (this.state.time / BALANCE.solSeconds) % 1;
  }

  /** Яркость солнца от 0 (ночь) до 1 (полдень). */
  get sunlight() {
    const { sunrise, sunset } = BALANCE;
    const k = (this.dayTime - sunrise) / (sunset - sunrise);
    return k <= 0 || k >= 1 ? 0 : Math.sin(Math.PI * k) ** 0.7;
  }

  // ── Постройки и их суммарное действие ────────────────────────────────

  effectsOf(plotId) {
    const building = this.state.buildings[plotId];
    return building ? BUILDINGS[building.type].levels[building.level - 1].effects : {};
  }

  /** Сумма одного эффекта по всем постройкам. */
  total(effect) {
    let sum = 0;
    for (const plotId in this.state.buildings) sum += this.effectsOf(plotId)[effect] ?? 0;
    return sum;
  }

  get energyCap() {
    return BALANCE.base.energyCap + this.total('energyCap');
  }

  get waterCap() {
    return BALANCE.base.waterCap + this.total('waterCap');
  }

  get orderSlots() {
    return Math.min(BALANCE.maxOrderSlots, BALANCE.base.orderSlots + this.total('orderSlots'));
  }

  get energyRate() {
    const weather = WEATHER[this.state.weather.type];
    const income = this.total('solar') * this.sunlight * weather.solar;
    const night = this.total('nightPower') * (1 - Math.min(1, this.sunlight * 2));
    const wind = this.total('wind') * (1 - Math.min(1, this.sunlight * 2)) * weather.solar;
    return income + wind - this.total('power') - night;
  }

  get waterRate() {
    const pumped = this.state.powered ? this.total('water') : 0;
    return pumped + WEATHER[this.state.weather.type].water;
  }

  domeOf(bedId) {
    return this.effectsOf(bedId.split(':')[0]);
  }

  bedsOf(plotId) {
    const count = this.effectsOf(plotId).beds ?? 0;
    return Array.from({ length: count }, (_, i) => `${plotId}:${i}`);
  }

  // ── Озеленение ───────────────────────────────────────────────────────

  /** Доля озеленения от 0 до 1. */
  get lifeRatio() {
    return clamp(this.state.life / LIFE_MAX);
  }

  addLife(points) {
    const { state, bus } = this;
    state.life += points;
    const index = stageIndexFor(state.life);
    while (state.stage < index) {
      state.stage++;
      bus.emit('stage', { index: state.stage, stage: STAGES[state.stage] });
    }
  }

  isCropOpen(cropId) {
    return CROPS[cropId].stage <= this.state.stage;
  }

  /** Культура открыта по стадии, блюдо — когда изучен рецепт и есть кухня. */
  isProductOpen(id) {
    if (DISHES[id]) return this.state.recipes.includes(id) && this.#hasBuilding('kitchen');
    if (ANIMAL_PRODUCTS[id]) return this.#hasBuilding(ANIMAL_PRODUCTS[id].producer);
    return this.isCropOpen(id);
  }

  /** Животные производят товар: дробная часть копится до целой штуки. */
  produce(id, amount) {
    const { state } = this;
    state.produced[id] = (state.produced[id] ?? 0) + amount;
    const whole = Math.floor(state.produced[id]);
    if (whole > 0) {
      state.produced[id] -= whole;
      state.store[id] = (state.store[id] ?? 0) + whole;
    }
  }

  #hasBuilding(type) {
    return Object.values(this.state.buildings).some((building) => building.type === type);
  }

  isBuildingOpen(type) {
    return BUILDINGS[type].stage <= this.state.stage;
  }

  // ── Грядки ───────────────────────────────────────────────────────────

  /** Что стоит сделать с грядкой прямо сейчас: 'plant' | 'water' | 'harvest' | 'wait'. */
  bedAction(bedId) {
    const bed = this.state.beds[bedId];
    if (!bed) return null;
    if (!bed.crop) return 'plant';
    if (bed.growth >= 1) return 'harvest';
    return bed.moisture < WATER_BELOW ? 'water' : 'wait';
  }

  /** Выполняет подходящее действие. cropId нужен только для посадки. */
  tend(bedId, cropId) {
    const action = this.bedAction(bedId);
    if (action === 'plant') return this.plant(bedId, cropId);
    if (action === 'water') return this.water(bedId);
    if (action === 'harvest') return this.harvest(bedId);
    return { ok: false, action, reason: 'wait' };
  }

  plant(bedId, cropId) {
    const { state } = this;
    const bed = state.beds[bedId];
    const crop = CROPS[cropId];
    const action = 'plant';
    if (!bed || bed.crop) return { ok: false, action, reason: 'busy' };
    if (!crop || !this.isCropOpen(cropId)) return { ok: false, action, reason: 'locked' };
    if (state.credits < crop.seedPrice) return { ok: false, action, reason: 'credits' };

    state.credits -= crop.seedPrice;
    Object.assign(bed, { crop: cropId, growth: 0, nitrogen: false });
    // Сажаем сразу с поливом, если в баке есть вода
    const watered = state.water >= BALANCE.waterPerBed;
    if (watered) state.water -= BALANCE.waterPerBed;
    bed.moisture = Math.max(bed.moisture, watered ? 1 : BALANCE.dryStartMoisture);
    this.bus.emit('plant', { bedId, cropId, watered });
    return { ok: true, action };
  }

  water(bedId, by = 'farmer') {
    const { state } = this;
    const bed = state.beds[bedId];
    const action = 'water';
    if (!bed) return { ok: false, action, reason: 'busy' };
    if (state.water < BALANCE.waterPerBed) return { ok: false, action, reason: 'water' };
    state.water -= BALANCE.waterPerBed;
    bed.moisture = 1;
    this.bus.emit('water', { bedId, by });
    return { ok: true, action };
  }

  harvest(bedId) {
    const { state } = this;
    const bed = state.beds[bedId];
    const action = 'harvest';
    if (!bed?.crop || bed.growth < 1) return { ok: false, action, reason: 'wait' };
    const cropId = bed.crop;
    const { yield: [min, max], life, nitrogen } = CROPS[cropId];
    const amount = Math.max(1, Math.round(this.rng.int(min, max) * (1 + this.total('yieldBonus'))));
    state.store[cropId] = (state.store[cropId] ?? 0) + amount;
    Object.assign(bed, { crop: null, growth: 0 });
    if (nitrogen) this.#feedNeighbours(bedId);
    this.bus.emit('harvest', { bedId, cropId, amount, life });
    this.addLife(life);
    return { ok: true, action, cropId, amount };
  }

  /** Азот: после гороха две соседние грядки (сверху, снизу, слева или справа) растут быстрее. */
  #feedNeighbours(bedId) {
    const [plotId, index] = bedId.split(':');
    const count = this.effectsOf(plotId).beds ?? 0;
    const cols = 3; // купол — сетка 3×3
    const rows = Math.ceil(count / cols);
    const i = Number(index);
    const row = Math.floor(i / cols);
    const col = i % cols;
    const around = [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]];
    let given = 0;
    for (const [r, c] of around) {
      if (given >= 2 || r < 0 || c < 0 || r >= rows || c >= cols) continue;
      const bed = this.state.beds[`${plotId}:${r * cols + c}`];
      if (bed) {
        bed.nitrogen = true;
        given++;
      }
    }
  }

  /** Суммарный рост грядки с учётом компостера, ульев и азота. */
  growthSpeedOf(bedId, bed) {
    const base = this.domeOf(bedId).growth;
    const compost = 1 + this.total('compost');
    const bees = CROPS[bed.crop]?.pollinated ? 1 + Math.min(0.35, this.total('pollinate')) : 1;
    const nitrogen = bed.nitrogen ? 1.1 : 1;
    return base * compost * bees * nitrogen;
  }

  // ── Блюда ────────────────────────────────────────────────────────────

  /** Рецепт изучается в лаборатории. */
  learnRecipe(recipeId) {
    const { state } = this;
    const recipe = RECIPES[recipeId];
    const action = 'recipe';
    if (!recipe || state.recipes.includes(recipeId)) return { ok: false, action, reason: 'busy' };
    if (!this.#hasBuilding('lab')) return { ok: false, action, reason: 'locked' };
    if (recipe.stage > state.stage) return { ok: false, action, reason: 'locked' };
    if (state.credits < recipe.cost) return { ok: false, action, reason: 'credits' };

    state.credits -= recipe.cost;
    state.recipes.push(recipeId);
    this.bus.emit('recipe', { recipeId });
    return { ok: true, action };
  }

  /** Сколько раз можно приготовить блюдо: по самому дефицитному ингредиенту на складе. */
  cookable(dishId) {
    const { state } = this;
    if (!state.recipes.includes(dishId) || !this.#hasBuilding('kitchen')) return 0;
    return Math.min(...DISHES[dishId].ingredients.map((id) => state.store[id] ?? 0));
  }

  /** Готовит блюдо: по одной единице каждого ингредиента — в одно блюдо. */
  cook(dishId, times = 1) {
    const { state } = this;
    const action = 'cook';
    if (!DISHES[dishId]) return { ok: false, action, reason: 'locked' };
    if (!state.recipes.includes(dishId) || !this.#hasBuilding('kitchen')) return { ok: false, action, reason: 'locked' };
    const count = Math.min(times, this.cookable(dishId));
    if (count <= 0) return { ok: false, action, reason: 'store' };

    for (const id of DISHES[dishId].ingredients) state.store[id] -= count;
    state.store[dishId] = (state.store[dishId] ?? 0) + count;
    this.bus.emit('cook', { dishId, amount: count });
    return { ok: true, action, amount: count };
  }

  /** Цена одной единицы на складе, с учётом надбавки кухни для блюд. */
  unitPrice(id) {
    const base = PRODUCTS[id].sellPrice;
    return DISHES[id] ? Math.round(base * (1 + this.total('dishBonus'))) : base;
  }

  // ── Торговля ─────────────────────────────────────────────────────────

  sell(cropId, amount = 1) {
    const { state } = this;
    const count = Math.min(amount, state.store[cropId] ?? 0);
    if (count <= 0) return { ok: false, reason: 'empty' };
    const credits = Math.round(count * this.unitPrice(cropId) * (1 + this.total('sellBonus')));
    state.store[cropId] -= count;
    state.credits += credits;
    this.bus.emit('sell', { cropId, amount: count, credits });
    return { ok: true, credits };
  }

  orderReward(order) {
    return Math.round(order.reward * (1 + this.total('rewardBonus')));
  }

  canDeliver(order) {
    return Boolean(order.items) &&
      Object.entries(order.items).every(([id, count]) => (this.state.store[id] ?? 0) >= count);
  }

  deliver(orderId) {
    const { state } = this;
    const slot = state.orders.findIndex((order) => order.id === orderId);
    const order = state.orders[slot];
    if (!order) return { ok: false, reason: 'busy' };
    if (!this.canDeliver(order)) return { ok: false, reason: 'store' };

    for (const [id, count] of Object.entries(order.items)) state.store[id] -= count;
    const credits = this.orderReward(order);
    state.credits += credits;
    state.ordersDone++;
    state.orders[slot] = { wait: BALANCE.orderCooldown };
    this.bus.emit('order:done', { order, credits });
    this.addLife(order.life);
    return { ok: true, credits };
  }

  /** Меняет заказ на другой после короткой паузы. */
  replaceOrder(orderId) {
    const slot = this.state.orders.findIndex((order) => order.id === orderId);
    if (slot < 0) return { ok: false, reason: 'busy' };
    this.state.orders[slot] = { wait: BALANCE.orderCooldown };
    return { ok: true };
  }

  // ── Строительство ────────────────────────────────────────────────────

  build(plotId, type) {
    const { state } = this;
    const plot = plotById[plotId];
    const info = BUILDINGS[type];
    if (!plot || !info || plot.kind !== info.plot || state.buildings[plotId]) {
      return { ok: false, reason: 'busy' };
    }
    if (!this.isBuildingOpen(type)) return { ok: false, reason: 'locked' };
    const { price } = info.levels[0];
    if (state.credits < price) return { ok: false, reason: 'credits' };

    state.credits -= price;
    placeBuilding(state, plotId, type);
    this.bus.emit('build', { plotId, type });
    return { ok: true };
  }

  /** Следующий уровень постройки или null, если она уже улучшена полностью. */
  nextLevel(plotId) {
    const building = this.state.buildings[plotId];
    return building ? (BUILDINGS[building.type].levels[building.level] ?? null) : null;
  }

  upgrade(plotId) {
    const { state } = this;
    const next = this.nextLevel(plotId);
    if (!next) return { ok: false, reason: 'busy' };
    if (state.credits < next.price) return { ok: false, reason: 'credits' };
    const building = state.buildings[plotId];
    state.credits -= next.price;
    building.level++;
    this.bus.emit('upgrade', { plotId, type: building.type, level: building.level });
    return { ok: true };
  }

  // ── Декор ────────────────────────────────────────────────────────────

  /** Покупает декор; он встаёт на следующее свободное место. */
  buyDecor(decorId) {
    const { state } = this;
    const info = DECOR[decorId];
    const action = 'decor';
    if (!info || state.stage < info.stage) return { ok: false, action, reason: 'locked' };
    if (state.decor.includes(decorId)) return { ok: false, action, reason: 'busy' };
    if (state.decor.length >= MAP.decorSpots.length) return { ok: false, action, reason: 'busy' };
    if (state.credits < info.price) return { ok: false, action, reason: 'credits' };

    state.credits -= info.price;
    state.decor.push(decorId);
    this.bus.emit('decor', { decorId, index: state.decor.length - 1 });
    return { ok: true, action };
  }

  // ── Погода ───────────────────────────────────────────────────────────

  setWeather(type) {
    const info = WEATHER[type];
    this.state.weather = { type, left: this.rng.range(...info.duration) };
    this.bus.emit('weather', { type, info });
  }
}
