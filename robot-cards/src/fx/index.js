import { ATTACKS } from './attacks.js';
import { DEFENSES } from './defenses.js';

/**
 * Трёхмерные эффекты карт. Ключ — поле fx из data/cards.js.
 *
 * Новый эффект — это ещё одна async-функция в attacks.js или defenses.js.
 */
export const CARD_EFFECTS = { ...ATTACKS, ...DEFENSES };
