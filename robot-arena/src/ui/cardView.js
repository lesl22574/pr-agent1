import { CARDS, cardHeadline, describeCard } from '../game/cards.js';
import { ICONS, cardArt } from './art.js';
import { el } from './dom.js';

const TYPE_LABEL = { attack: 'Атака', defense: 'Защита' };
const HEADLINE_ICON = { attack: ICONS.attack, shield: ICONS.shield, heal: ICONS.heal, dodge: ICONS.dodge };

/** 2D-карта из описания в cards.js. */
export function createCard(id, { tag = 'button' } = {}) {
  const def = CARDS[id];
  const headline = cardHeadline(def);
  const text = describeCard(def);
  return el(
    tag,
    {
      class: `card card--${def.type} card--${id}`,
      type: tag === 'button' ? 'button' : null,
      'aria-label': `${def.name}. ${TYPE_LABEL[def.type]}, энергия ${def.cost}. ${text}`,
    },
    el('span', { class: 'card__cost', html: `<b>${def.cost}</b>` }),
    el(
      'span',
      { class: 'card__body' },
      el('span', { class: 'card__title' }, def.name),
      el(
        'span',
        { class: 'card__art', html: cardArt(id) },
        el('span', { class: `card__stat card__stat--${headline.kind}`, html: `${HEADLINE_ICON[headline.kind] ?? ''}<b>${headline.text}</b>` }),
      ),
      el('span', { class: 'card__text' }, text),
      el('span', { class: 'card__type' }, TYPE_LABEL[def.type]),
    ),
  );
}
