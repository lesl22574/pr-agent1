import * as THREE from 'three';
import { Sound } from './audio/sound.js';
import { planTurn } from './game/ai.js';
import { CARDS } from './game/cards.js';
import { Battle } from './game/engine.js';
import { ROBOTS, ROBOT_IDS } from './game/robots.js';
import { SIDES, otherSide } from './game/rules.js';
import { createArena } from './scene/arena.js';
import { CARD_FX, reflectBack } from './scene/fx/cardFx.js';
import { Fx } from './scene/fx/particles.js';
import { RobotView } from './scene/robot/RobotView.js';
import { Stage } from './scene/stage.js';
import { clearTweens, wait } from './scene/tween.js';
import { Hud } from './ui/hud.js';
import { Popups } from './ui/popups.js';
import { Screens } from './ui/screens.js';

const SUPPORT_EVENTS = new Set(['shield', 'heal', 'reflectReady', 'dodgeReady']);

/**
 * Связывает логику боя, 3D-сцену и интерфейс.
 * Логика мгновенно меняет состояние и возвращает события, а приложение
 * по очереди проигрывает их анимациями.
 */
export class App {
  constructor({ canvas, ui }) {
    this.stage = new Stage(canvas);
    this.arena = createArena();
    this.stage.scene.add(this.arena.group);
    this.fx = new Fx(this.stage);
    this.sound = new Sound();
    this.views = {};
    this.battle = null;
    this.session = 0;
    this.queue = Promise.resolve();
    this.busy = false;
    this.plan = [];

    this.hud = new Hud(ui, {
      onPlay: (uid) => this.playCard(uid),
      onEndTurn: () => this.endTurn(),
      onHelp: () => this.screens.showHelp(),
      onToggleSound: () => this.toggleSound(),
      onMenu: () => this.showMenu(),
    });
    this.popups = new Popups(ui, this.stage);
    this.screens = new Screens(ui, {
      onSelect: (id) => this.#previewRobot(id),
      onStart: (id) => this.startBattle(id),
      onRematch: () => this.startBattle(this.playerId),
      onMenu: () => this.showMenu(),
      onToggleSound: () => this.toggleSound(),
    });
    this.hud.setSound(this.sound.muted);
    this.screens.setSound(this.sound.muted);

    this.stage.add((t) => {
      this.arena.update(t);
      for (const view of Object.values(this.views)) view.update(t);
      this.#trackIntent();
    });
    this.stage.onResize(() => this.#layout());
    window.addEventListener('keydown', (event) => this.#onKey(event));

    this.showMenu();
    this.stage.start();
  }

  // ─── Экраны ─────────────────────────────────────────────────
  showMenu() {
    this.#resetScene();
    this.battle = null;
    this.hud.hide();
    this.screens.showMenu();
    this.arena.setPadsVisible(false);
    this.#previewRobot(this.screens?.selected ?? ROBOT_IDS[0]);
    this.stage.setView('menu');
  }

  #previewRobot(id) {
    if (this.battle) return;
    this.views.player?.dispose();
    const view = new RobotView(ROBOTS[id], { side: 'player' });
    view.setHome(0, 0);
    this.stage.scene.add(view.root);
    this.views = { player: view };
    view.raiseArms(0.35).then(() => wait(0.25)).then(() => view.relax(0.5));
  }

  async startBattle(playerId) {
    this.sound.unlock();
    this.#resetScene();
    const session = this.session;
    const others = ROBOT_IDS.filter((id) => id !== playerId);
    const enemyId = others[Math.floor(Math.random() * others.length)];
    this.playerId = playerId;
    this.battle = new Battle({ playerId, enemyId });
    const events = this.battle.start();

    this.views = {
      player: new RobotView(ROBOTS[playerId], { side: 'player' }),
      enemy: new RobotView(ROBOTS[enemyId], { side: 'enemy', mirrored: true }),
    };
    for (const side of SIDES) {
      this.stage.scene.add(this.views[side].root);
      this.hud.setup(side, ROBOTS[this.battle.fighter(side).robotId]);
    }
    this.#layout();
    this.arena.setPadsVisible(true);
    this.screens.hideAll();
    this.hud.reset();
    this.hud.setTurn(1);
    this.hud.setEnergy(0);
    this.hud.setPiles(0, 0);
    this.hud.setActive(null);
    this.hud.show();
    this.#setBusy(true);

    await this.stage.setView('battle', { duration: 1.1 });
    if (session !== this.session) return;
    this.sound.play('shield');
    this.hud.banner(`${ROBOTS[playerId].name} против ${ROBOTS[enemyId].name}`, 'neutral');
    await Promise.all(SIDES.map((side) => this.views[side].raiseArms(0.4)));
    await wait(0.45);
    await Promise.all(SIDES.map((side) => this.views[side].relax(0.4)));
    if (session !== this.session) return;

    await this.#present(events);
    if (session !== this.session) return;
    this.#updateIntent();
    this.#setBusy(false);
  }

  toggleSound() {
    this.sound.unlock();
    const muted = this.sound.toggle();
    this.hud.setSound(muted);
    this.screens.setSound(muted);
  }

  // ─── Ход игрока ─────────────────────────────────────────────
  #acceptsInput() {
    return Boolean(this.battle) && !this.busy && !this.battle.over && this.battle.active === 'player';
  }

