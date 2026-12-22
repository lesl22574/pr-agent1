import { CARDS } from './cards.js';
import { ROBOTS } from './robots.js';
import { RULES, SIDES, otherSide } from './rules.js';
import { createRng, shuffle } from './random.js';

/**
 * Чистая логика боя без графики.
 * Каждое действие возвращает список событий — слой отображения проигрывает их
 * по порядку (3D-эффекты, цифры, полоски прочности).
 */
export class Battle {
  constructor({ playerId, enemyId, seed = Date.now() }) {
    this.rng = createRng(seed);
    this.nextUid = 1;
    this.turn = 1;
    this.active = 'player';
    this.winner = null;
    this.fighters = {
      player: this.#createFighter('player', playerId),
      enemy: this.#createFighter('enemy', enemyId),
    };
  }

  get over() {
    return this.winner !== null;
  }

  fighter(side) {
    return this.fighters[side];
  }

  /** Раздаёт стартовые руки и начинает первый ход игрока. */
  start() {
    const events = [];
    for (const side of SIDES) this.#drawHand(side, events);
    this.#startTurn(this.active, events);
    return events;
  }

  /** Сколько энергии будет у стороны в её ближайший (или текущий) ход. */
  energyFor(side) {
    const fighter = this.fighters[side];
    return side === this.active ? fighter.energy : Math.max(0, RULES.energyPerTurn - fighter.drain);
  }

  canPlay(side, uid) {
    if (this.over || side !== this.active) return false;
    const fighter = this.fighters[side];
    const card = fighter.hand.find((c) => c.uid === uid);
    return Boolean(card) && CARDS[card.id].cost <= fighter.energy;
  }

  play(side, uid) {
    if (!this.canPlay(side, uid)) return [];
    const fighter = this.fighters[side];
    const foe = this.fighters[otherSide(side)];
    const index = fighter.hand.findIndex((c) => c.uid === uid);
    const [card] = fighter.hand.splice(index, 1);
    const def = CARDS[card.id];

    fighter.energy -= def.cost;
    fighter.discard.push(card);

    const events = [{ type: 'card', side, card: { ...card }, energy: fighter.energy }];

    // Уклонение отменяет всю следующую атакующую карту целиком.
    const attacks = def.effects.some((e) => e.kind === 'damage');
    let dodged = false;
    if (attacks && foe.dodge) {
      foe.dodge = false;
      dodged = true;
      events.push({ type: 'dodged', side: foe.side });
    }

    for (const effect of def.effects) {
      this.#applyEffect(effect, fighter, foe, dodged, events);
    }

    // Зеркальный щит срабатывает один раз после атакующей карты.
    if (attacks && !dodged && foe.reflect > 0 && foe.hp > 0) {
      const amount = foe.reflect;
      foe.reflect = 0;
      const result = damageFighter(fighter, amount);
      events.push({ type: 'reflect', from: foe.side, to: side, amount, ...result });
    }

    this.#checkWinner(side, events);
    return events;
  }

  /** Завершает текущий ход: сброс руки, добор новой и передача хода. */
  endTurn() {
    if (this.over) return [];
    const events = [];
    const side = this.active;
    const fighter = this.fighters[side];

    events.push({ type: 'discard', side, cards: fighter.hand.map((c) => ({ ...c })) });
    fighter.discard.push(...fighter.hand);
    fighter.hand = [];
    this.#drawHand(side, events);

    this.active = otherSide(side);
    if (this.active === 'player') this.turn += 1;
    this.#startTurn(this.active, events);
    return events;
  }

