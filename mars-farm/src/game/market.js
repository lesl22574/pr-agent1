import { BALANCE } from '../config/balance.js';
import { CROPS, CROP_BY_ID } from '../config/crops.js';
import { addXp } from './rewards.js';

export function inventoryValue(state) {
  return Object.entries(state.inventory).reduce(
    (sum, [id, count]) => sum + CROP_BY_ID[id].sellPrice * count,
    0,
  );
}

function earn(game, amount) {
  game.state.credits += amount;
  game.state.stats.earned += amount;
  game.bus.emit('market:sold', { amount });
}

export function sellAll(game) {
  const amount = inventoryValue(game.state);
  if (amount <= 0) return { ok: false, reason: 'Склад пока пуст — соберите урожай' };
  game.state.inventory = {};
  earn(game, amount);
  return { ok: true, amount };
}

export function canFulfill(state, order) {
  return Object.entries(order.items).every(([id, qty]) => (state.inventory[id] ?? 0) >= qty);
}

/** Отправка заказа ракетой: награда выше обычной цены плюс опыт. */
export function fulfillOrder(game, orderId) {
  const { state, bus } = game;
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return { ok: false };
  if (state.rocketAway > 0) {
    return { ok: false, reason: `Ракета в пути, вернётся через ${Math.ceil(state.rocketAway)} с` };
  }
  if (!canFulfill(state, order)) return { ok: false, reason: 'Вырастим ещё немного для этого заказа' };

  for (const [id, qty] of Object.entries(order.items)) {
    state.inventory[id] -= qty;
    if (state.inventory[id] <= 0) delete state.inventory[id];
  }
  state.orders = state.orders.filter((o) => o.id !== orderId);
  state.orderTimer = BALANCE.orders.refreshDelay;
  state.rocketAway = BALANCE.rocket.awayTime;

  earn(game, order.reward.credits);
  bus.emit('order:sent', { order });
  addXp(game, order.reward.xp);
  bus.emit('orders:changed');
  return { ok: true, order };
}

export function createOrder(game) {
  const { state, rng } = game;
  const available = CROPS.filter((c) => c.level <= state.level);
  const pick = () => {
    // Чем новее культура, тем чаще её просят — так заказы растут вместе с игроком.
    const weights = available.map((_, i) => i + 1.5);
    let roll = rng() * weights.reduce((a, b) => a + b, 0);
    return available.find((_, i) => (roll -= weights[i]) <= 0) ?? available.at(-1);
  };

  const items = {};
  const kinds = available.length > 1 && rng() < 0.45 ? 2 : 1;
  while (Object.keys(items).length < kinds) {
    const crop = pick();
    items[crop.id] ??= 2 + Math.floor(rng() * 3);
  }

  let value = 0;
  let xp = 0;
  for (const [id, qty] of Object.entries(items)) {
    value += CROP_BY_ID[id].sellPrice * qty;
    xp += CROP_BY_ID[id].xp * qty;
  }
  return {
    id: state.nextOrderId++,
    items,
    reward: {
      credits: Math.round((value * BALANCE.orders.rewardMultiplier) / 5) * 5,
      xp: Math.round(xp * 0.75),
    },
  };
}

export function updateMarket(game, dt) {
  const { state, bus } = game;
  if (state.rocketAway > 0) {
    state.rocketAway = Math.max(0, state.rocketAway - dt);
    if (state.rocketAway === 0) bus.emit('rocket:landed');
  }
  if (state.orders.length < BALANCE.orders.slots) {
    state.orderTimer -= dt;
    if (state.orderTimer <= 0) {
      state.orders.push(createOrder(game));
      state.orderTimer = BALANCE.orders.refreshDelay;
      bus.emit('orders:changed');
    }
  }
}
