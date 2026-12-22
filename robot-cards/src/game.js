import { Sound } from './audio/sound.js';
import { RULES } from './config.js';
import { Battle } from './core/battle.js';
import { createRng, sample } from './core/rng.js';
import { ARENAS } from './data/arenas.js';
import { CAMPAIGN, PLAYER, REWARDS } from './data/campaign.js';
import { ROBOTS } from './data/robots.js';
import { Toolkit } from './fx/toolkit.js';
import { Presenter } from './presenter.js';
import { loadProgress, saveProgress } from './progress.js';
import { Duelist } from './robots/duelist.js';
import { Environment } from './scene/environment.js';
import { Stage } from './scene/stage.js';
import { preloadCardArt } from './ui/cardArt.js';
import { h, reducedMotion } from './ui/dom.js';
import { Hud } from './ui/hud.js';
import { icon } from './ui/icons.js';
import { Screens } from './ui/screens.js';
import { createTooltip } from './ui/tooltip.js';

/**
 * Ход игры: заставка → бои по порядку → награды → итог.
 *
 * Здесь соединяются все части: правила (core), арена и роботы (scene, robots),
 * эффекты (fx) и интерфейс (ui).
 *
 * options: seed — зерно случайности, fight — с какого боя начать,
 * quality — ступень графики (без неё подбирается сама).
 */
export class Game {
  constructor(root, { seed, fight, quality } = {}) {
    this.seed = seed;
    this.firstFight = fight;
    this.rng = createRng(seed);

    this.stage = new Stage(root.querySelector('#scene'), { quality });
    this.stage.rig.calm = reducedMotion();
    this.environment = new Environment(this.stage.scene, this.stage.renderer);
    this.stage.onUpdate((dt, time) => this.environment.update(dt, time));
    this.stage.onQuality(({ shadows }) => this.environment.setShadows(shadows));
    this.sound = new Sound();
    this.fx = new Toolkit(this.stage, (name) => this.sound.play(name));

    this.screens = new Screens();
    this.hud = new Hud({
      stage: this.stage,
      tools: this.#buildTools(),
      onPlay: (card) => this.#playCard(card),
      onEndTurn: () => this.#endTurn(),
      onRefuse: () => this.sound.play('refuse'),
    });
    root.append(this.hud.element, this.screens.element);
    createTooltip(root);

    this.duelists = {};
    this.presenter = new Presenter({
      stage: this.stage,
      environment: this.environment,
      fx: this.fx,
      hud: this.hud,
      duelists: this.duelists,
    });

    // Браузер разрешает звук после первого действия игрока. Для мыши, касания
    // и клавиш таким действием считаются разные события, поэтому слушаем все.
    for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) {
      window.addEventListener(type, () => this.sound.unlock(), { capture: true });
    }
    root.addEventListener('click', (event) => event.target.closest('.button, .tool') && this.sound.play('click'));
    window.addEventListener('keydown', (event) => this.#onKey(event));
  }

  async run() {
    this.#putRobot('player', PLAYER.robot);
    this.environment.apply(ARENAS[CAMPAIGN[0].arena]);
    this.stage.start();
    await Promise.all([preloadCardArt(), document.fonts.ready]);

    if (this.firstFight) {
      const fight = Math.min(CAMPAIGN.length, Math.max(1, Math.trunc(this.firstFight))) - 1;
      await this.#campaign({ fight, deck: [...PLAYER.deck] });
    }
    for (;;) await this.#campaign(await this.#title());
  }

  // ─── Кампания ─────────────────────────────────────────────────────────────

  async #title() {
    this.hud.show(false);
    this.#putRobot('opponent', null);
    this.#putRobot('player', PLAYER.robot);
    this.environment.apply(ARENAS[CAMPAIGN[0].arena], 1.2);
    this.environment.setActiveSide(null);
    this.stage.rig.moveTo('title', 1.6);

