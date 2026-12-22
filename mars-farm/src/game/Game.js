/**
 * Фасад игровой логики. Ничего не знает о three.js и DOM,
 * поэтому его легко тестировать (см. tests/) и переиспользовать.
 */
import { CROP_BY_ID } from '../config/crops.js';
import { updateDrones } from './automation.js';
import { advanceClock } from './clock.js';
import { EventBus } from './events.js';
import { checkAction, getPlotAction, performAction, updateGrowth } from './farming.js';
import { fulfillOrder, sellAll, updateMarket } from './market.js';
import { attachQuests, checkQuest } from './quests.js';
import { updateResources } from './resources.js';
import { createInitialState } from './state.js';
import { getStats } from './stats.js';
import { buyUpgrade } from './upgrades.js';
import { updateWeather } from './weather.js';

export class Game {
  constructor({ state, bus, rng } = {}) {
    this.state = state ?? createInitialState();
    this.bus = bus ?? new EventBus();
    this.rng = rng ?? Math.random;
    /** Дроны не сохраняются: их состав восстанавливается из улучшений. */
    this.drones = [];
    this.flows = { solar: 0, water: 0 };
    attachQuests(this);
  }

  get stats() {
    return getStats(this.state);
  }

  update(dt) {
    advanceClock(this, dt);
    updateWeather(this, dt);
    updateResources(this, dt);
    updateGrowth(this, dt);
    updateDrones(this, dt);
    updateMarket(this, dt);
    checkQuest(this);
  }

  plotAction(index, cropId) {
    return getPlotAction(this, index, cropId);
  }

  checkAction(action) {
    return checkAction(this, action);
  }

  perform(index, type, cropId) {
    return performAction(this, index, type, cropId);
  }

  selectCrop(cropId) {
    const crop = CROP_BY_ID[cropId];
    if (!crop) return { ok: false };
    if (crop.level > this.state.level) {
      return { ok: false, reason: `«${crop.name}» откроется на уровне ${crop.level}` };
    }
    this.state.selectedCrop = cropId;
    this.bus.emit('seed:selected', { cropId });
    return { ok: true };
  }

  sellAll() {
    return sellAll(this);
  }

  sendOrder(orderId) {
    return fulfillOrder(this, orderId);
  }

  buyUpgrade(id) {
    return buyUpgrade(this, id);
  }
}
