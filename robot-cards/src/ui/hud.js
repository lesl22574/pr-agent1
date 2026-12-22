import { attackPower } from '../core/effects.js';
import { createCardView } from './cardView.js';
import { h, nextFrame } from './dom.js';
import { createFighterPanel, pulse } from './fighterPanel.js';
import { createFloaters } from './floaters.js';
import { createHand } from './hand.js';
import { icon } from './icons.js';
import { createPlanView } from './planView.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Интерфейс боя: панели роботов, план соперника, энергия, рука и кнопка хода.
 *
 * Presenter показывает через него события, Game сообщает о действиях игрока.
 * onPlay(card) и onEndTurn() — обратная связь для Game.
 */
export class Hud {
  constructor({ stage, tools, onPlay, onEndTurn, onRefuse }) {
    this.stage = stage;
    this.panels = { player: createFighterPanel('player'), opponent: createFighterPanel('opponent') };
    this.plan = createPlanView();
    this.floaters = createFloaters(stage);
    this.hand = createHand({
      canPlay: (card) => this.battle?.canPlay(card.uid) ?? { ok: false },
      onPlay,
      onRefuse: (reason) => {
        if (reason === 'energy') {
          pulse(this.energy);
          this.hint('Для этой карты нужно больше энергии');
        }
        onRefuse?.(reason);
      },
    });

    this.energyValue = h('b', {});
    this.energyTotal = h('span', {});
    this.energy = h(
      'div',
      { class: 'energy', 'data-tip-title': 'Энергия', 'data-tip': 'Её тратят карты. Пополняется в начале каждого хода.' },
      icon('energy'),
      this.energyValue,
      this.energyTotal,
    );
    this.piles = h('p', { class: 'piles' });
    this.forecastText = h('p', { class: 'turn__forecast' });
    this.endTurnButton = h('button', { class: 'button turn__button', type: 'button', onclick: onEndTurn }, 'Завершить ход');
    this.title = h('p', { class: 'fight__title' });
    this.place = h('p', { class: 'fight__place' });
    this.banner = h('div', { class: 'banner', role: 'status' });
    this.hintLine = h('p', { class: 'hint', role: 'status' });
    this.stageCard = h('div', { class: 'played' });

    this.element = h(
      'div',
      { class: 'hud' },
      this.floaters.element,
      h(
        'div',
        { class: 'hud__top' },
        this.panels.player.element,
        h('div', { class: 'fight' }, this.title, this.place, tools),
        h('div', { class: 'hud__opponent' }, this.panels.opponent.element, this.plan.element),
      ),
      this.banner,
      this.stageCard,
      h(
        'div',
        { class: 'hud__bottom' },
        h('div', { class: 'hud__side' }, this.energy, this.piles),
        this.hand.element,
        h('div', { class: 'hud__side turn' }, this.forecastText, this.endTurnButton),
      ),
      this.hintLine,
    );

    new ResizeObserver(() => this.#fitScene()).observe(this.element);
  }

  // ─── Подготовка к бою ─────────────────────────────────────────────────────

  /** Новый бой: имена роботов, номер боя, чистый стол. */
  prepare({ battle, duelists, number, total, arena }) {
    this.battle = battle;
    this.duelists = duelists;
    this.hand.clear();
    this.plan.set([]);
    this.stageCard.replaceChildren();
    for (const side of ['player', 'opponent']) {
      this.panels[side].introduce(duelists[side].robot.spec);
      this.panels[side].sync(battle.snapshot()[side]);
    }
    this.title.textContent = `Бой ${number} из ${total}`;
    this.place.textContent = arena.name;
    this.forecastText.textContent = '';
    this.setPhase('idle');
    this.setEnergy(battle.player.maxEnergy, battle.player.maxEnergy);
    this.#updatePiles();
  }

  show(visible) {
    this.element.classList.toggle('hud--visible', visible);
    if (visible) this.#fitScene();
  }

  /** Сообщает камере, какие полосы экрана заняты интерфейсом. */
  #fitScene() {
    const { height } = this.element.getBoundingClientRect();
    if (!height) return;
    const top = this.panels.player.element.getBoundingClientRect().bottom;
    const bottom = height - this.hand.element.getBoundingClientRect().top;
    this.stage.setSafeArea({ top, bottom });
    this.hand.layout();
  }

  // ─── Ход игрока ───────────────────────────────────────────────────────────

  /**
   * 'player'   — можно играть карты;
   * 'deal'     — карты раздаются, ход вот-вот начнётся;
   * 'opponent' — ходит соперник или доигрывается последний удар;
   * 'idle'     — вступление и финал: нижняя панель убрана с экрана.
   */
  setPhase(phase) {
    this.phase = phase;
    this.element.dataset.phase = phase;
    this.endTurnButton.disabled = phase !== 'player';
    this.endTurnButton.classList.remove('turn__button--ready');
    this.hand.setEnabled(phase === 'player');
  }

