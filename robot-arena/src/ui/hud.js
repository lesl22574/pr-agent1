/** Интерфейс боя: полоски прочности, энергия, намерение соперника, баннеры. */
import { CARDS } from '../core/cards.js';
import { h, plural } from './dom.js';
import { ICONS } from './icons.js';
import { createCardElement } from './card.js';

const SIDES = ['player', 'enemy'];

const chip = (icon, value, kind, title, note) =>
  h(`span.chip.chip--${kind}`, { title, html: `${ICONS[icon]}<b>${value}</b>${note ? `<small>${note}</small>` : ''}` });

export class Hud {
  constructor(root, { onEndTurn, onButton }) {
    this.fighters = {};
    this.element = h('div.hud', { hidden: true });
    for (const side of SIDES) this.element.append(this.createFighter(side));

    this.round = h('div.round');
    const button = (id, icon, label) =>
      h('button.icon-button', { type: 'button', 'data-action': id, title: label, 'aria-label': label, html: icon, onclick: () => onButton(id) });
    this.soundButton = button('sound', ICONS.soundOn, 'Звук (M)');
    this.speedButton = button('speed', ICONS.speed, 'Скорость анимации ×2');
    this.topbar = h('div.topbar', {}, this.round,
      h('div.topbar__buttons', {}, this.soundButton, this.speedButton, button('help', ICONS.help, 'Правила'), button('menu', ICONS.menu, 'В меню')));

    this.energy = h('div.energy', { html: '<span class="energy__value">3/3</span><span class="energy__label">энергия</span>' });
    this.drawPile = h('div.pile.pile--draw', { title: 'Карт в колоде', html: `${ICONS.deck}<b>0</b>` });
    this.discardPile = h('div.pile.pile--discard', { title: 'Карт в сбросе', html: `${ICONS.discard}<b>0</b>` });
    this.endTurn = h('button.end-turn', { type: 'button', onclick: onEndTurn, html: '<span>Конец хода</span><small>Пробел</small>' });
    this.handContainer = h('div.hand');

    this.intentChips = h('div.intent__chips');
    this.intentCards = h('div.intent__cards');
    this.intent = h('div.intent', { hidden: true, tabindex: '0', 'aria-label': 'Намерение соперника' },
      h('div.intent__title', {}, 'Намерение'), this.intentChips, this.intentCards);
    this.intent.addEventListener('click', () => this.intent.classList.toggle('intent--open'));

    this.bannerElement = h('div.banner', { 'aria-live': 'polite' });
    this.ticker = h('div.ticker');
    this.reveal = h('div.reveal');

    this.element.append(
      this.topbar, this.intent, this.reveal, this.bannerElement, this.ticker,
      this.energy, this.drawPile, this.handContainer, this.discardPile, this.endTurn,
    );
    root.append(this.element);
  }

  createFighter(side) {
    const name = h('span.fighter__name');
    const tag = h('span.fighter__tag', {}, side === 'player' ? 'Вы' : 'Соперник');
    const fill = h('div.hp__fill');
    const lag = h('div.hp__lag');
    const text = h('span.hp__text');
    const statuses = h('div.statuses');
    const element = h(`div.fighter.fighter--${side}`, {},
      h('div.fighter__head', {}, name, tag),
      h('div.hp', { role: 'meter', 'aria-label': 'Прочность' }, lag, fill, text),
      statuses);
    this.fighters[side] = { element, name, fill, lag, text, statuses };
    return element;
  }

  show(visible) {
    this.element.hidden = !visible;
  }

  setFighters(robots) {
    for (const side of SIDES) {
      const fighter = this.fighters[side];
      fighter.name.textContent = robots[side].name;
      fighter.element.style.setProperty('--robot', robots[side].palette.primary);
    }
  }

  update(state) {
    for (const side of SIDES) this.updateFighter(side, state[side]);
    this.drawPile.querySelector('b').textContent = state.player.drawCount;
    this.discardPile.querySelector('b').textContent = state.player.discardCount;
  }

  updateFighter(side, { hp, maxHp, shield, reflect, evade, energyPenalty }) {
    const fighter = this.fighters[side];
    const ratio = `${Math.max(0, (hp / maxHp) * 100)}%`;
    fighter.fill.style.width = ratio;
    fighter.lag.style.width = ratio;
    fighter.text.textContent = `${hp} / ${maxHp}`;
    fighter.element.classList.toggle('fighter--shielded', shield > 0);
    fighter.statuses.replaceChildren(
      ...[
        shield > 0 && chip('shield', shield, 'shield', 'Щит: гасит урон до начала своего хода'),
        reflect > 0 && chip('mirror', reflect, 'reflect', 'Зеркало: возвращает урон за каждый удар'),
        evade > 0 && chip('evade', evade, 'evade', 'Уклонение от следующего удара'),
        energyPenalty > 0 && chip('drain', `−${energyPenalty}`, 'drain', 'ЭМИ: меньше энергии в следующий ход'),
      ].filter(Boolean),
    );
  }

