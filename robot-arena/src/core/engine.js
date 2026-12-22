/**
 * Боевой движок: чистая логика без графики и DOM.
 *
 * Каждое действие (start / playCard / endTurn) сразу меняет состояние и
 * возвращает список событий. Интерфейс проигрывает их по очереди с анимациями,
 * а каждое событие несёт снимок состояния (`state`) на свой момент времени.
 */
import { CARDS } from './cards.js';
import { ROBOTS } from './robots.js';
import { EFFECTS } from './effects.js';
import { RULES, DIFFICULTIES } from './config.js';
import { createRng, shuffle } from './rng.js';
import { planTurn, summarizePlan } from './ai.js';

export const PLAYER = 'player';
export const ENEMY = 'enemy';
export const opponentOf = (id) => (id === PLAYER ? ENEMY : PLAYER);

export class Battle {
  constructor({ playerRobot, enemyRobot, seed = Date.now(), difficulty = 'normal' }) {
    this.rng = createRng(seed);
    this.difficulty = DIFFICULTIES[difficulty] ?? DIFFICULTIES.normal;
    this.nextUid = 1;
    this.round = 0;
    this.phase = 'setup'; // setup → player ⇄ enemy → over
    this.winner = null;
    this.events = [];
    this.stats = { damageDealt: 0, damageTaken: 0, cardsPlayed: 0 };
    this.sides = {
      [PLAYER]: this.createSide(PLAYER, playerRobot),
      [ENEMY]: this.createSide(ENEMY, enemyRobot, this.difficulty.enemyHp),
    };
  }

  createSide(id, robotId, hpMultiplier = 1) {
    const robot = ROBOTS[robotId];
    const hp = Math.round(robot.hp * hpMultiplier);
    const deck = Object.entries(robot.deck).flatMap(([cardId, count]) =>
      Array.from({ length: count }, () => this.createCard(cardId)),
    );
    const maxEnergy = robot.energy ?? RULES.energyPerTurn;
    return {
      id,
      robot,
      hp,
      maxHp: hp,
      shield: 0,
      reflect: 0,
      evade: 0,
      energy: maxEnergy,
      maxEnergy,
      energyPenalty: 0,
      draw: shuffle(deck, this.rng),
      hand: [],
      discard: [],
      plan: [],
    };
  }

  createCard(id) {
    if (!CARDS[id]) throw new Error(`Неизвестная карта: ${id}`);
    return { uid: this.nextUid++, id };
  }

  // ─── Действия ─────────────────────────────────────────────

  start() {
    return this.collect(() => {
      if (this.phase === 'setup') this.startRound();
    });
  }

  canPlay(sideId, uid) {
    if (this.phase !== sideId) return false;
    const side = this.sides[sideId];
    const card = side.hand.find((c) => c.uid === uid);
    return !!card && CARDS[card.id].cost <= side.energy;
  }

  playCard(uid) {
    return this.collect(() => {
      if (!this.canPlay(PLAYER, uid)) return;
      this.resolveCard(PLAYER, uid);
      if (this.phase !== 'over') this.refreshIntent();
    });
  }

  endTurn() {
    return this.collect(() => {
      if (this.phase !== PLAYER) return;
      this.discardHand(PLAYER);
      this.runEnemyTurn();
      if (this.phase !== 'over') this.startRound();
    });
  }

  // ─── Внутренняя логика ────────────────────────────────────

  collect(action) {
    this.events = [];
    action();
    const events = this.events;
    this.events = [];
    return events;
  }

  emit(event) {
    this.events.push({ ...event, state: this.snapshot() });
  }

  snapshot() {
    const pick = (s) => ({
      hp: s.hp,
      maxHp: s.maxHp,
      shield: s.shield,
      reflect: s.reflect,
      evade: s.evade,
      energy: s.energy,
      maxEnergy: s.maxEnergy,
      energyPenalty: s.energyPenalty,
      drawCount: s.draw.length,
      discardCount: s.discard.length,
    });
    return {
      round: this.round,
      phase: this.phase,
      player: pick(this.sides.player),
      enemy: pick(this.sides.enemy),
    };
  }

  startRound() {
    this.round += 1;
    this.emit({ type: 'round', round: this.round });

    // Соперник заранее набирает руку и объявляет намерение.
    const enemy = this.sides[ENEMY];
    this.drawCards(ENEMY, RULES.handSize);
    enemy.plan = planTurn(this, ENEMY, { budget: this.upcomingEnergy(ENEMY), noise: this.difficulty.aiNoise });
    this.emit({ type: 'intent', intent: this.describeIntent() });

    this.startTurn(PLAYER);
    const { cards, reshuffled } = this.drawCards(PLAYER, RULES.handSize);
    this.emit({ type: 'draw', side: PLAYER, cards, reshuffled });
    this.emit({ type: 'ready' });
  }

  startTurn(sideId) {
    const side = this.sides[sideId];
    this.phase = sideId;
    // Щит, отражение и уклонение держатся до начала своего следующего хода.
    side.shield = 0;
    side.reflect = 0;
    side.evade = 0;
    side.energy = Math.max(0, side.maxEnergy - side.energyPenalty);
    side.energyPenalty = 0;
    this.emit({ type: 'turn', side: sideId });
  }

