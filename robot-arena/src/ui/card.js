/** 2D-карта: используется в руке, при ходе соперника и в подсказках. */
import { CARDS } from '../core/cards.js';
import { describeCard } from '../core/effects.js';
import { h, highlight } from './dom.js';
import { CARD_ART } from './cardArt.js';
import { ICONS } from './icons.js';

export const TYPE_NAMES = { attack: 'Атака', defense: 'Защита' };

export function createCardElement(cardId, { tag = 'button', className = '' } = {}) {
  const card = CARDS[cardId];
  const lines = describeCard(card).map((line) => `<span>${highlight(line)}</span>`);
  const element = h(`${tag}.card.card--${card.type}`, {
    type: tag === 'button' ? 'button' : undefined,
    'data-card': cardId,
    'aria-label': `${card.name}. ${TYPE_NAMES[card.type]}. Энергия: ${card.cost}. ${describeCard(card).join('. ').replaceAll('*', '')}`,
    html: `
      <span class="card__inner">
        <span class="card__name">${card.name}</span>
        <span class="card__art">${CARD_ART[card.art] ?? ICONS[card.type]}</span>
        <span class="card__type">${ICONS[card.type]}${TYPE_NAMES[card.type]}</span>
        <span class="card__text">${lines.join('')}</span>
        <span class="card__live"></span>
      </span>
      <span class="card__cost">${card.cost}</span>`,
  });
  if (className) element.classList.add(...className.split(' '));
  return element;
}
