// ============================================================
// DATA: карты, роботы и колоды.
// Чтобы добавить карту — просто внесите запись в CARDS.
// Чтобы добавить робота — запись в ROBOT_DEFS (+ цвет/оружие
// при желании подправить в robotFactory.js).
// ============================================================

export const CARD_TYPES = {
  ATTACK: 'attack',
  DEFENSE: 'defense',
  SUPPORT: 'support',
};

export const CARD_TYPE_META = {
  attack:  { label: 'Атака',    className: 'type-attack' },
  defense: { label: 'Защита',   className: 'type-defense' },
  support: { label: 'Поддержка', className: 'type-support' },
};

// fx определяет 3D-эффект в сцене:
// projectile — выстрел, cannon — тяжёлый выстрел, melee — рывок в упор.
export const CARDS = {
  // ---------- АТАКА ----------
  laser: {
    id: 'laser', name: 'Лазерный выстрел', type: 'attack', cost: 1,
    damage: 12, hits: 1, fx: 'projectile', icon: 'bolt', color: 0xff5a3c,
    desc: '12 ед. урона',
  },
  volley: {
    id: 'volley', name: 'Двойной бластер', type: 'attack', cost: 2,
    damage: 8, hits: 2, fx: 'projectile', icon: 'burst', color: 0xff9a3c,
    desc: '8 ед. урона × 2',
  },
  rocketPunch: {
    id: 'rocketPunch', name: 'Ракетный удар', type: 'attack', cost: 2,
    damage: 20, hits: 1, fx: 'melee', icon: 'rocket', color: 0xff3c6e,
    desc: '20 ед. урона в упор',
  },
  cannon: {
    id: 'cannon', name: 'Тяжёлая пушка', type: 'attack', cost: 3,
    damage: 30, hits: 1, fx: 'cannon', icon: 'cannon', color: 0xb44cff,
    desc: '30 ед. урона',
  },
  // ---------- ЗАЩИТА ----------
  shield: {
    id: 'shield', name: 'Энергощит', type: 'defense', cost: 1,
    shield: 18, fx: 'shield', icon: 'shield', color: 0x38b6ff,
    desc: '18 ед. щита',
  },
  aegis: {
    id: 'aegis', name: 'Барьер «Эгида»', type: 'defense', cost: 2,
    shield: 34, fx: 'shield', icon: 'shieldPlus', color: 0x38e1ff,
    desc: '34 ед. щита',
  },
  dodge: {
    id: 'dodge', name: 'Манёвр уклонения', type: 'defense', cost: 1,
    evasion: 1, fx: 'dodge', icon: 'dodge', color: 0x7dffce,
    desc: 'Следующий удар — мимо',
  },
  repair: {
    id: 'repair', name: 'Ремонтный комплект', type: 'defense', cost: 2,
    heal: 22, fx: 'heal', icon: 'repair', color: 0x4dff88,
    desc: 'Восстановить 22 HP',
  },
  // ---------- ПОДДЕРЖКА ----------
  reload: {
    id: 'reload', name: 'Перезагрузка', type: 'support', cost: 1,
    draw: 2, fx: 'buff', icon: 'battery', color: 0xffe14d,
    desc: 'Взять 2 карты',
  },
  overcharge: {
    id: 'overcharge', name: 'Усилитель урона', type: 'support', cost: 1,
    nextBonus: 10, fx: 'buff', icon: 'charge', color: 0xffd23f,
    desc: 'Следующая атака +10',
  },
};

// Рецепт колоды игрока (22 карты). Настраируйте баланс здесь.
export const DECK_RECIPE = [
  ['laser', 6], ['volley', 3], ['rocketPunch', 3], ['cannon', 2],
  ['shield', 4], ['aegis', 2], ['dodge', 2], ['repair', 2],
  ['reload', 2], ['overcharge', 2],
].flatMap(([id, n]) => Array(n).fill(id));