  runEnemyTurn() {
    const enemy = this.sides[ENEMY];
    this.startTurn(ENEMY);
    for (const uid of [...enemy.plan]) {
      if (this.phase === 'over') return;
      if (this.canPlay(ENEMY, uid)) this.resolveCard(ENEMY, uid);
    }
    enemy.plan = [];
    if (this.phase !== 'over') this.discardHand(ENEMY);
  }

  /** Если у соперника отняли энергию, он пересматривает план. */
  refreshIntent() {
    const enemy = this.sides[ENEMY];
    const budget = this.upcomingEnergy(ENEMY);
    const planned = enemy.plan.map((uid) => enemy.hand.find((c) => c.uid === uid));
    const cost = planned.reduce((sum, card) => sum + CARDS[card.id].cost, 0);
    if (cost <= budget) return;
    enemy.plan = planTurn(this, ENEMY, { candidates: planned, budget, noise: 0 });
    this.emit({ type: 'intent', intent: this.describeIntent(), weakened: true });
  }

  /** Энергия, которая будет у стороны в начале следующего хода. */
  upcomingEnergy(sideId) {
    const side = this.sides[sideId];
    return Math.max(0, side.maxEnergy - side.energyPenalty);
  }

  describeIntent() {
    const enemy = this.sides[ENEMY];
    const cards = enemy.plan.map((uid) => enemy.hand.find((c) => c.uid === uid).id);
    return { cards, ...summarizePlan(cards) };
  }

  drawCards(sideId, count) {
    const side = this.sides[sideId];
    const cards = [];
    let reshuffled = false;
    for (let i = 0; i < count; i++) {
      if (side.hand.length >= RULES.maxHandSize) break;
      if (!side.draw.length) {
        if (!side.discard.length) break;
        side.draw = shuffle(side.discard.splice(0), this.rng);
        reshuffled = true;
      }
      const card = side.draw.pop();
      side.hand.push(card);
      cards.push({ ...card });
    }
    return { cards, reshuffled };
  }

  discardHand(sideId) {
    const side = this.sides[sideId];
    const cards = side.hand.splice(0);
    side.discard.push(...cards);
    this.emit({ type: 'discard', side: sideId, cards: cards.map((c) => ({ ...c })) });
  }

  resolveCard(sideId, uid) {
    const side = this.sides[sideId];
    const index = side.hand.findIndex((c) => c.uid === uid);
    const [card] = side.hand.splice(index, 1);
    const def = CARDS[card.id];
    side.energy -= def.cost;
    if (sideId === PLAYER) this.stats.cardsPlayed += 1;

    const results = [];
    this.emit({ type: 'play', side: sideId, card: { ...card }, results });
    const ctx = this.createContext(sideId, results);
    for (const effect of def.effects) {
      if (this.phase === 'over') break;
      EFFECTS[effect.kind].apply(ctx, effect);
    }
    side.discard.push(card);

    if (this.phase === 'over') this.emit({ type: 'gameOver', winner: this.winner });
  }

  createContext(sideId, results) {
    const self = this.sides[sideId];
    const foe = this.sides[opponentOf(sideId)];
    const push = (result) => results.push({ ...result, state: this.snapshot() });
    return {
      self,
      foe,
      push,
      isOver: () => this.phase === 'over',
      draw: (amount) => this.drawCards(sideId, amount).cards,
      strike: (amount, options) => this.strike(self, foe, amount, options, push),
      checkDefeat: (side) => this.checkDefeat(side),
    };
  }

  /** Один удар: уклонение → щит → прочность → отражение. */
  strike(attacker, target, amount, { pierce = false, index = 0, hits = 1 } = {}, push) {
    if (this.phase === 'over') return;
    const base = { kind: 'hit', source: attacker.id, target: target.id, amount, index, hits, pierce };

    if (target.evade > 0) {
      target.evade -= 1;
      push({ ...base, evaded: true, blocked: 0, damage: 0, broke: false });
      return;
    }

    const blocked = pierce ? 0 : Math.min(target.shield, amount);
    target.shield -= blocked;
    const damage = Math.min(target.hp, amount - blocked);
    target.hp -= damage;
    this.track(target.id, damage);
    push({ ...base, evaded: false, blocked, damage, broke: blocked > 0 && target.shield === 0 });
    this.checkDefeat(target);

    if (this.phase !== 'over' && target.reflect > 0) {
      const back = target.reflect;
      const backBlocked = Math.min(attacker.shield, back);
      attacker.shield -= backBlocked;
      const backDamage = Math.min(attacker.hp, back - backBlocked);
      attacker.hp -= backDamage;
      this.track(attacker.id, backDamage);
      push({
        kind: 'reflect', source: target.id, target: attacker.id,
        amount: back, blocked: backBlocked, damage: backDamage,
      });
      this.checkDefeat(attacker);
    }
  }

  track(targetId, damage) {
    if (targetId === ENEMY) this.stats.damageDealt += damage;
    else this.stats.damageTaken += damage;
  }

  checkDefeat(side) {
    if (side.hp > 0 || this.phase === 'over') return;
    this.phase = 'over';
    this.winner = opponentOf(side.id);
  }
}
