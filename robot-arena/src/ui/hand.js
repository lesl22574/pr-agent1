/** Веер карт в руке игрока. */
import { CARDS } from '../core/cards.js';
import { createCardElement } from './card.js';

export class Hand {
  constructor(container, { onPlay, onHover, deckAnchor, discardAnchor }) {
    this.container = container;
    this.onPlay = onPlay;
    this.onHover = onHover;
    this.deckAnchor = deckAnchor;
    this.discardAnchor = discardAnchor;
    this.cards = []; // { uid, id, element }
    this.energy = 0;
    this.selected = null;
    this.shield = 0;
    this.generation = 0; // растёт при сбросе руки, чтобы отменить незаконченную раздачу
    window.addEventListener('resize', () => this.layout());
    document.addEventListener('pointerdown', (event) => {
      if (!event.target.closest?.('.card')) this.select(null);
    });
  }

  async add(cards, { delay = 90 } = {}) {
    const generation = this.generation;
    for (const { uid, id } of cards) {
      if (generation !== this.generation) return;
      const element = createCardElement(id);
      element.classList.add('card--hand', 'card--entering');
      element.dataset.uid = uid;
      const entry = { uid, id, element };
      element.addEventListener('click', (event) => this.click(entry, event));
      element.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && this.onHover?.());
      this.cards.push(entry);
      this.container.append(element);
      this.placeAt(element, this.deckAnchor);
      this.refresh();
      element.getBoundingClientRect(); // применяем стартовое положение до анимации
      element.classList.remove('card--entering');
      this.layout();
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  click(entry, event) {
    // На сенсорном экране первое касание показывает карту, второе — разыгрывает.
    const touch = event.pointerType
      ? event.pointerType !== 'mouse'
      : event.detail > 0 && window.matchMedia('(hover: none)').matches;
    if (touch && this.selected !== entry) {
      this.select(entry);
      return;
    }
    this.onPlay(entry.uid);
  }

  select(entry) {
    this.selected?.element.classList.remove('card--selected');
    this.selected = entry;
    entry?.element.classList.add('card--selected');
  }

  /** Номер карты (1…9) для управления с клавиатуры. */
  uidAt(index) {
    return this.cards[index]?.uid;
  }

  elementOf(uid) {
    return this.cards.find((c) => c.uid === uid)?.element;
  }

  /** Убрать разыгранную карту с эффектом «вылета». */
  launch(uid) {
    const entry = this.cards.find((c) => c.uid === uid);
    if (!entry) return;
    if (this.selected === entry) this.select(null);
    this.cards = this.cards.filter((c) => c !== entry);
    entry.element.classList.add('card--played');
    entry.element.disabled = true;
    setTimeout(() => entry.element.remove(), 520);
    this.layout();
  }

  discardAll() {
    this.generation += 1;
    this.select(null);
    for (const { element } of this.cards) {
      element.classList.add('card--discarding');
      this.placeAt(element, this.discardAnchor);
      setTimeout(() => element.remove(), 450);
    }
    this.cards = [];
  }

  clear() {
    this.generation += 1;
    this.cards = [];
    this.selected = null;
    this.container.replaceChildren();
  }

  placeAt(element, anchor) {
    if (!anchor) return;
    const from = anchor.getBoundingClientRect();
    const base = this.container.getBoundingClientRect();
    element.style.setProperty('--x', `${from.left + from.width / 2 - (base.left + base.width / 2)}px`);
    element.style.setProperty('--y', `${from.top + from.height / 2 - base.bottom + 60}px`);
    element.style.setProperty('--r', '-20deg');
  }

  layout() {
    const n = this.cards.length;
    if (!n) return;
    const width = this.container.clientWidth;
    const cardWidth = this.cards[0].element.offsetWidth || 150;
    // Запас по краям нужен, чтобы повёрнутые крайние карты не обрезались.
    const spacing = n > 1 ? Math.min(cardWidth * 0.9, (width - cardWidth * 1.3) / (n - 1)) : 0;
    const angle = Math.min(4, 18 / n);
    // Увеличенная карта (наведение или касание) не должна выходить за экран.
    const zoom = parseFloat(getComputedStyle(this.container).getPropertyValue('--zoom')) || 1;
    const limit = Math.max(0, (window.innerWidth - cardWidth * zoom) / 2 - 10);
    this.cards.forEach(({ element }, i) => {
      const offset = i - (n - 1) / 2;
      element.style.setProperty('--x', `${offset * spacing}px`);
      element.style.setProperty('--zx', `${Math.max(-limit, Math.min(limit, offset * spacing))}px`);
      element.style.setProperty('--y', `${offset * offset * cardWidth * 0.016}px`);
      element.style.setProperty('--r', `${offset * angle}deg`);
      element.style.zIndex = String(10 + i);
    });
  }

  setEnergy(energy) {
    this.energy = energy;
    this.refresh();
  }

  /** Обновляет подписи, зависящие от боя (например, урон тарана). */
  setShield(shield) {
    this.shield = shield;
    this.refresh();
  }

  refresh() {
    for (const { id, element } of this.cards) {
      const card = CARDS[id];
      element.classList.toggle('card--unaffordable', card.cost > this.energy);
      const ram = card.effects.find((e) => e.kind === 'damageFromShield');
      element.querySelector('.card__live').textContent = ram ? `сейчас: ${this.shield + (ram.bonus ?? 0)}` : '';
    }
  }

  setLocked(locked) {
    this.container.classList.toggle('hand--locked', locked);
  }

  get playable() {
    return this.cards.some((c) => CARDS[c.id].cost <= this.energy);
  }
}