  setEnergy(energy, max) {
    this.energy.querySelector('.energy__value').textContent = `${energy}/${max}`;
    this.energy.style.setProperty('--fill', `${(Math.min(energy, max) / max) * 360}deg`);
    this.energy.classList.toggle('energy--empty', energy === 0);
  }

  nudgeEnergy() {
    this.energy.classList.remove('energy--nudge');
    void this.energy.offsetWidth;
    this.energy.classList.add('energy--nudge');
  }

  setRound(round) {
    this.round.innerHTML = `Раунд <b>${round}</b>`;
  }

  setLocked(locked, playable = true) {
    this.endTurn.disabled = locked;
    this.endTurn.classList.toggle('end-turn--ready', !locked && !playable);
  }

  setIntent(intent, { weakened = false } = {}) {
    const chips = [];
    if (intent.damage > 0) {
      const hits = `за ${intent.hits} ${plural(intent.hits, 'удар', 'удара', 'ударов')}`;
      const note = intent.pierce > 0 ? 'сквозь щит' : intent.hits > 1 ? hits : '';
      chips.push(chip('attack', intent.damage, 'attack', 'Урон', note));
    }
    if (intent.shield > 0) chips.push(chip('shield', intent.shield, 'shield', 'Щит'));
    if (intent.heal > 0) chips.push(chip('repair', intent.heal, 'heal', 'Ремонт'));
    if (intent.drain > 0) chips.push(chip('drain', `−1`, 'drain', 'Отнимет энергию'));
    if (intent.reflect > 0) chips.push(chip('mirror', intent.reflect, 'reflect', 'Зеркальный экран'));
    if (intent.evade > 0) chips.push(chip('evade', intent.evade, 'evade', 'Уклонение'));
    if (!chips.length) chips.push(chip('wait', '', 'wait', 'Соперник выжидает', 'выжидает'));
    this.intentChips.replaceChildren(...chips);
    this.intentCards.replaceChildren(
      ...intent.cards.map((id) => createCardElement(id, { tag: 'div', className: 'card--mini' })),
    );
    this.intent.title = intent.cards.map((id) => CARDS[id].name).join(', ');
    this.intent.hidden = false;
    this.intent.classList.remove('intent--weakened', 'intent--pop');
    void this.intent.offsetWidth;
    this.intent.classList.add(weakened ? 'intent--weakened' : 'intent--pop');
  }

  hideIntent() {
    this.intent.hidden = true;
    this.intent.classList.remove('intent--open');
  }

  /** Держит подсказку над головой соперника. */
  placeIntent({ x, y }) {
    if (this.intent.hidden) return;
    const half = this.intent.offsetWidth / 2;
    const fighterBottom = this.fighters.enemy.element.getBoundingClientRect().bottom;
    const clampedX = Math.min(window.innerWidth - half - 8, Math.max(half + 8, x));
    const clampedY = Math.max(fighterBottom + this.intent.offsetHeight + 6, y);
    this.intent.style.transform = `translate(${clampedX - half}px, ${clampedY - this.intent.offsetHeight}px)`;
  }

  banner(text, variant = 'player') {
    const element = h(`div.banner__text.banner__text--${variant}`, {}, text);
    this.bannerElement.replaceChildren(element);
  }

  log(html) {
    this.ticker.innerHTML = html;
    this.ticker.classList.remove('ticker--show');
    void this.ticker.offsetWidth;
    this.ticker.classList.add('ticker--show');
  }

  /** Карта соперника крупно, чтобы было понятно, что он сыграл. */
  async showEnemyCard(cardId, wait) {
    const card = createCardElement(cardId, { tag: 'div', className: 'card--reveal' });
    this.reveal.replaceChildren(card);
    await wait(0.85);
    card.classList.add('card--reveal-out');
    setTimeout(() => card.remove(), 450);
  }

  setSoundIcon(muted) {
    this.soundButton.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
  }

  setSpeed(fast) {
    this.speedButton.classList.toggle('icon-button--active', fast);
    this.speedButton.setAttribute('aria-pressed', String(fast));
  }

  clear() {
    this.hideIntent();
    this.bannerElement.replaceChildren();
    this.ticker.textContent = '';
    this.reveal.replaceChildren();
  }
}
