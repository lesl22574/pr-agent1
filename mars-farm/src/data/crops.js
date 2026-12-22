// Каталог культур. Чтобы добавить новую — добавьте запись сюда,
// SVG в assets/crops/ и модель в Farm.buildCrop().
export const CROPS = {
  potato: {
    id: 'potato', name: 'Картофель', cost: 8, water: 4, growTime: 10,
    reward: 22, oxygen: 3, color: 0xe8d27a, leaf: 0x5fae4a,
    desc: 'Быстрый и дешёвый',
  },
  tomato: {
    id: 'tomato', name: 'Томат', cost: 14, water: 7, growTime: 18,
    reward: 42, oxygen: 6, color: 0xe23b2e, leaf: 0x3f9e46,
    desc: 'Средний доход',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Тыква', cost: 24, water: 12, growTime: 30,
    reward: 85, oxygen: 12, color: 0xf07d1a, leaf: 0x2f8a3e,
    desc: 'Медленно, но выгодно',
  },
  carrot: {
    id: 'carrot', name: 'Морковь', cost: 10, water: 5, growTime: 14,
    reward: 31, oxygen: 4, color: 0xf28b28, leaf: 0x55a84f,
    desc: 'Надёжный урожай',
  },
  radish: {
    id: 'radish', name: 'Редис', cost: 9, water: 4, growTime: 12,
    reward: 27, oxygen: 4, color: 0xe34c71, leaf: 0x52a55a,
    desc: 'Растёт очень быстро',
  },
  pepper: {
    id: 'pepper', name: 'Перец', cost: 19, water: 8, growTime: 22,
    reward: 54, oxygen: 7, color: 0xd93435, leaf: 0x3e984d,
    desc: 'Яркий и питательный',
  },
  corn: {
    id: 'corn', name: 'Кукуруза', cost: 22, water: 10, growTime: 26,
    reward: 68, oxygen: 9, color: 0xf5bd38, leaf: 0x4d9a4d,
    desc: 'Высокий урожай',
  },
};

export const CROP_LIST = Object.values(CROPS);
