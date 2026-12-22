import { RULES } from '../config.js';
import { CARDS } from '../data/cards.js';
import { STATUSES } from '../data/statuses.js';
import { planTurn } from './ai.js';
import { discardHand, drawCards } from './deck.js';
import { EFFECTS, attackPower } from './effects.js';
import { createRng, shuffle } from './rng.js';

/** Все состояния из data/statuses.js, поначалу ни одно не действует. */
const emptyStatus = () => Object.fromEntries(Object.keys(STATUSES).map((id) => [id, 0]));

let cardCounter = 0;

/** Отдельный экземпляр карты: у двух «Лазеров» в колоде разные uid. */
export function createCard(id) {
  const definition = CARDS[id];
  if (!definition) throw new Error(`Карты «${id}» нет в data/cards.js`);
  cardCounter += 1;
  return { ...definition, id, uid: `${id}-${cardCounter}` };
}

/** Боец — простой объект без методов, поэтому его легко копировать для прогноза. */
function createFighter(side, setup, rng) {
  return {
    side,
    hp: setup.hp,
    maxHp: setup.hp,
    shield: 0,
    energy: 0,
    maxEnergy: setup.energy ?? RULES.energyPerTurn,
    cardsPerTurn: setup.cardsPerTurn ?? RULES.cardsPerTurn,
    style: setup.style,
    status: emptyStatus(),
    deck: shuffle(setup.deck.map(createCard), rng),
    hand: [],
    discard: [],
  };
}

/** Применяет все эффекты карты. Каждый результат уходит в emit отдельным событием. */
function resolveCard(source, target, card, rng, emit) {
  const boost = card.type === 'attack' ? source.status.boost : 0;
  if (boost) source.status.boost = 0;

  const context = { source, target, card, boost, rng, emit };
  for (const effect of card.effects) {
    if (source.hp <= 0 || target.hp <= 0) break;
    EFFECTS[effect.type].apply(context, effect);
  }
}

/** Начало хода: временная защита заканчивается, нагрев отнимает прочность. */
function upkeep(fighter, emit) {
  fighter.shield = 0;
  fighter.status.reflect = 0;
  fighter.status.evade = 0;
  emit({ type: 'expire', side: fighter.side });

  if (fighter.status.burn > 0) {
    const dealt = Math.min(fighter.hp, fighter.status.burn);
    fighter.hp -= dealt;
    fighter.status.burn -= 1;
    emit({ type: 'burn', side: fighter.side, power: dealt, blocked: 0, dealt });
  }
}

const visibleState = ({ hp, maxHp, shield, energy, maxEnergy, status }) => ({
  hp,
  maxHp,
  shield,
  energy,
  maxEnergy,
  status: { ...status },
});

/**
 * Бой двух роботов. Здесь только правила: ни графики, ни звука, ни DOM.
 *
 * Методы start(), play() и endTurn() возвращают список событий. Интерфейс
 * проигрывает их по порядку (см. src/presenter.js). У каждого события есть
 * state — снимок состояния обоих роботов сразу после него.
 */
export class Battle {
  #events = [];

  constructor({ player, opponent, seed }) {
    this.rng = createRng(seed);
    this.player = createFighter('player', player, this.rng);
    this.opponent = createFighter('opponent', opponent, this.rng);
    this.plan = [];
    this.round = 0;
    this.active = null;
    this.winner = null;
  }

  start() {
    return this.#record(() => this.#beginRound());
  }

  /** Можно ли сыграть карту: { ok: true } или { ok: false, reason }. */
  canPlay(uid) {
    if (this.winner || this.active !== 'player') return { ok: false, reason: 'turn' };
    const card = this.player.hand.find((item) => item.uid === uid);
    if (!card) return { ok: false, reason: 'missing' };
    if (card.cost > this.player.energy) return { ok: false, reason: 'energy' };
    return { ok: true, card };
  }

