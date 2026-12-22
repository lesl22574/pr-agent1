/** Общие правила боя — меняйте здесь, чтобы настроить баланс. */
export const RULES = Object.freeze({
  energyPerTurn: 3,
  /** Энергия первого хода партии — компенсирует преимущество первого хода. */
  openingEnergy: 2,
  handSize: 5,
  maxShield: 99,
});

export const SIDES = Object.freeze(['player', 'enemy']);

export const otherSide = (side) => (side === 'player' ? 'enemy' : 'player');