    const saved = loadProgress();
    const choice = await this.screens.title({ cards: ['shield', 'rockets', 'laser'], savedFight: saved && saved.fight + 1 });
    return choice === 'continue' ? saved : { fight: 0, deck: [...PLAYER.deck] };
  }

  async #campaign({ fight, deck }) {
    while (fight < CAMPAIGN.length) {
      saveProgress({ fight, deck });
      const winner = await this.#fight(fight, deck);

      if (winner !== 'player') {
        const choice = await this.screens.defeat({ opponent: ROBOTS[CAMPAIGN[fight].robot].name });
        if (choice === 'title') return;
        continue;
      }

      fight += 1;
      if (fight < CAMPAIGN.length) {
        const card = await this.screens.reward({
          cards: sample(REWARDS, RULES.rewardChoices, this.rng),
          next: ROBOTS[CAMPAIGN[fight].robot].name,
        });
        if (card) {
          this.sound.play('reward');
          deck = [...deck, card];
        }
      }
    }
    saveProgress(null);
    await this.screens.victory({ rounds: this.battle.round, deck: deck.length });
  }

  // ─── Один бой ─────────────────────────────────────────────────────────────

  async #fight(index, deck) {
    const { robot, arena, ...opponent } = CAMPAIGN[index];
    const { hud, stage, fx } = this;
    this.battle = new Battle({
      player: { ...PLAYER, deck },
      opponent,
      seed: this.seed === undefined ? undefined : this.seed + index,
    });

    this.environment.apply(ARENAS[arena], 1.4);
    this.environment.setActiveSide(null);
    this.#putRobot('player', PLAYER.robot);
    this.#putRobot('opponent', robot);
    hud.prepare({ battle: this.battle, duelists: this.duelists, number: index + 1, total: CAMPAIGN.length, arena: ARENAS[arena] });
    hud.show(true);
    stage.rig.moveTo('battle', 1.5);

    const spec = ROBOTS[robot];
    const arrival = this.duelists.opponent.arrive({ delay: 0.75 });
    await fx.wait(1.15);
    await Promise.all([arrival, hud.showBanner(spec.name, { side: 'opponent', note: spec.about, ms: 1300 })]);

    const finished = new Promise((resolve) => {
      this.finishFight = resolve;
    });
    this.presenter.play(this.battle.start());
    if (index === 0) this.#firstSteps();
    return finished;
  }

  #playCard(card) {
    const events = this.battle.play(card.uid);
    this.sound.play('play');
    this.hud.hideHint();
    this.hud.refresh();
    this.#show(events);
  }

  #endTurn() {
    if (this.hud.phase !== 'player') return;
    this.hud.hideHint();
    this.hud.setPhase('opponent');
    this.#show(this.battle.endTurn());
  }

  /** Показывает события; если бой закончился, сообщает победителя. */
  async #show(events) {
    const { battle } = this;
    if (battle.winner) this.hud.setPhase('opponent');
    await this.presenter.play(events);
    const ended = events.some((event) => event.type === 'finish');
    if (!ended) return;
    this.hud.show(false);
    this.finishFight(battle.winner);
  }

  /** Подсказки первого хода: появляются один раз и не мешают играть. */
  async #firstSteps() {
    const { battle, hud } = this;
    const until = async (ready) => {
      while (!ready() && !battle.winner && battle === this.battle) await this.fx.wait(0.2);
    };
    await until(() => hud.phase === 'player');
    if (battle === this.battle) hud.hint('Нажмите на карту, чтобы сыграть её', 0);
    await until(() => battle.player.energy === 0 && !this.presenter.busy);
    if (battle === this.battle && battle.round === 1 && hud.phase === 'player') hud.hint('Энергия закончилась — завершите ход', 0);
  }

  // ─── Вспомогательное ──────────────────────────────────────────────────────

  /** Ставит робота на арену вместо прежнего. Без id место остаётся пустым. */
  #putRobot(side, id) {
    this.duelists[side]?.dispose();
    this.duelists[side] = id ? new Duelist(side, ROBOTS[id], this.fx) : null;
  }

  #buildTools() {
    const sound = h('button', { class: 'tool', type: 'button', 'aria-label': 'Звук' });
    const showSound = () => {
      sound.replaceChildren(icon(this.sound.muted ? 'soundOff' : 'soundOn'));
      sound.setAttribute('aria-pressed', String(!this.sound.muted));
    };
    sound.addEventListener('click', () => {
      this.sound.setMuted(!this.sound.muted);
      showSound();
    });
    showSound();
    const help = h('button', { class: 'tool', type: 'button', 'aria-label': 'Как играть', onclick: () => this.screens.openHelp() }, icon('help'));
    return h('div', { class: 'tools' }, help, sound);
  }

  #onKey(event) {
    if (this.hud.phase !== 'player' || this.screens.help.open || event.ctrlKey || event.metaKey || event.altKey) return;
    // Физические клавиши: одинаково работает в русской и латинской раскладке.
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
    if (digit) this.hud.hand.playIndex(Number(digit[1]) - 1);
    else if (event.code === 'KeyE') this.#endTurn();
  }
}

