/**
 * Роботы: характеристики, колода и внешний вид.
 *
 * Чтобы добавить робота, скопируйте любую запись и измените:
 *   - palette  — цвета корпуса и свечения;
 *   - model    — из каких деталей собрать 3D-модель (см. scene/robot/buildRobot.js);
 *   - deck     — сколько копий каждой карты из cards.js в колоде.
 */
export const ROBOTS = Object.freeze({
  volt: {
    id: 'volt',
    name: 'Вольт',
    role: 'Универсал',
    summary: 'Лазеры, щиты и ремонт — ответ на любую ситуацию.',
    hp: 52,
    palette: { primary: '#2d7ff9', secondary: '#bfcdea', dark: '#1c2440', glow: '#3ff2ff' },
    model: { head: 'visor', shoulders: 'round', leftHand: 'fist', rightHand: 'cannon' },
    deck: { laser: 4, blaster: 2, rockets: 2, plasma: 1, emp: 1, shield: 4, reflector: 2, repair: 2 },
  },
  titan: {
    id: 'titan',
    name: 'Титан',
    role: 'Тяжеловес',
    summary: 'Крепкий корпус, гидромолот и толстые бронеплиты.',
    hp: 58,
    palette: { primary: '#ff8a1f', secondary: '#ffd46b', dark: '#33231c', glow: '#ff5a2a' },
    model: { head: 'horned', shoulders: 'block', leftHand: 'cannon', rightHand: 'hammer' },
    deck: { laser: 3, hammer: 3, rockets: 2, plasma: 2, armor: 3, shield: 3, repair: 2 },
  },
  spectr: {
    id: 'spectr',
    name: 'Спектр',
    role: 'Ловкач',
    summary: 'Бьёт сквозь щиты, сбивает энергию и уходит из-под атак.',
    hp: 52,
    palette: { primary: '#8d4bff', secondary: '#ff6fd8', dark: '#241a38', glow: '#ff4fe0' },
    model: { head: 'dome', shoulders: 'blade', leftHand: 'blade', rightHand: 'cannon' },
    deck: { blaster: 4, laser: 2, drill: 3, emp: 2, dodge: 3, shield: 2, reflector: 2 },
  },
});

export const ROBOT_IDS = Object.freeze(Object.keys(ROBOTS));
