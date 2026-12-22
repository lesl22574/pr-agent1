/**
 * Каталог карт. Новая карта — это просто новый объект в этом списке.
 *
 *  type    — 'attack' | 'defense'
 *  cost    — сколько энергии стоит
 *  effects — список механик из effects.js (выполняются по порядку)
 *  vfx     — какой 3D-эффект проиграть (см. scene/vfx/cardEffects.js)
 *  art     — какую картинку нарисовать на карте (см. ui/cardArt.js)
 */
const list = [
  // ─── Атака ────────────────────────────────────────────────
  {
    id: 'laser', name: 'Лазерный луч', type: 'attack', cost: 1,
    effects: [{ kind: 'damage', amount: 7 }],
    vfx: 'laser',
  },
  {
    id: 'gatling', name: 'Турельная очередь', type: 'attack', cost: 1,
    effects: [{ kind: 'damage', amount: 3, hits: 3 }],
    vfx: 'gatling',
  },
  {
    id: 'rockets', name: 'Ракетный залп', type: 'attack', cost: 2,
    effects: [{ kind: 'damage', amount: 5, hits: 3 }],
    vfx: 'rockets',
  },
  {
    id: 'plasma', name: 'Плазменная пушка', type: 'attack', cost: 3,
    effects: [{ kind: 'damage', amount: 24 }],
    vfx: 'plasma',
  },
  {
    id: 'emp', name: 'ЭМИ-импульс', type: 'attack', cost: 1,
    effects: [{ kind: 'damage', amount: 3 }, { kind: 'drainEnergy', amount: 1 }],
    vfx: 'emp',
  },
  {
    id: 'rail', name: 'Бронебой', type: 'attack', cost: 2,
    effects: [{ kind: 'damage', amount: 11, pierce: true }],
    vfx: 'rail',
  },
  {
    id: 'ram', name: 'Таран', type: 'attack', cost: 1,
    effects: [{ kind: 'damageFromShield', bonus: 3 }],
    vfx: 'ram',
  },
  {
    id: 'overload', name: 'Перегрузка', type: 'attack', cost: 1,
    effects: [{ kind: 'damage', amount: 12 }, { kind: 'selfDamage', amount: 4 }],
    vfx: 'overload',
  },

  // ─── Защита ───────────────────────────────────────────────
  {
    id: 'shield', name: 'Силовой щит', type: 'defense', cost: 1,
    effects: [{ kind: 'shield', amount: 7 }],
    vfx: 'shield',
  },
  {
    id: 'armor', name: 'Бронеплиты', type: 'defense', cost: 2,
    effects: [{ kind: 'shield', amount: 15 }],
    vfx: 'armor',
  },
  {
    id: 'repair', name: 'Нано-ремонт', type: 'defense', cost: 1,
    effects: [{ kind: 'heal', amount: 7 }],
    vfx: 'repair',
  },
  {
    id: 'mirror', name: 'Зеркальный экран', type: 'defense', cost: 1,
    effects: [{ kind: 'shield', amount: 4 }, { kind: 'reflect', amount: 4 }],
    vfx: 'mirror',
  },
  {
    id: 'phase', name: 'Фазовый сдвиг', type: 'defense', cost: 1,
    effects: [{ kind: 'evade', amount: 1 }],
    vfx: 'phase',
  },
  {
    id: 'recharge', name: 'Перезарядка', type: 'defense', cost: 0,
    effects: [{ kind: 'shield', amount: 3 }, { kind: 'draw', amount: 1 }],
    vfx: 'recharge',
  },
];

export const CARDS = Object.freeze(
  Object.fromEntries(list.map((card) => [card.id, Object.freeze({ art: card.id, ...card })])),
);
