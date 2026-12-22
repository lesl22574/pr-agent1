import { RULES } from '../config.js';
import { drawCards } from './deck.js';
import { plural } from './text.js';

/** Число на карте. Если значение отличается от базового, интерфейс его подсветит. */
const num = (value, base = value) => ({ value, base });

/** Сила одного попадания с учётом форсажа и помех. */
export function attackPower(amount, { boost, weak }) {
  const factor = weak > 0 ? RULES.weakMultiplier : 1;
  return Math.max(0, Math.floor((amount + boost) * factor));
}

/** Щит принимает попадание первым, остаток приходится на прочность. */
function absorb(fighter, power, pierce = false) {
  const blocked = pierce ? 0 : Math.min(fighter.shield, power);
  const dealt = Math.min(fighter.hp, power - blocked);
  fighter.shield -= blocked;
  fighter.hp -= dealt;
  return { power, blocked, dealt };
}

function strike({ source, target, boost, emit }, amount, pierce) {
  if (target.status.evade > 0) {
    target.status.evade -= 1;
    emit({ type: 'miss', side: target.side });
    return;
  }

  const power = attackPower(amount, { boost, weak: source.status.weak });
  emit({ type: 'hit', side: target.side, pierce, ...absorb(target, power, pierce) });

  if (target.status.reflect > 0 && target.hp > 0) {
    emit({ type: 'reflect', side: source.side, ...absorb(source, target.status.reflect) });
  }
}

/** Общая заготовка для эффектов, которые добавляют роботу состояние. */
function addStatus(fighter, status, amount, emit) {
  fighter.status[status] += amount;
  emit({ type: 'status', side: fighter.side, status, amount });
}

/**
 * Механики карт. Каждая запись — один вид эффекта:
 *   icon     — значок для крупного числа на карте;
 *   stat     — само крупное число (показывается у первого эффекта карты);
 *   describe — строка описания, числа обёрнуты в num();
 *   worth    — польза эффекта, по ней соперник выбирает карты;
 *   apply    — что происходит в бою.
 *
 * Чтобы добавить механику, достаточно новой записи: её сразу можно указывать
 * в data/cards.js.
 *
 * power(amount) — сила попадания прямо сейчас: с форсажем и помехами.
 */
export const EFFECTS = {
  damage: {
    icon: 'attack',
    stat: ({ amount, hits = 1 }, power) => (hits > 1 ? `${power(amount)}×${hits}` : `${power(amount)}`),
    describe: ({ amount, hits = 1, pierce }, power) => [
      'Атака ',
      num(power(amount), amount),
      ...(hits > 1 ? [' × ', num(hits)] : []),
      ...(pierce ? [' сквозь щит'] : []),
    ],
    worth: ({ amount, hits = 1, pierce }) => amount * hits * (pierce ? 1.15 : 1),
    apply(context, { amount, hits = 1, pierce = false }) {
      const { source, target } = context;
      for (let i = 0; i < hits && target.hp > 0 && source.hp > 0; i++) {
        strike(context, amount, pierce);
      }
    },
  },

  shield: {
    icon: 'shield',
    stat: ({ amount }) => `${amount}`,
    describe: ({ amount }) => ['Щит ', num(amount)],
    worth: ({ amount }, self) => amount * (1.15 - 0.45 * (self.hp / self.maxHp)),
    apply({ source, emit }, { amount }) {
      source.shield += amount;
      emit({ type: 'shield', side: source.side, amount });
    },
  },

  heal: {
    icon: 'heal',
    stat: ({ amount }) => `${amount}`,
    describe: ({ amount }) => ['Прочность +', num(amount)],
    worth: ({ amount }, self) => Math.min(amount, self.maxHp - self.hp) * 1.1,
    apply({ source, emit }, { amount }) {
      const healed = Math.min(amount, source.maxHp - source.hp);
      source.hp += healed;
      emit({ type: 'heal', side: source.side, amount: healed });
    },
  },

  burn: {
    icon: 'burn',
    stat: ({ amount }) => `${amount}`,
    describe: ({ amount }) => {
      const steps = Array.from({ length: Math.min(amount, 4) }, (_, i) => `−${amount - i}`);
      return ['Нагрев ', num(amount), `: по ходам ${steps.join(', ')}${amount > 4 ? '…' : ''}`];
    },
    worth: ({ amount }) => (amount * (amount + 1)) / 2,
    apply: ({ target, emit }, { amount }) => addStatus(target, 'burn', amount, emit),
  },

  weak: {
    icon: 'weak',
    stat: ({ amount }) => `${amount}`,
    describe: ({ amount }) => [
      `Помехи: −${Math.round((1 - RULES.weakMultiplier) * 100)}% к атакам соперника`,
      ...(amount > 1 ? [' на ', num(amount), ` ${plural(amount, ['ход', 'хода', 'ходов'])}`] : []),
    ],
    worth: ({ amount }) => 2 + amount * 1.5,
    apply: ({ target, emit }, { amount }) => addStatus(target, 'weak', amount, emit),
  },

  reflect: {
    icon: 'reflect',
    stat: ({ amount }) => `${amount}`,
    describe: ({ amount }) => ['Возвращает ', num(amount), ' за каждое попадание'],
    worth: ({ amount }) => amount * 1.6,
    apply: ({ source, emit }, { amount }) => addStatus(source, 'reflect', amount, emit),
  },

  evade: {
    icon: 'evade',
    stat: ({ amount }) => `${amount}`,
    describe: ({ amount }) =>
      amount === 1
        ? ['Следующее попадание пройдёт мимо']
        : [
            'Мимо пройдут ',
            num(amount),
            ` ${plural(amount, ['попадание', 'попадания', 'попаданий'])}`,
          ],
    worth: ({ amount }) => amount * 5,
    apply: ({ source, emit }, { amount }) => addStatus(source, 'evade', amount, emit),
  },

  boost: {
    icon: 'boost',
    stat: ({ amount }) => `+${amount}`,
    describe: ({ amount }) => ['Следующая карта атаки: +', num(amount), ' к попаданию'],
    worth: ({ amount }) => amount * 1.5,
    apply: ({ source, emit }, { amount }) => addStatus(source, 'boost', amount, emit),
  },

  draw: {
    icon: 'draw',
    stat: ({ amount }) => `${amount}`,
    describe: ({ amount }) => [
      'Возьмите ',
      num(amount),
      ` ${plural(amount, ['карту', 'карты', 'карт'])}`,
    ],
    worth: ({ amount }) => amount * 1.5,
    apply({ source, emit, rng }, { amount }) {
      emit({ type: 'draw', side: source.side, cards: drawCards(source, amount, rng) });
    },
  },
};
