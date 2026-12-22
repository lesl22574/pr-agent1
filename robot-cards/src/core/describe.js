import { EFFECTS } from './effects.js';

const asPrinted = (amount) => amount;

/**
 * Описание карты по её эффектам: массив строк-предложений, каждое — список из
 * текста и чисел { value, base }.
 * power(amount) подставляет текущую силу атаки; без неё показаны числа с карты.
 */
export function describeCard(card, power = asPrinted) {
  return card.effects.map((effect) => EFFECTS[effect.type].describe(effect, power));
}

/** Крупное число и значок карты — берутся из первого эффекта. */
export function cardStat(card, power = asPrinted) {
  const [effect] = card.effects;
  const { icon, stat } = EFFECTS[effect.type];
  return { icon, text: stat(effect, power) };
}
