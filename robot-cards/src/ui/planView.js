import { cardStat } from '../core/describe.js';
import { cardArt } from './cardArt.js';
import { createCardView } from './cardView.js';
import { h } from './dom.js';
import { icon } from './icons.js';

/**
 * План соперника: карты, которые он сыграет в свой ход. По нему игрок решает,
 * нападать или защищаться. Наведение на карту плана показывает её целиком.
 */
export function createPlanView() {
  const list = h('ol', { class: 'plan__cards' });
  const preview = h('div', { class: 'plan__preview' });
  const element = h('section', { class: 'plan' }, h('h3', { class: 'plan__title' }, 'План соперника'), list, preview);
  let items = [];

  const showPreview = (card, power) => {
    const view = createCardView(card, { tag: 'div' });
    view.update(power);
    preview.replaceChildren(view.element);
    preview.classList.add('plan__preview--visible');
  };
  const hidePreview = () => preview.classList.remove('plan__preview--visible');

  function set(cards) {
    hidePreview();
    items = cards.map((card) => {
      const stat = h('span', { class: 'plan__stat' });
      const chip = h(
        'button',
        {
          class: `plan__card plan__card--${card.type}`,
          type: 'button',
          onpointerenter: () => showPreview(card, item.power),
          onpointerleave: hidePreview,
          onfocus: () => showPreview(card, item.power),
          onblur: hidePreview,
        },
        h('img', { src: cardArt(card.art), alt: '', draggable: 'false' }),
        stat,
      );
      const item = { card, chip, stat, power: undefined };
      return item;
    });
    list.replaceChildren(...items.map(({ chip }) => h('li', {}, chip)));
    element.classList.toggle('plan--empty', items.length === 0);
    forecast(cards.map((card) => ({ card })));
  }

  /** Пересчитывает числа плана: их меняют помехи и форсаж. */
  function forecast(steps) {
    for (const { card, power } of steps) {
      const item = items.find((entry) => entry.card === card);
      if (!item) continue;
      item.power = power;
      const { icon: name, text } = cardStat(card, power);
      item.stat.replaceChildren(icon(name), h('b', {}, text));
      item.chip.setAttribute('aria-label', `${card.name}: ${text}`);
    }
  }

  /** Отмечает карту, которую соперник играет прямо сейчас. */
  function markPlayed(card) {
    items.find((entry) => entry.card === card)?.chip.classList.add('plan__card--played');
  }

  set([]);
  return { element, set, forecast, markPlayed };
}
