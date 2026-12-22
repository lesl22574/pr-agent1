import { createCardView } from './cardView.js';
import { h, nextFrame, reducedMotion } from './dom.js';

/** Сдвиг пальца или мыши, после которого касание считается перетаскиванием. */
const DRAG_START = 9;
/** До какой ширины увеличивается поднятая карта, если в руке тесно. */
const LIFTED_WIDTH = 220;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Рука игрока: веер карт внизу экрана.
 *
 * Сыграть карту можно щелчком, перетаскиванием на арену или цифрой на
 * клавиатуре. На сенсорном экране первое касание поднимает карту, чтобы её
 * прочитать, второе — играет.
 *
 *   canPlay(card) → { ok, reason };  onPlay(card);  onRefuse(reason)
 */
export function createHand({ canPlay, onPlay, onRefuse }) {
  const element = h('div', { class: 'hand', role: 'group', 'aria-label': 'Ваши карты' });
  let items = [];
  let active = null;
  let drag = null;
  let enabled = false;

  // ─── Раскладка ────────────────────────────────────────────────────────────

  const place = (item, x, y, angle = 0, scale = 1) => {
    item.slot.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px), ${y.toFixed(1)}px) rotate(${angle.toFixed(2)}deg) scale(${scale})`;
  };

  function layout() {
    if (items.length === 0) return;
    const width = element.clientWidth;
    const cardWidth = items[0].slot.offsetWidth;
    const cardHeight = items[0].slot.offsetHeight;
    const count = items.length;
    const step = count > 1 ? Math.min(cardWidth * 0.98, (width - cardWidth * 1.1) / (count - 1)) : 0;
    const crowded = step < cardWidth * 0.75;
    const activeIndex = items.indexOf(active);

    items.forEach((item, i) => {
      if (item === drag?.item && drag.moved) return;
      const offset = i - (count - 1) / 2;
      const lifted = item === active;
      let x = offset * step;
      if (activeIndex >= 0 && !lifted) {
        // Соседи расступаются, чтобы поднятую карту было видно целиком.
        const distance = i - activeIndex;
        const edge = Math.max(0, (width - cardWidth * 1.1) / 2);
        x += (Math.sign(distance) * cardWidth * (crowded ? 0.3 : 0.12)) / Math.abs(distance);
        x = Math.min(edge, Math.max(-edge, x));
      }
      if (lifted) {
        // Поднятая карта крупнее, чтобы её было легко прочитать, и не выходит за край экрана.
        const scale = crowded ? Math.min(1.42, Math.max(1.18, LIFTED_WIDTH / cardWidth)) : 1.18;
        const limit = Math.max(0, (width - cardWidth * scale) / 2);
        x = Math.min(limit, Math.max(-limit, x));
        place(item, x, -cardHeight * (scale - 1) * 0.5 - cardHeight * 0.13, 0, scale);
      } else {
        place(item, x, offset * offset * cardHeight * 0.007, offset * (crowded ? 1.8 : 2.4));
      }
      item.slot.style.zIndex = lifted ? 50 : i + 1;
      item.slot.classList.toggle('hand__slot--active', lifted);
    });
  }

  function setActive(item) {
    if (active === item) return;
    active = item;
    layout();
  }

  new ResizeObserver(layout).observe(element);

  // ─── Розыгрыш ─────────────────────────────────────────────────────────────

  function play(item) {
    const verdict = enabled ? canPlay(item.card) : { ok: false, reason: 'turn' };
    if (!verdict.ok) {
      item.view.element.animate(
        [0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 300 },
      );
      onRefuse(verdict.reason);
      layout();
      return;
    }
    const index = items.indexOf(item);
    const keyboard = item.view.element.matches(':focus-visible');
    remove(item);
    if (keyboard) items[Math.min(index, items.length - 1)]?.view.element.focus();
    // Карта улетает на арену и растворяется в эффекте.
    item.slot.classList.add('hand__slot--played');
    const height = item.slot.offsetHeight;
    place(item, 0, -height * 1.35, 0, 0.62);
    wait(420).then(() => item.slot.remove());
    onPlay(item.card);
    layout();
  }

  function remove(item) {
    items = items.filter((other) => other !== item);
    if (active === item) active = null;
  }

  // ─── Мышь, касания, клавиатура ────────────────────────────────────────────

  function bind(item) {
    const button = item.view.element;
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse' && !drag) setActive(item);
    });
    button.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse' && !drag && active === item) setActive(null);
    });
    button.addEventListener('focus', () => button.matches(':focus-visible') && setActive(item));
    button.addEventListener('blur', () => !drag && active === item && setActive(null));

    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      drag = { item, x: event.clientX, y: event.clientY, moved: false, wasActive: active === item };
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointermove', (event) => {
      if (drag?.item !== item) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < DRAG_START) return;
      if (!drag.moved) {
        drag.moved = true;
        item.slot.classList.add('hand__slot--dragged');
        item.slot.style.zIndex = 60;
        const box = item.slot.getBoundingClientRect();
        const area = element.getBoundingClientRect();
        drag.homeX = box.left + box.width / 2 - (area.left + area.width / 2);
        drag.homeY = box.bottom - area.bottom;
      }
      drag.ready = dy < -item.slot.offsetHeight * 0.42;
      element.classList.toggle('hand--ready', drag.ready);
      place(item, drag.homeX + dx, drag.homeY + dy, Math.max(-9, Math.min(9, dx * 0.03)), 1.06);
    });
    const release = (event) => {
      if (drag?.item !== item) return;
      const { moved, ready, wasActive } = drag;
      drag = null;
      item.slot.classList.remove('hand__slot--dragged');
      element.classList.remove('hand--ready');
      if (event.type === 'pointercancel') {
        setActive(null);
        layout();
      } else if (moved) {
        if (ready) play(item);
        else {
          active = event.pointerType === 'mouse' ? active : null;
          layout();
        }
      } else if (event.pointerType === 'mouse' || wasActive) {
        play(item);
      } else {
        setActive(item);
      }
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    // Enter и пробел на выбранной карте: у таких щелчков detail равен нулю.
    button.addEventListener('click', (event) => event.detail === 0 && play(item));
  }

  document.addEventListener('pointerdown', (event) => {
    if (active && !element.contains(event.target)) setActive(null);
  });

  return {
    element,
    layout,

    /** Раздаёт карты по одной из колоды. */
    async deal(cards) {
      const fresh = cards.map((card) => {
        const view = createCardView(card);
        const slot = h('div', { class: 'hand__slot' }, view.element);
        const item = { card, view, slot };
        element.append(slot);
        place(item, -element.clientWidth * 0.62, slot.offsetHeight * 0.5, -24, 0.7);
        slot.style.opacity = 0;
        bind(item);
        items.push(item);
        return item;
      });
      await nextFrame();
      const gap = reducedMotion() ? 0 : 75;
      for (const [i, { slot }] of fresh.entries()) {
        slot.style.transitionDelay = `${i * gap}ms`;
        slot.style.opacity = 1;
      }
      layout();
      await wait(fresh.length * gap + 240);
      for (const { slot } of fresh) slot.style.transitionDelay = '';
    },

    /** Убирает оставшиеся карты в сброс. */
    async discard() {
      const leaving = items;
      items = [];
      active = null;
      drag = null;
      leaving.forEach((item, i) => {
        item.slot.style.transitionDelay = `${i * 30}ms`;
        item.slot.classList.add('hand__slot--played');
        place(item, element.clientWidth * 0.6, item.slot.offsetHeight * 0.6, 22, 0.7);
      });
      await wait(leaving.length ? 280 : 0);
      wait(300).then(() => leaving.forEach(({ slot }) => slot.remove()));
    },

    /** Обновляет числа на картах и отмечает те, на которые хватает энергии. */
    update({ energy, power }) {
      for (const { card, view } of items) {
        view.update(power);
        view.element.classList.toggle('card--off', card.cost > energy);
      }
    },

    setEnabled(value) {
      enabled = value;
      element.classList.toggle('hand--waiting', !value);
    },

    /** Сыграть карту по номеру — для цифровых клавиш. */
    playIndex(index) {
      if (items[index]) play(items[index]);
    },

    clear() {
      items.forEach(({ slot }) => slot.remove());
      items = [];
      active = null;
      drag = null;
    },

    get hasPlayable() {
      return items.some(({ card }) => canPlay(card).ok);
    },
  };
}
