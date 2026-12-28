/**
 * Продукция животных. Здание производит товар каждую минуту (эффект output на уровне),
 * товар копится на складе и продаётся или идёт в заказы, как культуры.
 *
 * producer — постройка, которая производит товар (см. config/buildings.js).
 */
export const ANIMAL_PRODUCTS = {
  eggs: { name: 'Яйца', note: 'Свежие яйца из курятника.', sellPrice: 2, yield: [1, 2], life: 1, producer: 'coop' },
  milk: { name: 'Молоко', note: 'Молоко из коровника.', sellPrice: 1, yield: [3, 5], life: 1, producer: 'cowPen' },
  wool: { name: 'Шерсть', note: 'Шерсть с овчарни.', sellPrice: 1, yield: [3, 5], life: 1, producer: 'sheepPen', orderWeight: 1.6 },
};

export const ANIMAL_IDS = Object.keys(ANIMAL_PRODUCTS);

/** Постройка → товар, который она производит. */
export const PRODUCT_OF_BUILDING = Object.fromEntries(ANIMAL_IDS.map((id) => [ANIMAL_PRODUCTS[id].producer, id]));
