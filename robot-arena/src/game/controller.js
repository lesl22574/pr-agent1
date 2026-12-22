/**
 * Дирижёр игры: связывает движок (core), 3D-сцену (scene) и интерфейс (ui).
 * Движок отдаёт события, а здесь они по очереди проигрываются с анимациями.
 */
import { Battle, PLAYER, ENEMY, opponentOf } from '../core/engine.js';
import { CARDS } from '../core/cards.js';
import { ROBOTS } from '../core/robots.js';
import { DIFFICULTIES } from '../core/config.js';
import { CARD_VFX, RESULT_VFX } from '../scene/vfx/cardEffects.js';
import { Hud } from '../ui/hud.js';
import { Hand } from '../ui/hand.js';
import { Floaters } from '../ui/floaters.js';
import { Menu, ResultScreen, HelpScreen } from '../ui/screens.js';
import { ICONS } from '../ui/icons.js';

const PREFS_KEY = 'arena:prefs';

function loadPrefs() {
  try {
    const prefs = JSON.parse(localStorage.getItem(PREFS_KEY)) ?? {};
    return {
      robot: ROBOTS[prefs.robot] ? prefs.robot : 'titan',
      difficulty: DIFFICULTIES[prefs.difficulty] ? prefs.difficulty : 'normal',
    };
  } catch {
    return { robot: 'titan', difficulty: 'normal' };
  }
}