  #createFighter(side, robotId) {
    const robot = ROBOTS[robotId];
    if (!robot) throw new Error(`Неизвестный робот: ${robotId}`);
    const deck = [];
    for (const [id, count] of Object.entries(robot.deck)) {
      for (let i = 0; i < count; i += 1) deck.push({ uid: this.nextUid++, id });
    }
    return {
      side,
      robotId,
      name: robot.name,
      hp: robot.hp,
      maxHp: robot.hp,
      shield: 0,
      reflect: 0,
      dodge: false,
      drain: 0,
      energy: 0,
      deck: shuffle(deck, this.rng),
      hand: [],
      discard: [],
    };
  }

  #drawHand(side, events) {
    const fighter = this.fighters[side];
    const drawn = [];
    while (fighter.hand.length < RULES.handSize) {
      if (fighter.deck.length === 0) {
        if (fighter.discard.length === 0) break;
        fighter.deck = shuffle(fighter.discard, this.rng);
        fighter.discard = [];
      }
      const card = fighter.deck.pop();
      fighter.hand.push(card);
      drawn.push({ ...card });
    }
    events.push({ type: 'draw', side, cards: drawn });
  }

  #startTurn(side, events) {
    const fighter = this.fighters[side];
    // Щиты и защитные режимы действуют до начала следующего хода владельца.
    fighter.shield = 0;
    fighter.reflect = 0;
    fighter.dodge = false;
    const opening = this.turn === 1 && side === 'player';
    const base = opening ? RULES.openingEnergy : RULES.energyPerTurn;
    const drained = Math.min(fighter.drain, base);
    fighter.energy = base - drained;
    fighter.drain = 0;
    events.push({ type: 'turnStart', side, turn: this.turn, energy: fighter.energy, drained });
  }

  #applyEffect(effect, fighter, foe, dodged, events) {
    switch (effect.kind) {
      case 'damage': {
        const hits = effect.hits ?? 1;
        for (let i = 0; i < hits; i += 1) {
          if (foe.hp <= 0) break;
          const result = dodged
            ? { absorbed: 0, hpLoss: 0, hpAfter: foe.hp, shieldAfter: foe.shield }
            : damageFighter(foe, effect.amount, effect);
          events.push({ type: 'hit', source: fighter.side, target: foe.side, amount: effect.amount, index: i, dodged, ...result });
        }
        break;
      }
      case 'shield': {
        const before = fighter.shield;
        fighter.shield = Math.min(RULES.maxShield, fighter.shield + effect.amount);
        events.push({ type: 'shield', side: fighter.side, amount: fighter.shield - before, shieldAfter: fighter.shield });
        break;
      }
      case 'heal': {
        const before = fighter.hp;
        fighter.hp = Math.min(fighter.maxHp, fighter.hp + effect.amount);
        events.push({ type: 'heal', side: fighter.side, amount: fighter.hp - before, hpAfter: fighter.hp });
        break;
      }
      case 'reflect': {
        fighter.reflect += effect.amount;
        events.push({ type: 'reflectReady', side: fighter.side, amount: fighter.reflect });
        break;
      }
      case 'dodge': {
        fighter.dodge = true;
        events.push({ type: 'dodgeReady', side: fighter.side });
        break;
      }
      case 'drain': {
        if (dodged || foe.hp <= 0) break;
        foe.drain += effect.amount;
        events.push({ type: 'drain', target: foe.side, amount: effect.amount, total: foe.drain });
        break;
      }
      default:
        throw new Error(`Неизвестный эффект: ${effect.kind}`);
    }
  }

  #checkWinner(actingSide, events) {
    const foe = this.fighters[otherSide(actingSide)];
    const self = this.fighters[actingSide];
    if (foe.hp <= 0) this.winner = actingSide;
    else if (self.hp <= 0) this.winner = foe.side;
    if (this.winner) events.push({ type: 'over', winner: this.winner });
  }
}

/** Наносит урон с учётом щита. `shieldBreak` ускоряет таяние щита. */
export function damageFighter(fighter, amount, { pierce = false, shieldBreak = 1 } = {}) {
  let absorbed = 0;
  let remaining = amount;
  if (!pierce && fighter.shield > 0) {
    absorbed = Math.min(fighter.shield, amount * shieldBreak);
    fighter.shield -= absorbed;
    remaining = amount - Math.ceil(absorbed / shieldBreak);
  }
  const hpLoss = Math.min(fighter.hp, Math.max(0, remaining));
  fighter.hp -= hpLoss;
  return { absorbed, hpLoss, hpAfter: fighter.hp, shieldAfter: fighter.shield };
}