  setEnergy(value, max) {
    this.energyValue.textContent = value;
    this.energyTotal.textContent = `/${max}`;
    this.energy.classList.toggle('energy--empty', value === 0);
  }

  /** Перечитывает бой после действия игрока: энергия, числа на картах, прогноз. */
  refresh() {
    const { battle } = this;
    this.setEnergy(battle.player.energy, battle.player.maxEnergy);
    this.hand.update({ energy: battle.player.energy, power: (amount) => battle.playerPower(amount) });
    this.#updatePiles();
    if (battle.winner) {
      this.panels.player.expectLoss(0);
      this.forecastText.textContent = '';
      return;
    }

    const { steps, playerLoss } = battle.forecast();
    this.plan.forecast(steps);
    this.panels.player.expectLoss(playerLoss);
    this.forecastText.replaceChildren(
      ...(playerLoss > 0 ? ['Прогноз: ', h('b', { class: 'turn__loss' }, `−${playerLoss}`), h('span', { class: 'turn__unit' }, ' прочности')] : ['Прогноз: без потерь']),
    );
    this.endTurnButton.classList.toggle('turn__button--ready', !this.hand.hasPlayable);
  }

  #updatePiles() {
    const { deck, discard } = this.battle.player;
    this.piles.replaceChildren(
      h('span', { 'data-tip-title': 'Колода', 'data-tip': 'Столько карт ещё не вышло. Когда колода закончится, сброс перемешается и станет новой.' }, icon('draw'), `Колода ${deck.length}`),
      h('span', {}, `Сброс ${discard.length}`),
    );
  }

  // ─── События боя (вызывает Presenter) ─────────────────────────────────────

  sync(state) {
    for (const side of ['player', 'opponent']) this.panels[side].sync(state[side]);
  }

  async announceTurn(side, round) {
    if (side === 'player') {
      const { player } = this.battle;
      this.setPhase('deal');
      this.setEnergy(player.maxEnergy, player.maxEnergy);
      pulse(this.energy);
    } else {
      this.setPhase('opponent');
      this.panels.player.expectLoss(0);
      this.forecastText.textContent = '';
    }
    if (round > 1 || side === 'opponent') {
      await this.showBanner(side === 'player' ? 'Ваш ход' : `Ходит ${this.duelists.opponent.robot.spec.name}`, { side, ms: 620 });
    }
  }

  /** Крупная надпись по центру. */
  async showBanner(text, { side = 'player', note = '', ms = 900 } = {}) {
    this.banner.className = `banner banner--${side}`;
    this.banner.replaceChildren(h('strong', {}, text), note && h('span', {}, note));
    void this.banner.offsetWidth;
    this.banner.classList.add('banner--visible');
    await wait(ms);
    this.banner.classList.remove('banner--visible');
    await wait(120);
  }

  /** Короткая подсказка над рукой. */
  hint(text, ms = 2200) {
    this.hintLine.textContent = text;
    this.hintLine.classList.add('hint--visible');
    clearTimeout(this.hintTimer);
    if (ms) this.hintTimer = setTimeout(() => this.hintLine.classList.remove('hint--visible'), ms);
  }

  hideHint() {
    clearTimeout(this.hintTimer);
    this.hintLine.classList.remove('hint--visible');
  }

  setPlan(cards) {
    this.plan.set(cards);
  }

  async deal(cards) {
    const dealing = this.hand.deal(cards);
    // Игрок мог завершить ход, пока карта добирается: бой уже ушёл вперёд показа.
    if (this.phase !== 'opponent') this.refresh();
    await dealing;
  }

  /** Карты розданы — слово игроку. */
  startTurn() {
    this.setPhase('player');
    this.refresh();
  }

  async discardHand() {
    await this.hand.discard();
  }

  /** Карта соперника появляется там, где обычно лежит рука. */
  async showOpponentCard(card, status) {
    this.plan.markPlayed(card);
    const view = createCardView(card, { tag: 'div' });
    view.update((amount) => attackPower(amount, status));
    const slot = h('div', { class: 'played__slot' }, view.element);
    this.stageCard.replaceChildren(slot);
    await nextFrame();
    slot.classList.add('played__slot--visible');
    await wait(480);
  }

  hideOpponentCard() {
    this.stageCard.firstChild?.classList.remove('played__slot--visible');
  }

  float(side, kind, text, options) {
    this.floaters.float(side, kind, text, options, this.duelists[side]);
  }
}
