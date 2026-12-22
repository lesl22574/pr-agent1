import { RULES } from '../config.js';

/**
 * Состояния роботов: значки на панели и подсказки к ним.
 *
 * good  — полезно ли состояние тому, на ком оно висит;
 * about — подсказка, n — текущее значение.
 *
 * Как состояние работает в бою, описано в core/effects.js и core/battle.js.
 */
export const STATUSES = {
  burn: {
    name: 'Нагрев',
    icon: 'burn',
    good: false,
    about: (n) => `В начале хода робот теряет ${n} прочности, затем нагрев слабеет на 1.`,
  },
  weak: {
    name: 'Помехи',
    icon: 'weak',
    good: false,
    about: () => `Атаки робота слабее на ${Math.round((1 - RULES.weakMultiplier) * 100)}%. Проходит в конце его хода.`,
  },
  reflect: {
    name: 'Отражение',
    icon: 'reflect',
    good: true,
    about: (n) => `Каждое попадание возвращает сопернику ${n}. Действует до следующего хода робота.`,
  },
  evade: {
    name: 'Завеса',
    icon: 'evade',
    good: true,
    about: (n) => (n === 1 ? 'Следующее попадание пройдёт мимо.' : `Мимо пройдут следующие попадания: ${n}.`),
  },
  boost: {
    name: 'Форсаж',
    icon: 'boost',
    good: true,
    about: (n) => `Следующая карта атаки сильнее на ${n} за каждое попадание.`,
  },
};
