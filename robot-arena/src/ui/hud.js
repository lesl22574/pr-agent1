import { CARDS, cardHeadline } from '../game/cards.js';
import { ICONS, robotAvatar } from './art.js';
import { createCard } from './cardView.js';
import { el } from './dom.js';
import { wait } from '../scene/tween.js';

const STATUS_META = {
  reflect: { icon: ICONS.reflect, label: (v) => `Отражение ${v}` },
  dodge: { icon: ICONS.dodge, label: () => 'Уклонение' },
  drain: { icon: ICONS.energy, label: (v) => `Помехи −${v}` },
};

/** Интерфейс боя: панели бойцов, рука карт, энергия, намерение соперника. */
export class Hud {
  constructor(root, { onPlay, onEndTurn, onHelp, onToggleSound, onMenu }) {
    this.onPlay = onPlay;
    this.interactive = false;
    this.energy = 0;
    this.cards = new Map();
    this.panels = { player: this.#panel('player'), enemy: this.#panel('enemy') };

    this.turnValue = el('b', {}, '1');
    this.soundButton = el('button', { class: 'tool', title: 'Звук', 'aria-label': 'Звук', onClick: onToggleSound, html: ICONS.soundOn });
    const center = el(
      'div',
      { class: 'topbar__center' },
      el('div', { class: 'turn' }, 'Ход ', this.turnValue),
      el(
        'div',
        { class: 'tools' },
        this.soundButton,
        el('button', { class: 'tool', title: 'Как играть', 'aria-label': 'Как играть', onClick: onHelp, html: ICONS.help }),
        el('button', { class: 'tool', title: 'В главное меню', 'aria-label': 'В главное меню', onClick: onMenu, html: ICONS.menu }),
      ),
    );

    this.intentChips = el('div', { class: 'intent__chips' });
    this.intent = el('div', { class: 'intent is-hidden' }, el('span', { class: 'intent__label' }, 'Соперник готовит'), this.intentChips);
    this.bannerNode = el('div', { class: 'banner' });
    this.revealLayer = el('div', { class: 'reveal' });
    this.flyLayer = el('div', { class: 'fly-layer' });

    this.energyValue = el('b', {}, '0');
    this.deckValue = el('b', {}, '0');
    this.discardValue = el('b', {}, '0');
    this.hand = el('div', { class: 'hand' });
    this.endButton = el('button', { class: 'end-turn', onClick: () => this.interactive && onEndTurn() }, 'Конец хода');

    const dock = el(
      'footer',
      { class: 'dock' },
      el(
        'div',
        { class: 'dock__side dock__side--left' },
        el('div', { class: 'energy', title: 'Энергия на этот ход' }, el('span', { class: 'energy__icon', html: ICONS.energy }), this.energyValue, el('small', {}, '/3')),
        el('div', { class: 'pile' }, 'Колода ', this.deckValue),
      ),
      this.hand,
      el('div', { class: 'dock__side dock__side--right' }, this.endButton, el('div', { class: 'pile' }, 'Сброс ', this.discardValue)),
    );

    this.node = el(
      'div',
      { class: 'hud is-hidden' },
      el('header', { class: 'topbar' }, this.panels.player.node, center, this.panels.enemy.node),
      this.intent,
      this.bannerNode,
      this.revealLayer,
      dock,
      this.flyLayer,
    );
    root.append(this.node);
  }

  #panel(side) {
    const avatar = el('div', { class: 'panel__avatar' });
    const name = el('span', { class: 'panel__name' });
    const role = el('span', { class: 'panel__role' });
    const fill = el('div', { class: 'hp__fill' });
    const ghost = el('div', { class: 'hp__ghost' });
    const hpText = el('span', { class: 'hp__text' });
    const shield = el('b', {}, '0');
    const shieldBadge = el('div', { class: 'panel__shield', title: 'Щит' }, el('span', { html: ICONS.shield }), shield);
    const statuses = el('div', { class: 'statuses' });
    const node = el(
      'div',
      { class: `panel panel--${side}` },
      avatar,
      el(
        'div',
        { class: 'panel__info' },
        el('div', { class: 'panel__title' }, name, role),
        el('div', { class: 'hp' }, ghost, fill, hpText),
        statuses,
      ),
      shieldBadge,
    );
    return { node, avatar, name, role, fill, ghost, hpText, shield, shieldBadge, statuses, state: {} };
  }

