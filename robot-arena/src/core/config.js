/** Основные правила боя. Меняйте числа здесь — вся игра подстроится. */
export const RULES = Object.freeze({
  energyPerTurn: 3,
  handSize: 5,
  maxHandSize: 8,
  /** Больше этого штрафа энергии ЭМИ не накапливается. */
  maxEnergyPenalty: 1,
});

/**
 * Уровни сложности:
 *   enemyHp — множитель прочности соперника;
 *   aiNoise — насколько «рассеян» соперник при выборе карт (0 — всегда лучший ход).
 */
export const DIFFICULTIES = Object.freeze({
  easy: { id: 'easy', name: 'Новичок', enemyHp: 0.8, aiNoise: 10 },
  normal: { id: 'normal', name: 'Боец', enemyHp: 1.1, aiNoise: 3 },
  hard: { id: 'hard', name: 'Чемпион', enemyHp: 1.35, aiNoise: 0.5 },
});
