import { EFFECTS } from './effects.js';

/** Сначала форсаж, затем защита, в конце атаки: так карты усиливают друг друга. */
const playOrder = (card) => {
  if (card.effects.some((effect) => effect.type === 'boost')) return 0;
  return card.type === 'defense' ? 1 : 2;
};

/**
 * План соперника на ход: лучший набор карт из руки, на который хватает энергии.
 * Перебираются все сочетания — при руке из 5–8 карт это мгновенно.
 *
 * style — характер робота: { attack, defense } — множители привлекательности.
 */
export function planTurn(self, foe, rng, style = {}) {
  const { attack = 1, defense = 1 } = style;

  const worth = self.hand.map((card) => {
    const base = card.effects.reduce(
      (sum, effect) => sum + EFFECTS[effect.type].worth(effect, self, foe),
      0,
    );
    const taste = card.type === 'attack' ? attack : defense;
    return base * taste * (0.85 + rng() * 0.3);
  });

  let best = { score: -1, cards: [] };
  for (let mask = 1; mask < 1 << self.hand.length; mask++) {
    const cards = self.hand.filter((_, i) => mask & (1 << i));
    const cost = cards.reduce((sum, card) => sum + card.cost, 0);
    if (cost > self.energy) continue;

    let score = self.hand.reduce((sum, _, i) => sum + (mask & (1 << i) ? worth[i] : 0), 0);
    const kinds = new Set(cards.map((card) => card.type));
    // Ход из атаки и защиты интереснее, чем из одинаковых карт.
    if (kinds.size > 1) score += 2;
    // Форсаж без атаки в этом же ходу ничего не усилит.
    if (cards.some((card) => playOrder(card) === 0) && !kinds.has('attack')) score -= 4;

    if (score > best.score) best = { score, cards };
  }

  return best.cards.sort((a, b) => playOrder(a) - playOrder(b));
}
