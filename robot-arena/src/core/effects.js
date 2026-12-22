/**
 * Механики карт. У каждой есть:
 *   apply(ctx, effect)  — изменить состояние боя и добавить результат в ctx
 *   describe(effect)    — текст на карте (*звёздочками* выделяются числа)
 *
 * Чтобы придумать новую механику, добавьте сюда запись — и используйте
 * её `kind` в cards.js. Урон по щитам/уклонениям считает ctx.strike().
 */
import { RULES } from './config.js';

export const EFFECTS = {
  damage: {
    apply(ctx, { amount, hits = 1, pierce = false }) {
      for (let index = 0; index < hits && !ctx.isOver(); index++) {
        ctx.strike(amount, { pierce, index, hits });
      }
    },
    describe({ amount, hits = 1, pierce }) {
      if (hits > 1) return `*${hits}×${amount}* урона`;
      return pierce ? `*${amount}* урона сквозь щит` : `Наносит *${amount}* урона`;
    },
  },

  damageFromShield: {
    apply(ctx, { bonus = 0 }) {
      ctx.strike(ctx.self.shield + bonus, {});
    },
    describe({ bonus = 0 }) {
      return `Урон: ваш щит + *${bonus}*`;
    },
  },

  shield: {
    apply(ctx, { amount }) {
      ctx.self.shield += amount;
      ctx.push({ kind: 'shield', target: ctx.self.id, amount });
    },
    describe({ amount }) {
      return `*+${amount}* щита`;
    },
  },

  heal: {
    apply(ctx, { amount }) {
      const healed = Math.min(amount, ctx.self.maxHp - ctx.self.hp);
      ctx.self.hp += healed;
      ctx.push({ kind: 'heal', target: ctx.self.id, amount: healed });
    },
    describe({ amount }) {
      return `Чинит *${amount}* прочности`;
    },
  },

  drainEnergy: {
    apply(ctx, { amount }) {
      if (ctx.isOver()) return;
      ctx.foe.energyPenalty = Math.min(RULES.maxEnergyPenalty, ctx.foe.energyPenalty + amount);
      ctx.push({ kind: 'drain', target: ctx.foe.id, amount });
    },
    describe({ amount }) {
      return `Соперник: *−${amount}* энергии`;
    },
  },

  draw: {
    apply(ctx, { amount }) {
      const cards = ctx.draw(amount);
      ctx.push({ kind: 'draw', target: ctx.self.id, cards });
    },
    describe({ amount }) {
      return `Возьмите *${amount}* ${amount === 1 ? 'карту' : amount < 5 ? 'карты' : 'карт'}`;
    },
  },

  reflect: {
    apply(ctx, { amount }) {
      ctx.self.reflect += amount;
      ctx.push({ kind: 'reflectUp', target: ctx.self.id, amount });
    },
    describe({ amount }) {
      return `Возврат *${amount}* урона за удар`;
    },
  },

  evade: {
    apply(ctx, { amount }) {
      ctx.self.evade += amount;
      ctx.push({ kind: 'evadeUp', target: ctx.self.id, amount });
    },
    describe({ amount }) {
      return amount > 1 ? `Уклонение от *${amount}* ударов` : 'Уклонение от следующего удара';
    },
  },

  selfDamage: {
    apply(ctx, { amount }) {
      if (ctx.isOver()) return;
      const damage = Math.min(ctx.self.hp, amount);
      ctx.self.hp -= damage;
      ctx.push({ kind: 'selfDamage', target: ctx.self.id, amount: damage });
      ctx.checkDefeat(ctx.self);
    },
    describe({ amount }) {
      return `Вы теряете *${amount}* прочности`;
    },
  },
};

export function describeCard(card) {
  return card.effects.map((effect) => EFFECTS[effect.kind].describe(effect));
}