export class GameController {
  constructor({ stage, world, sfx, root }) {
    this.stage = stage;
    this.world = world;
    this.sfx = sfx;
    this.prefs = loadPrefs();
    this.battle = null;
    this.locked = true;
    this.fast = false;
    this.session = 0;
    this.pending = 0;
    this.queue = Promise.resolve();

    this.hud = new Hud(root, { onEndTurn: () => this.endTurn(), onButton: (id) => this.button(id) });
    this.hand = new Hand(this.hud.handContainer, {
      onPlay: (uid) => this.playCard(uid),
      onHover: () => this.sfx.tick(),
      deckAnchor: this.hud.drawPile,
      discardAnchor: this.hud.discardPile,
    });
    this.floaters = new Floaters(root);
    this.menu = new Menu(root, {
      onSelect: (robot) => this.selectRobot(robot),
      onStart: () => this.startBattle(),
      onDifficulty: (difficulty) => this.setDifficulty(difficulty),
      onHelp: () => this.help.show(),
    });
    this.result = new ResultScreen(root, { onRematch: () => this.startBattle(), onMenu: () => this.showMenu() });
    this.help = new HelpScreen(root);
    this.hud.setSoundIcon(this.sfx.muted);

    stage.updaters.add(() => {
      const enemy = this.world.actors.enemy;
      if (enemy && !enemy.dead) this.hud.placeIntent(stage.project(enemy.top()));
    });
    window.addEventListener('keydown', (event) => this.key(event));
    // После клика мышью снимаем фокус с кнопки, чтобы Пробел снова заканчивал ход.
    window.addEventListener('click', (event) => event.detail > 0 && event.target.closest?.('button')?.blur());
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => this.sfx.unlock(), { capture: true });
  }

  savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs));
    } catch {
      /* без сохранения тоже можно играть */
    }
  }

  // ─── Меню ────────────────────────────────────────────────

  async showMenu() {
    await this.stopCurrent();
    this.battle = null;
    this.lock(true);
    this.result.hide();
    this.hud.show(false);
    this.hud.clear();
    this.hand.clear();
    this.floaters.clear();
    this.menu.update(this.prefs);
    this.menu.show();
    this.world.showcase(ROBOTS[this.prefs.robot]);
  }

  selectRobot(robot) {
    if (robot === this.prefs.robot) return;
    this.prefs.robot = robot;
    this.savePrefs();
    this.menu.update(this.prefs);
    this.world.showcase(ROBOTS[robot]);
    this.sfx.tick();
    this.sfx.shield();
  }

  setDifficulty(difficulty) {
    this.prefs.difficulty = difficulty;
    this.savePrefs();
    this.menu.update(this.prefs);
    this.sfx.tick();
  }

  // ─── Бой ─────────────────────────────────────────────────

  async startBattle() {
    this.sfx.unlock();
    await this.stopCurrent();
    const rivals = Object.keys(ROBOTS).filter((id) => id !== this.prefs.robot);
    const enemyRobot = rivals[Math.floor(Math.random() * rivals.length)];
    this.battle = new Battle({ playerRobot: this.prefs.robot, enemyRobot, difficulty: this.prefs.difficulty });

    this.menu.hide();
    this.result.hide();
    this.hud.clear();
    this.hand.clear();
    this.floaters.clear();
    const { player, enemy } = this.battle.sides;
    this.hud.setFighters({ player: player.robot, enemy: enemy.robot });
    this.hud.update(this.battle.snapshot());
    this.hud.setRound(1);
    this.hud.setEnergy(player.energy, player.maxEnergy);
    this.lock(true);
    this.hud.show(true);

    const battle = this.battle;
    this.run(async () => {
      await this.world.enterBattle({ player: player.robot, enemy: enemy.robot }, this.sfx);
      this.hud.banner(`Против вас — ${enemy.robot.name}`, 'enemy');
      await this.wait(0.9);
    });
    this.enqueue(battle.start());
  }

  playCard(uid) {
    if (this.locked || !this.battle) return;
    if (!this.battle.canPlay(PLAYER, uid)) {
      const element = this.hand.elementOf(uid);
      element?.animate(
        [{ translate: '0' }, { translate: '-8px 0' }, { translate: '8px 0' }, { translate: '0' }],
        { duration: 240 },
      );
      this.hud.nudgeEnergy();
      this.sfx.tick();
      return;
    }
    const events = this.battle.playCard(uid);
    this.sfx.card();
    this.hand.launch(uid);
    if (this.battle.phase === 'over') this.lock(true);
    else this.refreshControls();
    this.enqueue(events);
  }

  endTurn() {
    if (this.locked || this.battle?.phase !== PLAYER) return;
    this.lock(true);
    this.sfx.tick();
    this.enqueue(this.battle.endTurn());
  }

  refreshControls() {
    const player = this.battle.sides.player;
    this.hud.setEnergy(player.energy, player.maxEnergy);
    this.hand.setEnergy(player.energy);
    this.hand.setShield(player.shield);
    this.hud.setLocked(this.locked, this.hand.playable);
  }

  lock(locked) {
    this.locked = locked;
    this.hand.setLocked(locked);
    if (locked) this.hud.setLocked(true);
    else this.refreshControls();
  }

  // ─── Проигрывание событий ────────────────────────────────

  run(task) {
    const session = this.session;
    this.pending += 1;
    this.queue = this.queue
      .then(() => (session === this.session ? task() : undefined))
      .catch((error) => console.error(error))
      .finally(() => (this.pending -= 1));
  }

  enqueue(events) {
    const session = this.session;
    this.run(async () => {
      for (const event of events) {
        if (session !== this.session) return;
        await this.present(event);
      }
    });
  }

  /** Быстро доиграть текущие анимации (перед новым боем или меню). */
  async stopCurrent() {
    this.session += 1;
    if (!this.pending) return;
    this.stage.timeScale = 30;
    await this.queue;
    this.stage.timeScale = this.fast ? 1.9 : 1;
  }

  wait(seconds) {
    return this.stage.tweens.wait(seconds);
  }

  async present(event) {
    const { hud, hand, world } = this;
    switch (event.type) {
      case 'round':
        hud.setRound(event.round);
        break;

      case 'intent':
        hud.setIntent(event.intent, { weakened: event.weakened });
        if (event.weakened) this.floaters.spawn(this.stage.project(world.actors.enemy.top()), 'План ослаблен!', 'energy');
        break;

      case 'turn':
        hud.update(event.state);
        world.syncStatus(event.state);
        if (event.side === PLAYER) {
          hud.setEnergy(event.state.player.energy, event.state.player.maxEnergy);
          hud.banner('Ваш ход', 'player');
          this.sfx.turn();
        } else {
          hud.hideIntent();
          hud.banner('Ход соперника', 'enemy');
          await this.wait(1.15);
        }
        break;

      case 'draw':
        if (event.reshuffled) hud.log('Сброс перемешан в новую колоду');
        hud.update(event.state);
        hand.setEnergy(event.state.player.energy);
        this.sfx.card();
        await hand.add(event.cards);
        break;

      case 'ready':
        this.lock(false);
        break;

      case 'play':
        await this.presentPlay(event);
        break;

      case 'discard':
        if (event.side === PLAYER) hand.discardAll();
        hud.update(event.state);
        await this.wait(0.3);
        break;

      case 'gameOver':
        await this.finish(event.winner);
        break;
    }
  }

  async presentPlay({ side, card, results }) {
    const def = CARDS[card.id];
    const attacker = this.world.actors[side];
    const target = this.world.actors[opponentOf(side)];
    this.hud.log(`<b class="${side}">${attacker.robot.name}</b> — ${def.name}`);
    if (side === ENEMY) {
      this.sfx.card();
      await this.hud.showEnemyCard(card.id, (s) => this.wait(s));
    }

    const revealed = new Set();
    const ctx = {
      fx: this.world.fx,
      sfx: this.sfx,
      attacker,
      target,
      results,
      reveal: (result, point) => {
        if (revealed.has(result)) return;
        revealed.add(result);
        this.applyResult(result, point);
      },
    };
    await CARD_VFX[def.vfx]?.(ctx);
    // Всё, что основная анимация не показала сама (отражение, ЭМИ, отдача…).
    for (const result of results) {
      if (revealed.has(result)) continue;
      await RESULT_VFX[result.kind]?.(ctx, result);
      ctx.reveal(result);
    }
    await this.wait(0.15);
  }

  applyResult(result, point) {
    const { world, hud, floaters, sfx, stage } = this;
    const target = world.actors[result.target];
    const status = world.statuses[result.target];
    const at = () => stage.project(point ?? target.center());
    const head = () => stage.project(target.top());

    switch (result.kind) {
      case 'hit':
      case 'reflect':
        if (result.evaded) {
          floaters.spawn(head(), 'Уклонение!', 'evade');
          sfx.phase();
          break;
        }
        if (result.blocked > 0) {
          floaters.spawn(at(), `${ICONS.shield}${result.blocked}`, 'blocked');
          status.pulse(point);
          sfx.blocked();
        }
        if (result.broke) status.shatter();
        if (result.damage > 0) {
          const variant = result.kind === 'reflect' ? 'reflect' : 'damage';
          floaters.spawn(at(), `−${result.damage}`, variant, { big: result.damage >= 11 });
          target.hit(Math.min(1.3, 0.4 + result.damage / 16));
          stage.shake(Math.min(0.28, result.damage * 0.011));
          sfx.hit();
        }
        break;
      case 'selfDamage':
        floaters.spawn(head(), `−${result.amount}`, 'damage');
        target.hit(0.5);
        break;
      case 'shield':
        floaters.spawn(head(), `+${result.amount} щит`, 'shield');
        break;
      case 'heal':
        floaters.spawn(head(), result.amount ? `+${result.amount}` : 'Цел и невредим', 'heal');
        break;
      case 'drain':
        floaters.spawn(head(), '−1 энергия', 'energy');
        break;
      case 'reflectUp':
        floaters.spawn(head(), 'Зеркало!', 'reflect');
        break;
      case 'evadeUp':
        floaters.spawn(head(), 'Готов уклониться', 'evade');
        break;
      case 'draw':
        if (result.target === PLAYER && result.cards.length) {
          this.hand.add(result.cards).then(() => this.battle && !this.locked && this.refreshControls());
        }
        break;
    }
    hud.update(result.state);
    world.syncStatus(result.state);
  }

  async finish(winner) {
    const battle = this.battle;
    this.lock(true);
    this.hud.hideIntent();
    await this.world.destroy(opponentOf(winner), this.sfx);
    const won = winner === PLAYER;
    this.hud.banner(won ? 'Победа!' : 'Бой окончен', won ? 'player' : 'enemy');
    if (won) this.sfx.victory();
    else this.sfx.gentle();
    await this.world.actors[winner].victory();
    await this.wait(0.3);
    this.result.show({ won, enemyName: battle.sides.enemy.robot.name, rounds: battle.round, stats: battle.stats });
  }

  // ─── Кнопки и клавиатура ─────────────────────────────────

  button(id) {
    if (id === 'sound') {
      this.hud.setSoundIcon(this.sfx.toggle());
    } else if (id === 'speed') {
      this.fast = !this.fast;
      this.stage.timeScale = this.fast ? 1.9 : 1;
      this.hud.setSpeed(this.fast);
    } else if (id === 'help') {
      this.help.show();
    } else if (id === 'menu') {
      this.showMenu();
    }
    this.sfx.tick();
  }

  key(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === 'Escape' && this.help.open) return this.help.hide();
    if (event.code === 'KeyM') return this.button('sound');
    if (!this.battle || this.help.open) return;

    const digit = event.code.match(/^(?:Digit|Numpad)([1-9])$/)?.[1];
    if (digit) {
      const uid = this.hand.uidAt(Number(digit) - 1);
      if (uid) this.playCard(uid);
      return;
    }
    const onButton = event.target.closest?.('button');
    if (event.code === 'KeyE' || (!onButton && (event.code === 'Space' || event.code === 'Enter'))) {
      event.preventDefault();
      this.endTurn();
    }
  }
}