  play(uid) {
    const { ok, card } = this.canPlay(uid);
    if (!ok) return [];
    return this.#record(() => this.#playCard(this.player, this.opponent, card));
  }

  endTurn() {
    if (this.winner || this.active !== 'player') return [];
    return this.#record(() => {
      this.#finishTurn(this.player);
      this.#opponentTurn();
      if (!this.winner) this.#beginRound();
    });
  }

  /** Сила попадания игрока прямо сейчас — для чисел на картах в руке. */
  playerPower(amount) {
    return attackPower(amount, this.player.status);
  }

  /**
   * Прогноз: чем закончится ход соперника, если больше ничего не менять.
   * Считается на копиях бойцов теми же правилами, что и настоящий ход.
   */
  forecast() {
    const player = structuredClone(this.player);
    const opponent = structuredClone(this.opponent);
    const silent = () => {};
    const fixedRng = () => 0;

    upkeep(opponent, silent);
    const steps = this.plan.map((card) => {
      // Снимок до розыгрыша: сама карта потратит форсаж, а показать нужно силу с ним.
      const status = { ...opponent.status };
      resolveCard(opponent, player, card, fixedRng, silent);
      return { card, power: (amount) => attackPower(amount, status) };
    });

    return { steps, playerLoss: this.player.hp - player.hp };
  }

  snapshot() {
    return { player: visibleState(this.player), opponent: visibleState(this.opponent) };
  }

  #record(action) {
    this.#events = [];
    action();
    return this.#events;
  }

  #emit(event) {
    this.#events.push({ ...event, state: this.snapshot() });
  }

  #beginRound() {
    this.round += 1;

    // Соперник выбирает карты заранее, чтобы игрок видел его план и мог ответить.
    const { opponent } = this;
    opponent.energy = opponent.maxEnergy;
    drawCards(opponent, opponent.cardsPerTurn, this.rng);
    this.plan = planTurn(opponent, this.player, this.rng, opponent.style);

    this.active = 'player';
    this.player.energy = this.player.maxEnergy;
    this.#emit({ type: 'turn', side: 'player', round: this.round });
    upkeep(this.player, (event) => this.#emit(event));
    if (this.#checkWinner()) return;

    this.#emit({ type: 'plan', cards: [...this.plan] });
    const cards = drawCards(this.player, this.player.cardsPerTurn, this.rng);
    this.#emit({ type: 'draw', side: 'player', cards });
  }

  #opponentTurn() {
    this.active = 'opponent';
    this.#emit({ type: 'turn', side: 'opponent', round: this.round });
    upkeep(this.opponent, (event) => this.#emit(event));

    for (const card of this.plan) {
      if (this.#checkWinner()) return;
      this.#playCard(this.opponent, this.player, card);
    }
    if (this.#checkWinner()) return;
    this.#finishTurn(this.opponent);
  }

  #finishTurn(fighter) {
    discardHand(fighter);
    fighter.status.weak = Math.max(0, fighter.status.weak - 1);
    this.#emit({ type: 'turnEnd', side: fighter.side });
  }

  #playCard(source, target, card) {
    // Состояния до розыгрыша: карта потратит форсаж, а показать её силу нужно с ним.
    const status = { ...source.status };
    source.energy -= card.cost;
    source.hand = source.hand.filter((item) => item !== card);
    source.discard.push(card);

    const results = [];
    resolveCard(source, target, card, this.rng, (event) => {
      results.push({ ...event, state: this.snapshot() });
    });
    this.#emit({ type: 'card', side: source.side, card, status, results });
    this.#checkWinner();
  }

  #checkWinner() {
    if (!this.winner && (this.player.hp <= 0 || this.opponent.hp <= 0)) {
      this.winner = this.player.hp > 0 ? 'player' : 'opponent';
      this.active = null;
      this.#emit({ type: 'finish', winner: this.winner });
    }
    return this.winner !== null;
  }
}