// weapons: 'cannon' | 'shield' | 'tesla' — внешний вид рук робота.
export const ROBOT_DEFS = [
  {
    id: 'striker', name: 'Штурмовик',
    title: 'Агрессивный боец',
    desc: 'Каждая атака наносит +3 ед. урона. Хорош для быстрой победы.',
    hp: 100, maxEnergy: 3, scale: 1.0, bulk: 0.92, weapon: 'cannon',
    bonus: { kind: 'damage', value: 3, label: 'Атаки +3' },
    colors: { primary: 0xd94f3d, secondary: 0x2b3446, accent: 0xffb03a, visor: 0xffd23f, glow: 0xff7a3d },
  },
  {
    id: 'guardian', name: 'Страж',
    title: 'Тяжёлая броня',
    desc: 'Больше здоровья, а карты щита дают +6 ед. барьера.',
    hp: 125, maxEnergy: 3, scale: 1.08, bulk: 1.22, weapon: 'shield',
    bonus: { kind: 'shield', value: 6, label: 'Щиты +6' },
    colors: { primary: 0x2f6fd6, secondary: 0x232c44, accent: 0x38e1ff, visor: 0x7ddcff, glow: 0x38b6ff },
  },
  {
    id: 'volt', name: 'Вольт',
    title: 'Энергоядро',
    desc: 'Запас энергии 4 вместо 3: можно сыграть больше карт за ход.',
    hp: 100, maxEnergy: 4, scale: 0.96, bulk: 0.85, weapon: 'tesla',
    bonus: { kind: 'energy', value: 1, label: 'Энергия +1' },
    colors: { primary: 0x2fae6e, secondary: 0x26313a, accent: 0xffe14d, visor: 0xb6ff5e, glow: 0xffe14d },
  },
];

// Внутренняя SVG-графика для иконок карт (2D). Ключ — поле icon в карте.
const ICON_PATHS = {
  bolt: '<polygon points="13 2 4 14 11 14 9 22 20 10 13 10" fill="currentColor"/>',
  burst: '<polygon points="12 1 14.5 8 22 9 16 14 18 21 12 17 6 21 8 14 2 9 9.5 8" fill="currentColor"/>',
  rocket: '<path d="M12 2c3 2.5 4.5 6 4.5 10l3 3.5-4 .5c-.8 1.6-2 3-3.5 4-1.5-1-2.7-2.4-3.5-4l-4-.5 3-3.5C7.5 8 9 4.5 12 2Z" fill="currentColor"/><circle cx="12" cy="9" r="2" fill="#0b1026"/>',
  cannon: '<path d="M3 15h13l5-4v6l-5 2H6l-3-4Z" fill="currentColor"/><rect x="2" y="17" width="10" height="3" rx="1" fill="currentColor"/><circle cx="18" cy="12" r="2.4" fill="currentColor"/>',
  shield: '<path d="M12 2 20 5v7c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V5Z" fill="currentColor"/>',
  shieldPlus: '<path d="M12 2 20 5v7c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V5Z" fill="currentColor"/><path d="M12 7v6M9 10h6" stroke="#0b1026" stroke-width="2.2" stroke-linecap="round"/>',
  dodge: '<path d="M3 8h9a3 3 0 1 0-3-3M2 13h13a3 3 0 1 1-3 3M4 18h6" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
  repair: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" fill="currentColor"/>',
  battery: '<rect x="3" y="8" width="15" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="19" y="11" width="3" height="3" fill="currentColor"/><polygon points="11 9.5 8.5 13.5 10.8 13.5 10 16.5 13.5 12.3 11.2 12.3" fill="currentColor"/>',
  charge: '<polygon points="13 2 5 13 11 13 9 22 19 10 13 10" fill="currentColor"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="0"/>',
  bot: '<rect x="5" y="8" width="14" height="11" rx="3" fill="currentColor"/><rect x="11" y="2" width="2" height="5" fill="currentColor"/><circle cx="12" cy="2.5" r="2" fill="currentColor"/><rect x="8" y="12" width="8" height="3" rx="1.5" fill="#0b1026"/>',
};

export function iconSvg(name, cls = 'card-icon-svg') {
  const inner = ICON_PATHS[name] || ICON_PATHS.bolt;
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
}

// Главная цифра на карте: урон / щит / лечение и т.д.
export function cardStat(card) {
  if (card.type === 'attack') return card.hits > 1 ? `${card.damage}×${card.hits}` : `${card.damage}`;
  if (card.shield) return `+${card.shield}`;
  if (card.heal) return `+${card.heal}`;
  if (card.evasion) return 'МИМО';
  if (card.draw) return `+${card.draw}`;
  if (card.nextBonus) return `+${card.nextBonus}`;
  return '';
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
