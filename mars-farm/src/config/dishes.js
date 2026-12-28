import { ANIMAL_PRODUCTS } from './animals.js';
import { CROPS } from './crops.js';

/**
 * Блюда. Рецепт изучается в лаборатории за кредиты (с этапа stage), готовится на кухне:
 * из склада берётся по одной единице каждого ингредиента, на выходе — одно блюдо.
 * Блюдо продаётся со склада и идёт в заказы. Цена — сумма ингредиентов ×1,3,
 * плюс надбавка кухни (см. config/buildings.js, эффект dishBonus).
 */
export const RECIPES = {
  saladMix: { name: 'Салатная смесь', note: 'Салат с редиской, свежо и быстро.', ingredients: ['salad', 'radish'], cost: 400, color: '#8fd16b', stage: 4 },
  bread: { name: 'Хлеб', note: 'Пшеница с ячменём, как на Земле.', ingredients: ['wheat', 'barley'], cost: 600, color: '#d9a05b', stage: 5 },
  juice: { name: 'Сок', note: 'Томат с клубникой.', ingredients: ['tomato', 'strawberry'], cost: 700, color: '#ff6f8a', stage: 5 },
  soup: { name: 'Овощной суп', note: 'Картофель, морковь и свёкла: горячо и сытно.', ingredients: ['potato', 'carrot', 'beet'], cost: 900, color: '#e6825a', stage: 5 },
  omelet: { name: 'Омлет', note: 'Яйца с томатом: быстро и сытно.', ingredients: ['eggs', 'tomato'], cost: 450, color: '#ffd27a', stage: 5 },
  frittata: { name: 'Яичница с картофелем', note: 'Яйца и картофель на сковороде: сытно и просто.', ingredients: ['eggs', 'potato'], cost: 400, color: '#ffe08a', stage: 4 },
  milkshake: { name: 'Молочный коктейль', note: 'Молоко с клубникой, как на Земле.', ingredients: ['milk', 'strawberry'], cost: 650, color: '#ffb3c6', stage: 5 },
};

/** Цена блюда до надбавки кухни: сумма ингредиентов ×1,3. */
export const DISH_PRICE_FACTOR = 1.3;

export const DISH_IDS = Object.keys(RECIPES);

/** Блюда описаны как товары: у них есть sellPrice, yield и life, как у культур. */
export const DISHES = Object.fromEntries(
  DISH_IDS.map((id) => {
    const recipe = RECIPES[id];
    const sum = recipe.ingredients.reduce((total, itemId) => total + (CROPS[itemId] ?? ANIMAL_PRODUCTS[itemId]).sellPrice, 0);
    return [
      id,
      {
        name: recipe.name,
        note: recipe.note,
        color: recipe.color,
        ingredients: recipe.ingredients,
        sellPrice: Math.round(sum * DISH_PRICE_FACTOR),
        yield: [1, 1],
        life: 3,
      },
    ];
  }),
);

/** Все товары склада: культуры и блюда. Id блюд не должны совпадать с культурами. */
for (const id of DISH_IDS) {
  if (CROPS[id]) throw new Error(`Блюдо «${id}» совпадает с культурой: переименуйте рецепт`);
}
export const PRODUCTS = { ...CROPS, ...DISHES, ...ANIMAL_PRODUCTS };
