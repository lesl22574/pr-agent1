/**
 * Роботы: характеристики, колода и внешний вид.
 *
 *  deck    — { id карты: количество }
 *  design  — 3D-модель (см. scene/robots/)
 *  palette — цвета модели
 */
export const ROBOTS = Object.freeze({
  titan: {
    id: 'titan',
    name: 'Титан',
    role: 'Тяжёлый штурмовик',
    about: 'Крепкая броня и мощные залпы. Чем толще щит, тем сильнее таран.',
    hp: 74,
    deck: { laser: 3, rockets: 2, plasma: 1, ram: 2, shield: 3, armor: 2, repair: 1 },
    design: 'titan',
    palette: { primary: '#f2a033', secondary: '#c8463d', dark: '#2e3148', glow: '#ffd35c' },
  },
  vector: {
    id: 'vector',
    name: 'Вектор',
    role: 'Скоростной дуэлянт',
    about: 'Серии быстрых выстрелов, бронебой и фазовые манёвры.',
    hp: 62,
    deck: { laser: 2, gatling: 3, rail: 2, overload: 1, shield: 2, phase: 2, recharge: 2 },
    design: 'vector',
    palette: { primary: '#1592d1', secondary: '#c9d6f2', dark: '#1b2a4a', glow: '#4dffd8' },
  },
  volt: {
    id: 'volt',
    name: 'Вольт',
    role: 'Энергетический инженер',
    about: 'Гасит энергию соперника, отражает удары и чинится на ходу.',
    hp: 64,
    deck: { laser: 3, emp: 2, rockets: 1, plasma: 1, shield: 3, mirror: 2, repair: 1, recharge: 1 },
    design: 'volt',
    palette: { primary: '#8357f0', secondary: '#f2cf45', dark: '#251c47', glow: '#c493ff' },
  },
});
