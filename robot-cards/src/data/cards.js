/**
 * Все карты игры.
 *
 * type    — 'attack' (атака) или 'defense' (защита), задаёт цвет карты;
 * cost    — цена в энергии;
 * effects — что делает карта, по порядку (виды эффектов — в core/effects.js);
 * fx      — трёхмерный эффект (fx/index.js);
 * art     — рисунок на карте (ui/cardArt.js).
 *
 * Описание на карте собирается из effects само, писать его отдельно не нужно.
 */
export const CARDS = {
  // ─── Атака ────────────────────────────────────────────────────────────────
  laser: {
    name: 'Лазер',
    type: 'attack',
    cost: 1,
    effects: [{ type: 'damage', amount: 6 }],
    fx: 'laser',
    art: 'laser',
  },
  saw: {
    name: 'Дисковая пила',
    type: 'attack',
    cost: 0,
    effects: [{ type: 'damage', amount: 3 }],
    fx: 'saw',
    art: 'saw',
  },
  punch: {
    name: 'Реактивный кулак',
    type: 'attack',
    cost: 1,
    effects: [
      { type: 'damage', amount: 5 },
      { type: 'weak', amount: 1 },
    ],
    fx: 'punch',
    art: 'punch',
  },
  lightning: {
    name: 'Электродуга',
    type: 'attack',
    cost: 1,
    effects: [{ type: 'damage', amount: 5, pierce: true }],
    fx: 'lightning',
    art: 'lightning',
  },
  rockets: {
    name: 'Ракетный залп',
    type: 'attack',
    cost: 2,
    effects: [{ type: 'damage', amount: 4, hits: 3 }],
    fx: 'rockets',
    art: 'rockets',
  },
  plasma: {
    name: 'Плазменный шар',
    type: 'attack',
    cost: 2,
    effects: [
      { type: 'damage', amount: 8 },
      { type: 'burn', amount: 3 },
    ],
    fx: 'plasma',
    art: 'plasma',
  },
  railgun: {
    name: 'Рельсотрон',
    type: 'attack',
    cost: 3,
    effects: [{ type: 'damage', amount: 22 }],
    fx: 'railgun',
    art: 'railgun',
  },

  // ─── Защита ───────────────────────────────────────────────────────────────
  shield: {
    name: 'Силовой щит',
    type: 'defense',
    cost: 1,
    effects: [{ type: 'shield', amount: 6 }],
    fx: 'shield',
    art: 'shield',
  },
  cooling: {
    name: 'Охлаждение',
    type: 'defense',
    cost: 0,
    effects: [
      { type: 'shield', amount: 2 },
      { type: 'draw', amount: 1 },
    ],
    fx: 'cooling',
    art: 'cooling',
  },
  mirror: {
    name: 'Зеркальный щит',
    type: 'defense',
    cost: 1,
    effects: [
      { type: 'shield', amount: 4 },
      { type: 'reflect', amount: 3 },
    ],
    fx: 'mirror',
    art: 'mirror',
  },
  smoke: {
    name: 'Дымовая завеса',
    type: 'defense',
    cost: 1,
    effects: [{ type: 'evade', amount: 1 }],
    fx: 'smoke',
    art: 'smoke',
  },
  repair: {
    name: 'Наноремонт',
    type: 'defense',
    cost: 1,
    effects: [{ type: 'heal', amount: 5 }],
    fx: 'repair',
    art: 'repair',
  },
  overdrive: {
    name: 'Форсаж',
    type: 'defense',
    cost: 1,
    effects: [
      { type: 'shield', amount: 3 },
      { type: 'boost', amount: 3 },
    ],
    fx: 'overdrive',
    art: 'overdrive',
  },
  armor: {
    name: 'Броневые плиты',
    type: 'defense',
    cost: 2,
    effects: [{ type: 'shield', amount: 14 }],
    fx: 'armor',
    art: 'armor',
  },
};
