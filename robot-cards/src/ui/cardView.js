import { cardStat, describeCard } from '../core/describe.js';
import { cardArt } from './cardArt.js';
import { h } from './dom.js';
import { icon } from './icons.js';

const TYPE_NAMES = { attack: 'Атака', defense: 'Защита' };

/** Число в описании: зелёное, если стало больше обычного, красное — если меньше. */
function renderPart(part) {
  if (typeof part === 'string') return part;
  const { value, base } = part;
  const change = value > base ? 'up' : value < base ? 'down' : null;
  return h('b', { class: change && `card__number card__number--${change}` }, String(value));
}

const plainText = (line) => line.map((part) => (typeof part === 'string' ? part : part.value)).join('');

/**
 * Двумерная карта. Возвращает { element, update }.
 * update(power) пересчитывает числа, когда на атаку действуют форсаж или помехи.
 *
 * Все размеры внутри карты заданы в em, поэтому её величина меняется одной
 * переменной --card-w (см. styles/card.css).
 */
export function createCardView(card, { tag = 'button' } = {}) {
  const stat = h('span', { class: 'card__stat' });
  const text = h('span', { class: 'card__text' });
  const element = h(
    tag,
    { class: `card card--${card.type}`, type: tag === 'button' ? 'button' : null, 'data-card': card.id },
    h(
      'span',
      { class: 'card__face' },
      h('span', { class: 'card__paper' }),
      h('img', { class: 'card__art', src: cardArt(card.art), alt: '', draggable: 'false' }),
      stat,
      h(
        'span',
        { class: 'card__body' },
        h('span', { class: `card__name${card.name.length > 14 ? ' card__name--long' : ''}` }, card.name),
        text,
      ),
      h('span', { class: 'card__type' }, TYPE_NAMES[card.type]),
    ),
    h('span', { class: 'card__cost' }, h('b', {}, String(card.cost))),
  );

  function update(power) {
    const { icon: name, text: value } = cardStat(card, power);
    const plain = cardStat(card).text;
    const lines = describeCard(card, power);
    stat.replaceChildren(icon(name), h('b', {}, value));
    stat.classList.toggle('card__stat--changed', value !== plain);
    text.replaceChildren(...lines.map((line) => h('span', { class: 'card__line' }, line.map(renderPart))));
    element.setAttribute(
      'aria-label',
      `${card.name}. ${TYPE_NAMES[card.type]}, энергия: ${card.cost}. ${lines.map(plainText).join('. ')}`,
    );
  }
  update();

  return { element, update };
}