  show() {
    this.node.classList.remove('is-hidden');
  }

  hide() {
    this.node.classList.add('is-hidden');
  }

  setup(side, robot) {
    const panel = this.panels[side];
    panel.avatar.innerHTML = robotAvatar(robot);
    panel.name.textContent = robot.name;
    panel.role.textContent = side === 'player' ? 'Вы' : 'Соперник';
    panel.node.style.setProperty('--robot', robot.palette.primary);
    panel.state = { hp: robot.hp, maxHp: robot.hp, shield: 0, reflect: 0, dodge: false, drain: 0 };
    panel.ghost.style.width = '100%';
    this.#renderPanel(panel);
  }

  update(side, changes) {
    const panel = this.panels[side];
    const previous = panel.state;
    panel.state = { ...previous, ...changes };
    this.#renderPanel(panel);
    if (changes.hp !== undefined && changes.hp < previous.hp) {
      panel.node.classList.remove('is-hit');
      void panel.node.offsetWidth; // перезапуск анимации
      panel.node.classList.add('is-hit');
    }
  }

  #renderPanel(panel) {
    const { hp, maxHp, shield } = panel.state;
    const ratio = `${(hp / maxHp) * 100}%`;
    panel.fill.style.width = ratio;
    panel.ghost.style.width = ratio;
    panel.hpText.textContent = `${hp} / ${maxHp}`;
    panel.shield.textContent = shield;
    panel.shieldBadge.classList.toggle('is-active', shield > 0);
    panel.node.classList.toggle('is-low', hp / maxHp <= 0.3);
    panel.statuses.replaceChildren(
      ...Object.entries(STATUS_META)
        .filter(([key]) => panel.state[key])
        .map(([key, meta]) => el('span', { class: `status status--${key}`, html: `${meta.icon}<i>${meta.label(panel.state[key])}</i>` })),
    );
  }

  setActive(side) {
    this.panels.player.node.classList.toggle('is-active', side === 'player');
    this.panels.enemy.node.classList.toggle('is-active', side === 'enemy');
  }

  setTurn(turn) {
    this.turnValue.textContent = turn;
  }

  setEnergy(value) {
    this.energy = value;
    this.energyValue.textContent = value;
    this.energyValue.parentElement.classList.toggle('is-empty', value === 0);
    this.#refreshPlayable();
  }

  setPiles(deck, discard) {
    this.deckValue.textContent = deck;
    this.discardValue.textContent = discard;
  }

  setSound(muted) {
    this.soundButton.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
  }

  // ─── Рука ───────────────────────────────────────────────────
  renderHand(cards, { deal = false } = {}) {
    this.cards.clear();
    const slots = cards.map((card, i) => {
      const node = createCard(card.id);
      node.addEventListener('click', () => this.#tryPlay(card.uid));
      const slot = el('div', { class: 'hand__slot' }, node);
      if (deal) {
        slot.classList.add('is-dealt');
        slot.style.animationDelay = `${i * 0.08}s`;
        slot.addEventListener('animationend', () => slot.classList.remove('is-dealt'), { once: true });
      }
      node.append(el('span', { class: 'card__key' }, String(i + 1)));
      this.cards.set(card.uid, { slot, node, id: card.id });
      return slot;
    });
    this.hand.replaceChildren(...slots);
    this.#layoutHand();
    this.#refreshPlayable();
  }

  #layoutHand() {
    const slots = [...this.hand.children];
    slots.forEach((slot, i) => slot.style.setProperty('--offset', i - (slots.length - 1) / 2));
  }

  #tryPlay(uid) {
    const entry = this.cards.get(uid);
    if (!entry || !this.interactive) return;
    if (CARDS[entry.id].cost > this.energy) {
      entry.node.classList.remove('is-shaking');
      void entry.node.offsetWidth;
      entry.node.classList.add('is-shaking');
      return;
    }
    this.onPlay(uid);
  }

  playByIndex(index) {
    const slot = this.hand.children[index];
    const uid = [...this.cards].find(([, entry]) => entry.slot === slot)?.[0];
    if (uid !== undefined) this.#tryPlay(uid);
  }

  /** Карта улетает из руки к центру арены и растворяется. */
  flyCard(uid) {
    const entry = this.cards.get(uid);
    if (!entry) return;
    const rect = entry.node.getBoundingClientRect();
    const clone = entry.node.cloneNode(true);
    clone.classList.add('card--flying');
    Object.assign(clone.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    this.flyLayer.append(clone);
    entry.slot.remove();
    this.cards.delete(uid);
    this.#layoutHand();

    const dx = window.innerWidth / 2 - (rect.left + rect.width / 2);
    const dy = window.innerHeight * 0.42 - (rect.top + rect.height / 2);
    clone
      .animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 1, filter: 'brightness(1)' },
          { transform: `translate(${dx}px, ${dy}px) scale(1.12) rotate(-3deg)`, opacity: 1, filter: 'brightness(1.25)', offset: 0.45 },
          { transform: `translate(${dx}px, ${dy - 40}px) scale(0.6) rotate(4deg)`, opacity: 0, filter: 'brightness(2.5)' },
        ],
        { duration: 720, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' },
      )
      .finished.then(() => clone.remove())
      .catch(() => clone.remove());
  }

  discardHand() {
    for (const { slot } of this.cards.values()) slot.classList.add('is-discarded');
    this.cards.clear();
  }

  #refreshPlayable() {
    for (const { node, id } of this.cards.values()) {
      const affordable = CARDS[id].cost <= this.energy;
      node.classList.toggle('is-disabled', !affordable);
      node.classList.toggle('is-ready', affordable && this.interactive);
    }
    const nothingLeft = this.interactive && ![...this.cards.values()].some(({ id }) => CARDS[id].cost <= this.energy);
    this.endButton.classList.toggle('is-suggested', nothingLeft);
  }

  setInteractive(value) {
    this.interactive = value;
    this.endButton.disabled = !value;
    this.node.classList.toggle('is-waiting', !value);
    this.#refreshPlayable();
  }

  // ─── Соперник ───────────────────────────────────────────────
  setIntent(cards) {
    const chips = cards.map((card) => {
      const def = CARDS[card.id];
      const headline = cardHeadline(def);
      const iconName = headline.kind === 'attack' ? 'attack' : headline.kind === 'heal' ? 'heal' : headline.kind === 'dodge' ? 'dodge' : 'shield';
      return el('span', { class: `chip chip--${headline.kind}`, title: def.name, html: `${ICONS[iconName]}<b>${headline.text}</b>` });
    });
    if (chips.length === 0) chips.push(el('span', { class: 'chip chip--idle' }, 'перезарядка'));
    this.intentChips.replaceChildren(...chips);
    this.intent.classList.remove('is-hidden');
    this.intent.classList.remove('is-updated');
    void this.intent.offsetWidth;
    this.intent.classList.add('is-updated');
  }

  hideIntent() {
    this.intent.classList.add('is-hidden');
  }

  positionIntent({ x, y }) {
    const half = this.intent.offsetWidth / 2;
    const clampedX = Math.max(half + 8, Math.min(window.innerWidth - half - 8, x));
    const top = this.panels.enemy.node.getBoundingClientRect().bottom + 6;
    this.intent.style.transform = `translate(${clampedX - half}px, ${Math.max(top, y - this.intent.offsetHeight)}px)`;
  }

  /** Показывает карту соперника крупным планом. */
  async revealEnemyCard(id) {
    const node = createCard(id, { tag: 'div' });
    const holder = el('div', { class: 'reveal__card' }, el('span', { class: 'reveal__label' }, 'Карта соперника'), node);
    this.revealLayer.replaceChildren(holder);
    await wait(0.95);
    holder.classList.add('is-leaving');
    wait(0.35).then(() => holder.remove());
  }

  banner(text, tone = 'player') {
    this.bannerNode.textContent = text;
    this.bannerNode.className = `banner banner--${tone}`;
    void this.bannerNode.offsetWidth;
    this.bannerNode.classList.add('is-visible');
  }

  reset() {
    this.cards.clear();
    this.hand.replaceChildren();
    this.flyLayer.replaceChildren();
    this.revealLayer.replaceChildren();
    this.bannerNode.className = 'banner';
    this.hideIntent();
  }
}
