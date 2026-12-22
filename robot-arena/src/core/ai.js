/**
 * Искусственный интеллект соперника.
 * Перебирает все сочетания карт по карману и выбирает самое выгодное.
 */
import { CARDS } from './cards.js';

/**
 * Что сделает набор карт, сыгранный по порядку (для намерения и оценки).
 * currentShield — щит, который уже стоит (важно для тарана).
 */
export function summarizePlan(cardIds, currentShield = 0) {
  const total = {
    cost: 0, damage: 0, hits: 0, pierce: 0, shield: 0, heal: 0,
    drain: 0, evade: 0, reflect: 0, draw: 0, selfDamage: 0,
  };
  for (const id of cardIds) {
    const card = CARDS[id];
    total.cost += card.cost;
    for (const effect of card.effects) {
      switch (effect.kind) {
        case 'damage': {
          const hits = effect.hits ?? 1;
          total.damage += effect.amount * hits;
          total.hits += hits;
          if (effect.pierce) total.pierce += effect.amount * hits;
          break;
        }
        case 'damageFromShield':
          total.damage += currentShield + total.shield + (effect.bonus ?? 0);
          total.hits += 1;
          break;
        case 'shield': total.shield += effect.amount; break;
        case 'heal': total.heal += effect.amount; break;
        case 'drainEnergy': total.drain += effect.amount; break;
        case 'evade': total.evade += effect.amount; break;
        case 'reflect': total.reflect += effect.amount; break;
        case 'draw': total.draw += effect.amount; break;
        case 'selfDamage': total.selfDamage += effect.amount; break;
      }
    }
  }
  return total;
}

/** Порядок розыгрыша: сначала защита (усиливает таран), затем атаки от мелких к крупным. */
export function orderForPlay(cards) {
  const weight = (card) => {
    const def = CARDS[card.id];
    if (def.type === 'defense') return 0;
    const summary = summarizePlan([card.id]);
    if (summary.drain) return 1;
    if (summary.hits > 1) return 2;
    return 3 + summary.damage / 100;
  };
  return [...cards].sort((a, b) => weight(a) - weight(b));
}

function score(cards, side, foe, currentShield) {
  const plan = summarizePlan(cards.map((c) => c.id), currentShield);
  const missing = side.maxHp - side.hp;
  const caution = side.hp < side.maxHp * 0.4 ? 1.4 : 1;
  const expectedIncoming = 12;

  let value = plan.damage;
  value += Math.min(plan.shield, expectedIncoming) * 0.8 * caution;
  value += Math.max(0, plan.shield - expectedIncoming) * 0.15;
  value += Math.min(plan.heal, missing) * 0.9 * caution;
  value += plan.drain * 5;
  value += Math.min(plan.evade, 1) * 7 * caution;
  value += plan.reflect * 1.2 + plan.draw * 1.5;
  value -= plan.selfDamage * 0.8;
  value -= foe.reflect * plan.hits * 0.8;
  if (plan.selfDamage >= side.hp) value -= 1000;
  if (plan.damage >= foe.hp + foe.shield && !foe.evade) value += 500;
  return value;
}

/**
 * Возвращает uid карт в порядке розыгрыша.
 *  budget — сколько энергии можно потратить (по умолчанию — текущая);
 *  noise  — немного непредсказуемости.
 */
export function planTurn(battle, sideId, { candidates, budget, noise = 2.5 } = {}) {
  const side = battle.sides[sideId];
  const foe = battle.sides[sideId === 'player' ? 'enemy' : 'player'];
  const hand = candidates ?? side.hand;
  const energy = budget ?? side.energy;
  // При планировании «на будущий ход» щит успеет обнулиться.
  const currentShield = budget === undefined ? side.shield : 0;

  let best = [];
  let bestScore = -Infinity;
  for (let mask = 0; mask < 1 << hand.length; mask++) {
    const subset = hand.filter((_, i) => mask & (1 << i));
    const cost = subset.reduce((sum, c) => sum + CARDS[c.id].cost, 0);
    if (cost > energy) continue;
    const ordered = orderForPlay(subset);
    const value = score(ordered, side, foe, currentShield) + (noise ? battle.rng() * noise : 0);
    if (value > bestScore) {
      best = ordered;
      bestScore = value;
    }
  }
  return best.map((c) => c.uid);
}