  playCard(uid) {
    if (!this.#acceptsInput() || !this.battle.canPlay('player', uid)) return;
    this.sound.unlock();
    const events = this.battle.play('player', uid);
    this.hud.flyCard(uid);
    this.sound.play('card');
    this.hud.setEnergy(events[0].energy);
    this.#syncPiles();
    if (this.battle.over) this.#setBusy(true);

    // Можно нажимать карты подряд — анимации выстроятся в очередь.
    const session = this.session;
    this.queue = this.queue.then(async () => {
      if (session !== this.session) return;
      await wait(0.22);
      await this.#present(events);
      if (session !== this.session) return;
      if (events.some((e) => e.type === 'drain')) this.#updateIntent();
      if (events.some((e) => e.type === 'over')) await this.#finish();
    });
  }

  async endTurn() {
    if (!this.#acceptsInput()) return;
    const session = this.session;
    this.#setBusy(true);
    await this.queue;
    if (session !== this.session || this.battle.over) return;

    this.hud.hideIntent();
    const plan = this.plan;
    await this.#present(this.battle.endTurn());
    for (const uid of plan) {
      if (session !== this.session || this.battle.over) break;
      if (!this.battle.canPlay('enemy', uid)) continue;
      const card = this.battle.fighter('enemy').hand.find((c) => c.uid === uid);
      this.sound.play('card');
      await this.hud.revealEnemyCard(card.id);
      await this.#present(this.battle.play('enemy', uid));
      await wait(0.15);
    }
    if (session !== this.session) return;
    if (this.battle.over) {
      await this.#finish();
      return;
    }
    await this.#present(this.battle.endTurn());
    if (session !== this.session) return;
    this.#updateIntent();
    this.#setBusy(false);
  }

  #setBusy(busy) {
    this.busy = busy;
    this.hud.setInteractive(!busy);
  }

  #syncPiles() {
    const player = this.battle.fighter('player');
    this.hud.setPiles(player.deck.length, player.discard.length);
  }

