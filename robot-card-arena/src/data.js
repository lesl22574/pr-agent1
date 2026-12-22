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
  fan: {
    id: 'fan', name: 'Веер бластеров', type: 'attack', cost: 2,
    damage: 7, hits: 3, fx: 'projectile', icon: 'burst', color: 0xffb03a,
    desc: '7 ед. урона × 3',
  },
  railgun: {
    id: 'railgun', name: 'Рельсотрон', type: 'attack', cost: 3,
    damage: 24, hits: 1, fx: 'cannon', icon: 'cannon', color: 0x38e1ff, shield: 10,
    desc: '24 урона, щит +10',
  },
  comboRocket: {
    id: 'comboRocket', name: 'Удар с подзарядкой', type: 'attack', cost: 2,
    damage: 16, hits: 1, fx: 'melee', icon: 'rocket', color: 0xff3c6e, heal: 8,
    desc: '16 урона, ремонт +8',
  },
  cryo: {
    id: 'cryo', name: 'Крио-заряд', type: 'attack', cost: 1,
    damage: 9, hits: 1, fx: 'projectile', icon: 'bolt', color: 0x7ddcff, nextBonus: 6,
    desc: '9 урона, следующая атака +6',
  },
  scatter: {
    id: 'scatter', name: 'Дробовик', type: 'attack', cost: 2,
    damage: 6, hits: 4, fx: 'projectile', icon: 'burst', color: 0xffd23f,
    desc: '6 ед. урона × 4',
  },
  mortar: {
    id: 'mortar', name: 'Мортира', type: 'attack', cost: 2,
    damage: 18, hits: 1, fx: 'cannon', icon: 'cannon', color: 0xff7a3d,
    desc: '18 ед. урона навесом',
  },
  sniper: {
    id: 'sniper', name: 'Снайперский выстрел', type: 'attack', cost: 2,
    damage: 26, hits: 1, fx: 'projectile', icon: 'bolt', color: 0xbdf3ff,
    desc: '26 ед. урона одним лучом',
  },
  plasma: {
    id: 'plasma', name: 'Плазменный удар', type: 'attack', cost: 2,
    damage: 14, hits: 1, fx: 'melee', icon: 'rocket', color: 0xb44cff, energy: 1,
    desc: '14 урона, +1 энергия',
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
  emergency: {
    id: 'emergency', name: 'Аварийный барьер', type: 'defense', cost: 2,
    shield: 20, heal: 10, fx: 'shield', icon: 'shieldPlus', color: 0x38e1ff,
    desc: 'Щит +20 и ремонт +10',
  },
  doubleDodge: {
    id: 'doubleDodge', name: 'Двойной манёвр', type: 'defense', cost: 2,
    evasion: 2, fx: 'dodge', icon: 'dodge', color: 0x7dffce,
    desc: 'Следующие 2 удара — мимо',
  },
  reactive: {
    id: 'reactive', name: 'Отражающий щит', type: 'defense', cost: 2,
    shield: 16, nextBonus: 8, fx: 'shield', icon: 'shield', color: 0xb44cff,
    desc: 'Щит +16, следующая атака +8',
  },
  fortress: {
    id: 'fortress', name: 'Крепость', type: 'defense', cost: 3,
    shield: 45, fx: 'shield', icon: 'shield', color: 0x2f6fd6,
    desc: '45 ед. щита',
  },
  quickRepair: {
    id: 'quickRepair', name: 'Быстрый ремонт', type: 'defense', cost: 1,
    heal: 12, fx: 'heal', icon: 'repair', color: 0x4dff88,
    desc: 'Восстановить 12 HP',
  },
  phaseShield: {
    id: 'phaseShield', name: 'Фазовый щит', type: 'defense', cost: 2,
    shield: 14, evasion: 1, fx: 'shield', icon: 'shieldPlus', color: 0x7ddcff,
    desc: 'Щит +14 и уклонение',
  },
  shieldProtocol: {
    id: 'shieldProtocol', name: 'Защитный протокол', type: 'defense', cost: 1,
    shield: 12, draw: 1, fx: 'shield', icon: 'shield', color: 0x38e1ff,
    desc: 'Щит +12 и взять 1 карту',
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
  energyCell: {
    id: 'energyCell', name: 'Энергоячейка', type: 'support', cost: 1,
    energy: 2, fx: 'buff', icon: 'battery', color: 0xffe14d,
    desc: 'Получить 2 энергии сейчас',
  },
  tactical: {
    id: 'tactical', name: 'Тактический анализ', type: 'support', cost: 1,
    draw: 2, nextBonus: 5, fx: 'buff', icon: 'charge', color: 0x7ddcff,
    desc: 'Взять 2 карты, следующая атака +5',
  },
  doubleCharge: {
    id: 'doubleCharge', name: 'Двойной усилитель', type: 'support', cost: 2,
    nextBonus: 18, fx: 'buff', icon: 'charge', color: 0xffb03a,
    desc: 'Следующая атака +18',
  },
  fullReload: {
    id: 'fullReload', name: 'Полная перезагрузка', type: 'support', cost: 2,
    draw: 3, energy: 1, fx: 'buff', icon: 'battery', color: 0x38e1ff,
    desc: 'Взять 3 карты и +1 энергия',
  },
  adrenaline: {
    id: 'adrenaline', name: 'Стимулятор', type: 'support', cost: 1,
    energy: 2, heal: 6, fx: 'heal', icon: 'repair', color: 0xffd23f,
    desc: '+2 энергии и ремонт +6',
  },
};

// Рецепт колоды игрока (22 карты). Настраируйте баланс здесь.
export const DECK_RECIPE = [
  ['laser', 3], ['volley', 3], ['rocketPunch', 3], ['cannon', 2],
  ['fan', 2], ['railgun', 2], ['comboRocket', 2], ['cryo', 2],
  ['scatter', 2], ['mortar', 2], ['sniper', 2], ['plasma', 2],
  ['shield', 3], ['aegis', 2], ['dodge', 2], ['repair', 2],
  ['emergency', 2], ['doubleDodge', 2], ['reactive', 2],
  ['fortress', 1], ['quickRepair', 3], ['phaseShield', 2], ['shieldProtocol', 2],
  ['reload', 2], ['overcharge', 2], ['energyCell', 2], ['tactical', 2],
  ['doubleCharge', 2], ['fullReload', 1], ['adrenaline', 2],
].flatMap(([id, n]) => Array(n).fill(id));

// weapons: 'cannon' | 'shield' | 'tesla' | 'blades' | 'launcher' | 'hammer' | 'repair';
// hover:true — робот парит без ног; attachment — деталь силуэта (rails, stacks, halo и др.).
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
  {
    id: 'titan', name: 'Титан',
    title: 'Живая крепость',
    desc: 'Самый большой и крепкий: много здоровья и щиты на 10 ед. сильнее.',
    hp: 165, maxEnergy: 2, scale: 1.22, bulk: 1.45, weapon: 'shield', attachment: 'rails',
    bonus: { kind: 'shield', value: 10, label: 'Щиты +10' },
    colors: { primary: 0x4a4f5e, secondary: 0x232733, accent: 0xffd23f, visor: 0xffb03a, glow: 0xffd23f },
  },
  {
    id: 'aether', name: 'Эфир',
    title: 'Парящий разведчик',
    desc: 'Робот без ног: парит на антиграв-диске с двумя спутниками. Энергия 4, атаки +2.',
    hp: 90, maxEnergy: 4, scale: 0.98, bulk: 0.82, weapon: 'tesla', attachment: 'satellites', hover: true,
    bonus: { kind: 'damage', value: 2, label: 'Атаки +2' },
    colors: { primary: 0x9aa7c7, secondary: 0x2c2f45, accent: 0xff6ef5, visor: 0xffb6ff, glow: 0xff6ef5 },
  },
  {
    id: 'pyro', name: 'Вулкан',
    title: 'Огнемётные залпы',
    desc: 'Ракетные трубки на плечах и атаки на 4 ед. сильнее. Горячий характер.',
    hp: 105, maxEnergy: 3, scale: 1.02, bulk: 1.05, weapon: 'launcher', attachment: 'stacks',
    bonus: { kind: 'damage', value: 4, label: 'Атаки +4' },
    colors: { primary: 0xd94f11, secondary: 0x2b211c, accent: 0xffd23f, visor: 0xffa03c, glow: 0xff7a3d },
  },
  {
    id: 'frost', name: 'Крио',
    title: 'Ледяное ядро',
    desc: 'Светящееся кольцо за головой и щиты на 4 ед. сильнее. Спокойный и точный.',
    hp: 110, maxEnergy: 3, scale: 1.0, bulk: 0.92, weapon: 'tesla', attachment: 'halo',
    bonus: { kind: 'shield', value: 4, label: 'Щиты +4' },
    colors: { primary: 0x4fb3e8, secondary: 0x2a3a5e, accent: 0xeaf7ff, visor: 0xbdf3ff, glow: 0x7ddcff },
  },
  {
    id: 'doc', name: 'Док',
    title: 'Боевой медик',
    desc: 'Ремонтный манипулятор с крестом и щиты на 8 ед. сильнее. Лечит и держит строй.',
    hp: 115, maxEnergy: 3, scale: 1.0, bulk: 1.0, weapon: 'repair', attachment: 'antennaArray',
    bonus: { kind: 'shield', value: 8, label: 'Щиты +8' },
    colors: { primary: 0x2fae8c, secondary: 0xdfe9e4, accent: 0x4dff88, visor: 0x9dffc8, glow: 0x4dff88 },
  },
  {
    id: 'ronin', name: 'Ронин',
    title: 'Меч без хозяина',
    desc: 'Два клинка, рога на шлеме и запас энергии 4. Бьёт часто и красиво.',
    hp: 95, maxEnergy: 4, scale: 1.02, bulk: 0.95, weapon: 'blades', attachment: 'crest',
    bonus: { kind: 'damage', value: 2, label: 'Атаки +2' },
    colors: { primary: 0xb02a3c, secondary: 0x1f2230, accent: 0xffd23f, visor: 0xffe14d, glow: 0xffd23f },
  },
  {
    id: 'destroyer', name: 'Разрушитель',
    title: 'Молот осадной башни',
    desc: 'Огромный молот и атаки на 5 ед. сильнее. Медленно, зато очень убедительно.',
    hp: 135, maxEnergy: 3, scale: 1.12, bulk: 1.32, weapon: 'hammer', attachment: 'stacks',
    bonus: { kind: 'damage', value: 5, label: 'Атаки +5' },
    colors: { primary: 0x3a3f4a, secondary: 0x191d26, accent: 0xff4d5e, visor: 0xff5a3c, glow: 0xff4d5e },
  },
];

