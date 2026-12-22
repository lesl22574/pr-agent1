/**
 * Культуры. Ключ — это id; по нему же ищется 3D-модель в models/crops.js.
 *
 * stage     — этап озеленения (номер в config/stages.js), на котором открывается
 * growTime  — секунды роста на политой грядке
 * yield     — сколько собираем: [минимум, максимум]
 * life      — сколько очков озеленения даёт сбор одной грядки
 */
export const CROPS = {
  salad: {
    name: 'Салат',
    note: 'Растёт быстрее всех. С него всё начинается.',
    stage: 0,
    seedPrice: 4,
    sellPrice: 4,
    growTime: 16,
    yield: [2, 3],
    life: 1,
  },
  potato: {
    name: 'Картофель',
    note: 'Классика марсианской кухни.',
    stage: 0,
    seedPrice: 7,
    sellPrice: 6,
    growTime: 28,
    yield: [3, 4],
    life: 1,
  },
  carrot: {
    name: 'Морковь',
    note: 'Любит рыхлый красный грунт.',
    stage: 1,
    seedPrice: 10,
    sellPrice: 8,
    growTime: 36,
    yield: [3, 5],
    life: 2,
  },
  wheat: {
    name: 'Пшеница',
    note: 'Из неё выходит первый марсианский хлеб.',
    stage: 2,
    seedPrice: 12,
    sellPrice: 9,
    growTime: 48,
    yield: [5, 6],
    life: 3,
  },
  tomato: {
    name: 'Томат',
    note: 'Краснее самой планеты.',
    stage: 3,
    seedPrice: 18,
    sellPrice: 14,
    growTime: 60,
    yield: [4, 6],
    life: 4,
  },
  sunflower: {
    name: 'Подсолнух',
    note: 'Поворачивается за маленьким марсианским солнцем.',
    stage: 4,
    seedPrice: 28,
    sellPrice: 38,
    growTime: 75,
    yield: [2, 3],
    life: 5,
  },
  pumpkin: {
    name: 'Тыква',
    note: 'При слабой гравитации вырастает огромной.',
    stage: 5,
    seedPrice: 40,
    sellPrice: 62,
    growTime: 95,
    yield: [2, 3],
    life: 7,
  },
  glowshroom: {
    name: 'Светогриб',
    note: 'Местная редкость. Ночью мягко сияет.',
    stage: 6,
    seedPrice: 64,
    sellPrice: 74,
    growTime: 120,
    yield: [3, 4],
    life: 10,
  },
};

export const CROP_IDS = Object.keys(CROPS);
