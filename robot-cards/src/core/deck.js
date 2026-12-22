import { RULES } from '../config.js';
import { shuffle } from './rng.js';

/**
 * Берёт карты из колоды в руку. Когда колода пуста, сброс перемешивается и
 * становится новой колодой.
 */
export function drawCards(fighter, count, rng) {
  const drawn = [];
  while (drawn.length < count && fighter.hand.length < RULES.handLimit) {
    if (fighter.deck.length === 0) {
      if (fighter.discard.length === 0) break;
      fighter.deck = shuffle(fighter.discard, rng);
      fighter.discard = [];
    }
    const card = fighter.deck.pop();
    fighter.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

export function discardHand(fighter) {
  fighter.discard.push(...fighter.hand);
  fighter.hand = [];
}