  // ─── Проигрывание событий ───────────────────────────────────
  async #present(events) {
    const session = this.session;
    for (let i = 0; i < events.length; i += 1) {
      if (session !== this.session) return;
      const event = events[i];
      if (event.type === 'card') {
        await this.#presentCard(event, events.slice(i + 1));
        return;
      }
      if (event.type === 'turnStart') await this.#presentTurnStart(event);
      if (event.type === 'discard') {
        this.views[event.side].setStatic(false);
        this.hud.update(event.side, { drain: 0 });
        if (event.side === 'player') {
          this.hud.discardHand();
          await wait(0.3);
        }
      }
    }
  }

  async #presentTurnStart({ side, turn, energy, drained }) {
    const view = this.views[side];
    view.setShield(0);
    view.setReflect(false);
    view.setDodge(false);
    view.setStatic(drained > 0);
    this.hud.update(side, { shield: 0, reflect: 0, dodge: false, drain: drained });
    this.hud.setActive(side);
    this.hud.setTurn(turn);
    this.sound.play('turn');
    this.hud.banner(side === 'player' ? 'Ваш ход' : 'Ход соперника', side);
    if (drained > 0) this.popups.show(view.above(3.3), `−${drained} энергии`, 'drain');
    if (side === 'player') {
      this.hud.setEnergy(energy);
      this.#syncPiles();
      this.hud.renderHand(this.battle.fighter('player').hand, { deal: true });
      this.sound.play('card');
    }
    await wait(side === 'player' ? 0.45 : 0.8);
  }

  async #presentCard({ side, card }, rest) {
    const session = this.session;
    const def = CARDS[card.id];
    const foe = otherSide(side);
    const hits = rest.filter((e) => e.type === 'hit');
    const dodged = rest.some((e) => e.type === 'dodged');
    const reflect = rest.find((e) => e.type === 'reflect');
    const ctx = {
      fx: this.fx,
      stage: this.stage,
      sound: this.sound,
      source: this.views[side],
      target: this.views[foe],
      hits,
      dodged,
    };

    if (dodged) {
      this.views[foe].setDodge(false);
      this.hud.update(foe, { dodge: false });
    }

    if (def.type === 'attack') {
      const applied = new Set();
      ctx.impact = (i) => {
        if (!hits[i] || applied.has(i) || session !== this.session) return;
        applied.add(i);
        this.#applyEvent(hits[i]);
        if (i === hits.length - 1) rest.filter((e) => e.type === 'drain').forEach((e) => this.#applyEvent(e));
      };
      await CARD_FX[def.fx](ctx);
      hits.forEach((_, i) => ctx.impact(i));
    } else {
      let applied = false;
      ctx.apply = () => {
        if (applied || session !== this.session) return;
        applied = true;
        rest.filter((e) => SUPPORT_EVENTS.has(e.type)).forEach((e) => this.#applyEvent(e));
      };
      await CARD_FX[def.fx](ctx);
      ctx.apply();
    }

    if (reflect && session === this.session) {
      await reflectBack({
        fx: this.fx,
        sound: this.sound,
        owner: this.views[reflect.from],
        attacker: this.views[reflect.to],
        event: reflect,
        apply: () => this.#applyEvent(reflect),
      });
    }
  }

  #applyEvent(event) {
    const side = event.target ?? event.to ?? event.side;
    const view = this.views[side];
    switch (event.type) {
      case 'hit':
        if (event.dodged) {
          if (event.index === 0) this.popups.show(view.above(2.4), 'Мимо!', 'miss');
          return;
        }
        this.#applyDamage(side, event);
        break;
      case 'reflect':
        this.views[event.from].setReflect(false);
        this.hud.update(event.from, { reflect: 0 });
        this.#applyDamage(side, event);
        break;
      case 'shield':
        this.hud.update(side, { shield: event.shieldAfter });
        view.setShield(event.shieldAfter);
        this.popups.show(view.above(2.3), `+${event.amount} щит`, 'shield');
        break;
      case 'heal':
        this.hud.update(side, { hp: event.hpAfter });
        this.popups.show(view.above(2.7), `+${event.amount}`, 'heal');
        break;
      case 'reflectReady':
        this.hud.update(side, { reflect: event.amount });
        view.setReflect(true);
        break;
      case 'dodgeReady':
        this.hud.update(side, { dodge: true });
        view.setDodge(true);
        this.popups.show(view.above(3.5), 'Уклонение', 'miss');
        break;
      case 'drain':
        this.hud.update(side, { drain: event.total });
        view.setStatic(true);
        this.popups.show(view.above(1.35), `−${event.amount} энергия`, 'drain');
        break;
      default:
        break;
    }
  }

  #applyDamage(side, { absorbed, hpLoss, hpAfter, shieldAfter }) {
    const view = this.views[side];
    const point = view.chest();
    if (absorbed > 0) {
      this.popups.show(point.clone().add(new THREE.Vector3(0, 0.75, 0)), `−${absorbed} щит`, 'block');
      view.setShield(shieldAfter, { broken: shieldAfter === 0 });
      if (shieldAfter === 0) this.fx.shatter(view.root.position.clone().add(new THREE.Vector3(0, 1.75, 0)), view.robot.palette.glow);
    }
    if (hpLoss > 0) {
      this.popups.show(point, `−${hpLoss}`, 'hit');
      view.hit(Math.min(1.3, 0.55 + hpLoss / 16));
    }
    this.hud.update(side, { hp: hpAfter, shield: shieldAfter });
  }

  async #finish() {
    const session = this.session;
    this.#setBusy(true);
    this.hud.hideIntent();
    const { winner } = this.battle;
    const winnerView = this.views[winner];
    const loserView = this.views[otherSide(winner)];

    this.sound.play('explosion');
    this.fx.explosion(loserView.chest(), 0xffa040, 1.4);
    loserView.powerDown();
    this.fx.smolder(() => loserView.chest(), 6);
    await wait(0.9);
    if (session !== this.session) return;

    this.sound.play(winner === 'player' ? 'win' : 'lose');
    this.fx.confetti(winnerView.root.position);
    winnerView.victory();
    await wait(1.8);
    if (session !== this.session) return;

    this.screens.showResult({
      victory: winner === 'player',
      winner: ROBOTS[this.battle.fighter(winner).robotId].name,
      turns: this.battle.turn,
    });
  }

  // ─── Намерение соперника ────────────────────────────────────
  #updateIntent() {
    if (!this.battle || this.battle.over) {
      this.hud.hideIntent();
      return;
    }
    this.plan = planTurn(this.battle, 'enemy');
    const hand = this.battle.fighter('enemy').hand;
    this.hud.setIntent(this.plan.map((uid) => hand.find((c) => c.uid === uid)));
  }

  #trackIntent() {
    const view = this.views.enemy;
    if (!view) return;
    const anchor = view.home.clone();
    anchor.y = 3.75;
    this.hud.positionIntent(this.stage.project(anchor));
  }

  // ─── Прочее ─────────────────────────────────────────────────
  #layout() {
    const x = this.stage.separation;
    this.arena?.setSeparation(x);
    if (!this.views?.enemy) return;
    this.views.player.setHome(-x, Math.PI / 2 - 0.5);
    this.views.enemy.setHome(x, -Math.PI / 2 + 0.5);
  }

  #resetScene() {
    this.session += 1;
    clearTweens();
    this.fx.clear();
    this.popups.clear();
    for (const view of Object.values(this.views)) view.dispose();
    this.views = {};
    this.queue = Promise.resolve();
    this.busy = false;
    this.plan = [];
    this.stage.shakeAmount = 0;
    this.hud.reset();
  }

  #onKey(event) {
    if (event.repeat) return;
    if (event.key === 'Escape') {
      this.screens.hideHelp();
      return;
    }
    const helpOpen = !this.screens.help.classList.contains('is-hidden');
    if (!this.battle || helpOpen) return;
    if (event.code === 'Space' && !event.target.closest?.('button')) {
      event.preventDefault();
      this.endTurn();
      return;
    }
    const index = Number(event.key) - 1;
    if (Number.isInteger(index) && index >= 0 && index < 9) this.hud.playByIndex(index);
  }
}
