// Каталог культур. Чтобы добавить новую — добавьте запись сюда
// и, при желании, ветку в Farm.buildCropMesh().

export const CROPS = {
  potato: {
    id: 'potato',
    name: 'Картофель',
    emoji: '🥔',
    cost: 8,        // кредиты за посадку
    water: 4,       // вода за посадку
    growTime: 10,   // секунд до урожая
    reward: 22,     // кредиты за урожай
    oxygen: 3,      // кислород за урожай
    color: 0xe8d27a,
    leaf: 0x5fae4a,
    desc: 'Быстрый и дешёвый',
  },
  tomato: {
    id: 'tomato',
    name: 'Томат',
    emoji: '🍅',
    cost: 14,
    water: 7,
    growTime: 18,
    reward: 42,
    oxygen: 6,
    color: 0xe23b2e,
    leaf: 0x3f9e46,
    desc: 'Средний доход',
  },
  pumpkin: {
    id: 'pumpkin',
    name: 'Тыква',
    emoji: '🎃',
    cost: 24,
    water: 12,
    growTime: 30,
    reward: 85,
    oxygen: 12,
    color: 0xf07d1a,
    leaf: 0x2f8a3e,
    desc: 'Медленно, но выгодно',
  },
};

export const CROP_LIST = Object.values(CROPS);
