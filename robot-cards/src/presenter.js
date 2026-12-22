import { STATUSES } from './data/statuses.js';
import { CARD_EFFECTS } from './fx/index.js';

const other = (side) => (side === 'player' ? 'opponent' : 'player');
const isShot = ({ type }) => type === 'hit' || type === 'miss';

/** Пауза между числами, если карта делает несколько вещей сразу. */
const STEP = 0.2;

/**
 * Режиссёр боя: берёт события из core/battle.js и превращает их в движения
 * роботов, трёхмерные эффекты, звуки и числа на экране.
 *
 * Правила боя здесь не считаются: всё, что нужно показать, уже есть в событиях.
 */
export class Presenter {
  #queue = Promise.resolve();
  #pending = 0;

  constructor({ stage, environment, fx, hud, duelists }) {
    this.stage = stage;
    this.environment = environment;
    this.fx = fx;
    this.hud = hud;
    this.duelists = duelists;
  }

  /** Есть ли ещё не показанные события. */
  get busy() {
    return this.#pending > 0;
  }

  /** Ставит события в очередь. Промис завершится, когда они будут показаны. */
  play(events) {
    this.#pending += 1;
    this.#queue = this.#queue.then(async () => {
      for (const event of events) await this[`_${event.type}`]?.(event);
      this.#pending -= 1;
    });
    return this.#queue;
  }

  /** Приводит панели и защиту роботов к снимку состояния. */
  sync(state) {
    this.hud.sync(state);
    for (const side of ['player', 'opponent']) this.duelists[side].auras.sync(state[side]);
  }

  // ─── События боя ──────────────────────────────────────────────────────────

  async _turn({ side, round, state }) {
    this.environment.setActiveSide(side);
    this.sync(state);
    this.fx.sound(side === 'player' ? 'turn' : 'turnOpponent');
    await this.hud.announceTurn(side, round);
  }

  async _expire({ state }) {
    this.sync(state);
    await this.fx.wait(0.12);
  }

  async _burn({ side, dealt, state }) {
    this.duelists[side].burn();
    this.fx.sound('burn');
    this.hud.float(side, 'burn', `−${dealt}`);
    this.sync(state);
    await this.fx.wait(0.55);
  }

  async _plan({ cards }) {
    this.hud.setPlan(cards);
    await this.fx.wait(0.1);
  }

  async _draw({ cards }) {
    await this.hud.deal(cards);
    this.hud.startTurn();
  }

  async _turnEnd({ side, state }) {
    this.sync(state);
    if (side === 'player') await this.hud.discardHand();
    else this.hud.setPlan([]);
  }

  async _finish({ winner }) {
    const loser = this.duelists[other(winner)];
    this.environment.setActiveSide(null);
    this.hud.setPlan([]);
    this.hud.setPhase('idle');
    this.stage.rig.focus(loser.side, 1);
    this.fx.sound('powerdown');
    await loser.powerDown();
    await this.fx.wait(0.35);
    this.stage.rig.moveTo(winner === 'player' ? 'victory' : 'defeat', 1.5);
    await this.fx.wait(0.75);
    this.fx.sound(winner === 'player' ? 'win' : 'lose');
    await this.duelists[winner].celebrate({ confetti: winner === 'player' });
  }

  /**
   * Розыгрыш карты: эффект сообщает о каждом долетевшем снаряде через land(),
   * и в этот момент показываются результаты из события.
   */
  async _card({ side, card, status, results, state }) {
    const actor = this.duelists[side];
    const foe = this.duelists[other(side)];
    const { rig } = this.stage;

    if (side === 'opponent') await this.hud.showOpponentCard(card, status);
    rig.focus(side, 0.7);

    const shots = results.filter(isShot).map((result) => ({
      missed: result.type === 'miss',
      blocked: result.blocked > 0,
      target(spread = 0) {
        this.point = foe.targetPoint({ missed: this.missed, blocked: this.blocked, spread });
        return this.point;
      },
    }));

    const queue = results.map((result, order) => ({ ...result, order }));
    const shown = [];
    let applied = -1;
    let nextShot = 0;

    /** Показывает всё, что произошло до следующего попадания. */
    const land = () => {
      const batch = [];
      while (queue.length > 0 && !(isShot(queue[0]) && batch.some(isShot))) batch.push(queue.shift());
      const shot = shots[nextShot];
      if (batch.some(isShot)) {
        nextShot += 1;
        rig.focus(foe.side, 0.7);
      }
      const visible = batch.filter(({ type, amount }) => type !== 'status' || amount > 0);
      visible.forEach((result, i) => {
        shown.push(
          this.fx.wait(i * STEP).then(() => {
            // Быстрые попадания могут обогнать друг друга: старый снимок не затирает новый.
            if (result.order > applied) {
              applied = result.order;
              this.sync(result.state);
            }
            return this.#show(result, { actor, foe, point: shot?.point });
          }),
        );
      });
    };

    try {
      await CARD_EFFECTS[card.fx]({ fx: this.fx, actor, foe, shots, land });
    } catch (error) {
      // Опечатка в эффекте не останавливает бой: результаты карты всё равно покажутся.
      console.error(`Эффект «${card.fx}» карты «${card.name}» прервался:`, error);
      actor.rest();
    }
    while (queue.length > 0) land();
    await Promise.all(shown);
    this.sync(state);
    rig.focus(null);
    if (side === 'opponent') this.hud.hideOpponentCard();
  }

  /** Один результат карты: реакция робота, число и звук. */
  async #show(result, { actor, foe, point }) {
    const { fx, hud } = this;

    switch (result.type) {
      case 'hit':
        foe.takeHit(result, point ?? foe.targetPoint());
        this.#showDamage(foe.side, result);
        break;

      case 'miss':
        hud.float(foe.side, 'info', 'Мимо!');
        fx.sound('whoosh');
        await foe.dodge();
        break;

      case 'reflect': {
        // Зеркало возвращает часть удара тонким лучом.
        const from = foe.auras.surface();
        const to = actor.targetPoint({ blocked: result.blocked > 0 });
        fx.sound('mirror');
        fx.beam(from, to, { color: '#a9ffe9', radius: 0.07, seconds: 0.25 });
        fx.light(to, '#a9ffe9', 9, 0.3);
        actor.takeHit(result, to);
        this.#showDamage(actor.side, result);
        break;
      }

      case 'shield':
        hud.float(actor.side, 'shield', `+${result.amount}`);
        break;

      case 'heal':
        actor.heal();
        hud.float(actor.side, 'heal', `+${result.amount}`);
        break;

      case 'status': {
        const { name, good } = STATUSES[result.status];
        hud.float(result.side, good ? 'good' : 'bad', `${name} ${result.amount}`);
        break;
      }

      case 'draw':
        if (result.side === 'player') await hud.deal(result.cards);
        break;
    }
  }

  #showDamage(side, { blocked, dealt }) {
    if (blocked > 0) {
      this.fx.sound('block');
      this.hud.float(side, 'block', `${blocked}`);
    }
    if (dealt > 0) {
      this.fx.sound('hit');
      this.hud.float(side, 'damage', `−${dealt}`, { size: Math.min(1.7, 0.95 + dealt * 0.035) });
    } else if (blocked === 0) {
      this.hud.float(side, 'info', '0');
    }
  }
}

