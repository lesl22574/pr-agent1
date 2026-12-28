import { CROP_IDS } from '../config/crops.js';
import { ANIMAL_IDS } from '../config/animals.js';
import { DISH_IDS, PRODUCTS } from '../config/dishes.js';
import { CLIENTS, FIRST_ORDERS, ORDER_RULES } from '../config/orders.js';

/** Собирает новый заказ из культур, которые уже открыты. */
export function createOrder(sim) {
  const { state, rng } = sim;
  const number = state.ordersCreated++;

  if (number < FIRST_ORDERS.length) {
    const { client, ...rest } = FIRST_ORDERS[number];
    return { id: number, ...CLIENTS[client], ...rest, items: { ...rest.items } };
  }

  // Свежеоткрытые культуры попадают в заказы чаще; orderWeight (config/animals.js) — дополнительный вес товара
  const pool = [...CROP_IDS, ...DISH_IDS, ...ANIMAL_IDS]
    .filter((id) => sim.isProductOpen(id))
    .flatMap((id, i) => Array(Math.round((i + 1) * (PRODUCTS[id].orderWeight ?? 1))).fill(id));
  const kinds = rng.int(1, ORDER_RULES.maxKinds);
  const items = {};
  let price = 0;
  let life = 0;

  for (let i = 0; i < kinds; i++) {
    const id = rng.pick(pool);
    if (items[id]) continue;
    const crop = PRODUCTS[id];
    const beds = rng.range(...ORDER_RULES.bedsPerKind);
    const count = Math.max(2, Math.round(((crop.yield[0] + crop.yield[1]) / 2) * beds));
    items[id] = count;
    price += count * crop.sellPrice;
    life += crop.life * beds;
  }

  return {
    id: number,
    ...rng.pick(CLIENTS),
    items,
    reward: Math.round(price * rng.range(...ORDER_RULES.priceFactor)),
    life: Math.max(2, Math.round(life)),
  };
}
