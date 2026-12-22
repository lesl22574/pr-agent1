import { CARDS } from './cards.js';
import { otherSide } from './rules.js';

/**
 * Простой ИИ: перебирает все наборы карт из руки, которые помещаются в энергию,
 * и выбирает самый полезный. Результат стабилен в пределах хода, поэтому
 * «намерение» соперника можно показать игроку заранее и честно исполнить.
 *
 * Возвращает uid карт в порядке розыгрыша: сначала защита, затем атаки.
 */
export function planTurn(battle, side = 'enemy') {
  const me = battle.fighter(side);
  const foe = battle.fighter(otherSide(side));
  const energy = battle.energyFor(side);
  const hand = me.hand;

  let best = [];
  let bestScore = 0;
  for (let mask = 1; mask < 1 << hand.length; mask += 1) {
    const combo = hand.filter((_, i) => mask & (1 << i));
    const cost = combo.reduce((sum, c) => sum + CARDS[c.id].cost, 0);
    if (cost > energy) continue;
    const score = scoreCombo(combo, me, foe) + noise(mask, battle.turn);
    if (score > bestScore) {
      best = combo;
      bestScore = score;
    }
  }

  return [...best]
    .sort((a, b) => order(a) - order(b))
    .map((c) => c.uid);
}

function order(card) {
  return CARDS[card.id].type === 'defense' ? 0 : 1;
}

function scoreCombo(combo, me, foe) {
  const lowHp = me.hp / me.maxHp < 0.4;
  let attack = 0;
  let shield = 0;
  let extra = 0;
  for (const card of combo) {
    for (const effect of CARDS[card.id].effects) {
      switch (effect.kind) {
        case 'damage': {
          const total = effect.amount * (effect.hits ?? 1);
          attack += total;
          if (effect.pierce && foe.shield > 0) extra += Math.min(total, foe.shield) * 0.6;
          break;
        }
        case 'shield':
          shield += effect.amount;
          break;
        case 'heal':
          extra += Math.min(effect.amount, me.maxHp - me.hp) * (lowHp ? 1.3 : 0.8);
          break;
        case 'reflect':
          extra += effect.amount * 0.7;
          break;
        case 'dodge':
          extra += lowHp ? 11 : 7;
          break;
        case 'drain':
          extra += 5 * effect.amount;
          break;
        default:
          break;
      }
    }
  }
  // Щит сверх разумного предела почти бесполезен.
  const usefulShield = Math.min(shield, 14) + Math.max(0, shield - 14) * 0.25;
  const finisher = attack >= foe.hp + foe.shield ? 100 : 0;
  return attack + usefulShield * (lowHp ? 1.0 : 0.7) + extra + finisher;
}

/** Небольшая «случайность», чтобы соперник не играл однообразно. */
function noise(mask, turn) {
  const x = Math.sin(mask * 12.9898 + turn * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 3;
}
