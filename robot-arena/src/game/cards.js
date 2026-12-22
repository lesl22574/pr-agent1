/**
 * Библиотека карт.
 *
 * Как добавить новую карту:
 *   1. Опишите её здесь (id — ключ объекта).
 *   2. Добавьте id в колоду робота в robots.js.
 *   3. По желанию: иллюстрация в ui/art.js и 3D-эффект в scene/fx/cardFx.js
 *      (поле `fx` можно переиспользовать — например, 'laser' или 'shield').
 *
 * Эффекты собираются из «кирпичиков», которые понимает engine.js:
 *   { kind: 'damage', amount, hits?, pierce?, shieldBreak? }
 *   { kind: 'shield', amount }
 *   { kind: 'heal', amount }
 *   { kind: 'reflect', amount }
 *   { kind: 'dodge' }
 *   { kind: 'drain', amount }
 */
export const CARDS = Object.freeze({
  // ─── Атака ────────────────────────────────────────────────
  laser: {
    name: 'Лазерный луч',
    type: 'attack',
    cost: 1,
    fx: 'laser',
    effects: [{ kind: 'damage', amount: 7 }],
  },
  blaster: {
    name: 'Двойной бластер',
    type: 'attack',
    cost: 1,
    fx: 'blaster',
    effects: [{ kind: 'damage', amount: 4, hits: 2 }],
  },
  rockets: {
    name: 'Ракетный залп',
    type: 'attack',
    cost: 2,
    fx: 'rockets',
    effects: [{ kind: 'damage', amount: 5, hits: 3 }],
  },
  hammer: {
    name: 'Гидромолот',
    type: 'attack',
    cost: 2,
    fx: 'hammer',
    effects: [{ kind: 'damage', amount: 12, shieldBreak: 2 }],
  },
  drill: {
    name: 'Бронебур',
    type: 'attack',
    cost: 2,
    fx: 'drill',
    effects: [{ kind: 'damage', amount: 10, pierce: true }],
  },
  emp: {
    name: 'ЭМИ-импульс',
    type: 'attack',
    cost: 2,
    fx: 'emp',
    effects: [
      { kind: 'damage', amount: 8 },
      { kind: 'drain', amount: 1 },
    ],
  },
  plasma: {
    name: 'Плазменная пушка',
    type: 'attack',
    cost: 3,
    fx: 'plasma',
    effects: [{ kind: 'damage', amount: 21 }],
  },

  // ─── Защита ───────────────────────────────────────────────
  shield: {
    name: 'Энергощит',
    type: 'defense',
    cost: 1,
    fx: 'shield',
    effects: [{ kind: 'shield', amount: 7 }],
  },
  armor: {
    name: 'Бронеплиты',
    type: 'defense',
    cost: 2,
    fx: 'armor',
    effects: [{ kind: 'shield', amount: 15 }],
  },
  reflector: {
    name: 'Зеркальный щит',
    type: 'defense',
    cost: 1,
    fx: 'reflector',
    effects: [
      { kind: 'shield', amount: 4 },
      { kind: 'reflect', amount: 6 },
    ],
  },
  dodge: {
    name: 'Реактивный рывок',
    type: 'defense',
    cost: 2,
    fx: 'dodge',
    effects: [{ kind: 'dodge' }, { kind: 'shield', amount: 3 }],
  },
  repair: {
    name: 'Нано-ремонт',
    type: 'defense',
    cost: 1,
    fx: 'repair',
    effects: [{ kind: 'heal', amount: 6 }],
  },
});

/** Короткое описание карты, собранное из её эффектов. */
export function describeCard(card) {
  return card.effects
    .map((effect) => {
      switch (effect.kind) {
        case 'damage': {
          const value = effect.hits > 1 ? `${effect.amount} × ${effect.hits}` : `${effect.amount}`;
          if (effect.pierce) return `Урон ${value} сквозь щит`;
          if (effect.shieldBreak > 1) return `Урон ${value}, щиты тают ×${effect.shieldBreak}`;
          return `Урон ${value}`;
        }
        case 'shield':
          return `Щит +${effect.amount}`;
        case 'heal':
          return `Прочность +${effect.amount}`;
        case 'reflect':
          return `Отразит ${effect.amount}`;
        case 'dodge':
          return 'Следующая атака мимо';
        case 'drain':
          return `−${effect.amount} энергии сопернику`;
        default:
          return '';
      }
    })
    .filter(Boolean)
    .join('. ');
}

/** Главное число на карте: вид и значение (для значка на карте и намерения соперника). */
export function cardHeadline(card) {
  const damage = card.effects.find((e) => e.kind === 'damage');
  if (damage) {
    const hits = damage.hits ?? 1;
    return { kind: 'attack', value: damage.amount * hits, text: hits > 1 ? `${damage.amount}×${hits}` : `${damage.amount}` };
  }
  if (card.effects.some((e) => e.kind === 'dodge')) return { kind: 'dodge', value: 0, text: '' };
  const heal = card.effects.find((e) => e.kind === 'heal');
  if (heal) return { kind: 'heal', value: heal.amount, text: `${heal.amount}` };
  const shield = card.effects.find((e) => e.kind === 'shield');
  if (shield) return { kind: 'shield', value: shield.amount, text: `${shield.amount}` };
  return { kind: card.type, value: 0, text: '' };
}