// Внутренняя SVG-графика для иконок карт (2D). Ключ — поле icon в карте.
const ICON_PATHS = {
  bolt: '<polygon points="13 2 5 13.5 10.6 13.5 9 22 19 10 13.3 10" fill="currentColor" stroke="rgba(255,255,255,.45)" stroke-width=".7" stroke-linejoin="round"/><polygon points="12.2 5.5 8.6 11 11 11 10.2 16.5 15.8 10.4 13 10.4" fill="#fff" opacity=".38"/><path d="M4 18l3-1M17 4l2.5 2" stroke="#0b1026" stroke-width="1.4" stroke-linecap="round" opacity=".55"/>',
  burst: '<polygon points="12 1 14.3 7.8 21.5 8.8 16.2 13.6 18 20.8 12 16.8 6 20.8 7.8 13.6 2.5 8.8 9.7 7.8" fill="currentColor" stroke="rgba(255,255,255,.4)" stroke-width=".6" stroke-linejoin="round"/><polygon points="12 6.5 13.7 10.3 17.8 10.9 14.8 13.7 15.5 17.8 12 15.6 8.5 17.8 9.2 13.7 6.2 10.9 10.3 10.3" fill="#fff" opacity=".5"/><circle cx="12" cy="12" r="1.7" fill="#0b1026"/>',
  rocket: '<path d="M12 1.8c2.9 2.6 4.4 6.1 4.4 10l2.9 3.4-3.9.5c-.8 1.5-1.9 2.9-3.4 3.9-1.5-1-2.6-2.4-3.4-3.9l-3.9-.5 2.9-3.4c0-3.9 1.5-7.4 4.4-10Z" fill="currentColor" stroke="rgba(255,255,255,.4)" stroke-width=".6" stroke-linejoin="round"/><path d="M12 3.4c1.9 2.1 3 4.7 3.2 7.6-.9-.7-2-1-3.2-1s-2.3.3-3.2 1c.2-2.9 1.3-5.5 3.2-7.6Z" fill="#fff" opacity=".42"/><circle cx="12" cy="9" r="2.1" fill="#0b1026"/><circle cx="12.7" cy="8.3" r=".7" fill="#fff" opacity=".85"/><path d="M9.8 16.2l-.7 2.6c.9.5 1.9.8 2.9.8s2-.3 2.9-.8l-.7-2.6c-.7.3-1.4.5-2.2.5s-1.5-.2-2.2-.5Z" fill="#0b1026" opacity=".4"/><polygon points="10.2 19.8 13.8 19.8 12 22.4" fill="#ffd23f"/>',
  cannon: '<path d="M2.5 14.5h13L21 10.2v6.3l-5.5 2.2h-10L2.5 14.5Z" fill="currentColor" stroke="rgba(255,255,255,.4)" stroke-width=".6" stroke-linejoin="round"/><path d="M5 13.8h9.5l3.4-2.2v3.9l-3.4 1.4H6.2L5 13.8Z" fill="#0b1026" opacity=".3"/><rect x="2" y="17.6" width="10.5" height="3.1" rx="1.2" fill="currentColor"/><rect x="3.2" y="18.3" width="8" height="1" rx=".5" fill="#fff" opacity=".45"/><circle cx="18.4" cy="13.2" r="2.5" fill="#ffd23f" stroke="#0b1026" stroke-width=".7"/><circle cx="18.4" cy="13.2" r=".9" fill="#0b1026"/><path d="M6 8.5 4 6M10 7.5 9 4.8M3.5 12H1.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>',
  shield: '<path d="M12 1.8 20.2 5v7c0 5.1-3.4 8.6-8.2 10.2C7.2 20.6 3.8 17.1 3.8 12V5L12 1.8Z" fill="currentColor" stroke="rgba(255,255,255,.45)" stroke-width=".7" stroke-linejoin="round"/><path d="M12 4.6 18 6.9v5.2c0 3.9-2.5 6.6-6 8-3.5-1.4-6-4.1-6-8V6.9l6-2.3Z" fill="#0b1026" opacity=".22"/><path d="M7.2 7.2 10 5.9v6.4c0 2.9-.9 4.9-2.8 6.3" fill="none" stroke="#fff" stroke-width="1.1" opacity=".5" stroke-linecap="round"/><circle cx="12" cy="5.2" r="1" fill="#ffd23f"/><circle cx="6.2" cy="10.5" r=".8" fill="#0b1026" opacity=".55"/><circle cx="17.8" cy="10.5" r=".8" fill="#0b1026" opacity=".55"/><circle cx="12" cy="18.6" r=".8" fill="#0b1026" opacity=".55"/>',
  shieldPlus: '<path d="M12 1.8 20.2 5v7c0 5.1-3.4 8.6-8.2 10.2C7.2 20.6 3.8 17.1 3.8 12V5L12 1.8Z" fill="currentColor" stroke="rgba(255,255,255,.45)" stroke-width=".7" stroke-linejoin="round"/><path d="M12 4.6 18 6.9v5.2c0 3.9-2.5 6.6-6 8-3.5-1.4-6-4.1-6-8V6.9l6-2.3Z" fill="#0b1026" opacity=".18"/><path d="M12 7.2v7M8.5 10.7h7" stroke="#0b1026" stroke-width="2.6" stroke-linecap="round"/><path d="M12 8.1v5.2M9.4 10.7h5.2" stroke="#fff" stroke-width=".8" stroke-linecap="round" opacity=".55"/>',
  dodge: '<path d="M3 7.5h8.5a2.8 2.8 0 1 0-2.8-2.8M2 12.5h12a2.8 2.8 0 1 1-2.8 2.8M4 17.8h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><polygon points="18.5 4.2 21.5 7.8 17.4 8.4" fill="currentColor"/><polygon points="19.8 13.8 22.3 17.2 18.4 17.9" fill="currentColor" opacity=".75"/><path d="M5 20.5h4" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>',
  repair: '<rect x="3" y="3" width="18" height="18" rx="4.5" fill="currentColor" stroke="rgba(255,255,255,.45)" stroke-width=".7"/><rect x="4.8" y="4.8" width="14.4" height="14.4" rx="3" fill="#0b1026" opacity=".16"/><path d="M12 7v10M7 12h10" stroke="#0b1026" stroke-width="3" stroke-linecap="round"/><path d="M12 8.4v7.2M8.4 12h7.2" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".6"/>',
  battery: '<rect x="2.5" y="7.5" width="16" height="10" rx="2.5" fill="#0b1026" opacity=".28" stroke="currentColor" stroke-width="2"/><rect x="19.5" y="10.5" width="2.8" height="4" rx="1" fill="currentColor"/><rect x="4.8" y="9.8" width="3" height="5.4" rx=".8" fill="currentColor"/><rect x="8.8" y="9.8" width="3" height="5.4" rx=".8" fill="currentColor" opacity=".75"/><rect x="12.8" y="9.8" width="3" height="5.4" rx=".8" fill="currentColor" opacity=".45"/><polygon points="12.4 4.6 10.4 8 12 8 11.3 10.8 14 7.2 12.4 7.2" fill="#ffd23f"/>',
  charge: '<circle cx="12" cy="12" r="9.2" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="1.6"/><polygon points="12 3.4 18.9 7.4 18.9 16.6 12 20.6 5.1 16.6 5.1 7.4" fill="none" stroke="currentColor" stroke-width="1.1" opacity=".55"/><polygon points="13.2 4.8 7.6 13.2 11 13.2 9.8 19.4 16.6 10.8 13.2 10.8" fill="currentColor" stroke="rgba(255,255,255,.4)" stroke-width=".6" stroke-linejoin="round"/>',
  bot: '<rect x="10.8" y="1.8" width="2.4" height="5" rx="1" fill="currentColor"/><circle cx="12" cy="2.4" r="2" fill="currentColor"/><rect x="4.8" y="7.6" width="14.4" height="11.6" rx="3.4" fill="currentColor"/><rect x="7.4" y="11" width="9.2" height="3.4" rx="1.7" fill="#fff" opacity=".92"/><circle cx="10" cy="12.7" r=".8" fill="currentColor"/><circle cx="14" cy="12.7" r=".8" fill="currentColor"/><rect x="8" y="16.4" width="8" height="1.5" rx=".7" fill="#fff" opacity=".55"/><rect x="2.8" y="11" width="2" height="4.5" rx="1" fill="currentColor"/><rect x="19.2" y="11" width="2" height="4.5" rx="1" fill="currentColor"/>',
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
  if (card.energy) return `+${card.energy}`;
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
