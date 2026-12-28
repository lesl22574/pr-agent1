import { BALANCE } from './config/balance.js';
import { PRODUCTS } from './config/dishes.js';
import { STAGES } from './config/stages.js';
import { EventBus } from './core/events.js';
import { clearGame, loadGame, loadSettings, saveGame, saveSettings } from './core/storage.js';
import { Sound } from './audio/Sound.js';
import { Simulation } from './sim/Simulation.js';
import { plural } from './ui/dom.js';
import { TitleScreen } from './ui/TitleScreen.js';
import { Ui } from './ui/Ui.js';
import { HOME_VIEW, LAUNCH_VIEW, SCENIC_VIEW } from './world/CameraRig.js';
import { Input } from './world/Input.js';
import { Stage } from './world/Stage.js';
import { World } from './world/World.js';

const SPEEDS = [1, 2, 4];
const AUTOSAVE_SECONDS = 10;

/**
 * Соединяет части игры и превращает нажатия в действия:
 *   логика (sim) → события (bus) → мир (world), интерфейс (ui), звук (sound)
 */
export class Game {
  constructor(container) {
    this.settings = loadSettings();
    this.bus = new EventBus();

    const save = loadGame();
    this.sim = new Simulation({ bus: this.bus, state: save?.state });
    this.awaySeconds = save ? this.#catchUp(save.awaySeconds) : 0;

    this.stage = new Stage(container);
    this.stage.setQuality(this.settings.quality);
    this.world = new World({ stage: this.stage, sim: this.sim, bus: this.bus });
    this.sound = new Sound({ bus: this.bus, settings: this.settings });

    /** Выбранные семена. */
    this.seed = 'salad';
    this.speed = 1;
    this.started = false;
    this.photo = false;

    this.ui = new Ui(this);
    this.input = new Input({
      canvas: this.stage.canvas,
      rig: this.world.rig,
      pick: (x, y) => this.world.picker.pick(x, y),
      onTap: (target) => this.#tap(target),
      onPaint: (target) => this.#tend(target.id, true),
      onHover: (target) => this.#hover(target),
    });

    this.bus.on('order:done', () => this.#admireLaunch());

    this.#showTitle(Boolean(save));
    container.append(this.ui.el, this.title.el);
    this.#autosave();
  }

  /** Время, проведённое вне игры, тоже идёт на пользу ферме. */
  #catchUp(seconds) {
    const credited = Math.min(seconds, BALANCE.offlineSeconds);
    this.bus.quietly(() => this.sim.step(credited));
    return credited;
  }

  // ── Начало игры и режим любования ────────────────────────────────────

  #showTitle(hasSave) {
    const { sol, state } = this.sim;
    const progress = hasSave ? `Сол ${sol}, этап «${STAGES[state.stage].name}». Грядки ждут вас.` : null;
    this.title = new TitleScreen({ progress, onStart: () => this.start(), onRestart: () => this.restart() });
    this.ui.setHidden(true);
    this.ui.leavePhoto.hidden = true;
    this.world.rig.jumpTo(this.#fit(SCENIC_VIEW));
    this.world.rig.cinematic = true;
  }

  start() {
    this.started = true;
    this.sound.unlock();
    this.ui.setHidden(false);
    this.input.enabled = true;
    this.goHome(1.7);
    this.world.farmer.wave();
    if (this.awaySeconds > 90) {
      const minutes = Math.round(this.awaySeconds / 60);
      this.ui.toast(`С возвращением! Ферма работала без вас ${minutes} ${plural(minutes, 'минуту', 'минуты', 'минут')}.`, 'sun');
    }
  }

  /** У каждого вида есть поправка для узкого экрана: главное должно помещаться целиком. */
  #fit({ narrow, ...view }) {
    return this.stage.camera.aspect < 0.8 ? { ...view, ...narrow } : view;
  }

  goHome(speed) {
    const { rig } = this.world;
    rig.cinematic = false;
    rig.flyTo(this.#fit(HOME_VIEW), speed);
  }

  /** Первый старт ракеты показываем крупно, а потом возвращаем камеру на место. */
  #admireLaunch() {
    if (this.sim.state.ordersDone > 1 || this.photo) return;
    const { rig, tweens } = this.world;
    const before = { ...rig.goal };
    const { touches } = rig;
    this.ui.close();
    rig.flyTo(this.#fit(LAUNCH_VIEW), 2);
    tweens.add({ delay: 5.2, update: () => {}, done: () => rig.touches === touches && !this.photo && rig.flyTo(before, 2) });
  }

  setPhoto(on) {
    this.photo = on;
    this.ui.setHidden(on);
    this.input.enabled = !on;
    this.#hover(null);
    this.world.rig.cinematic = on;
    if (on) this.world.rig.flyTo({ ...this.#fit(SCENIC_VIEW), az: this.world.rig.goal.az }, 1.4);
    else this.goHome(2);
  }

  // ── Действия игрока ──────────────────────────────────────────────────

  #tap(target) {
    const { ui, world } = this;
    if (target.kind === 'bed') {
      this.#tend(target.id);
      return;
    }
    if (target.kind === 'plot' || target.kind === 'building') ui.openPlot(target.id);
    else if (target.kind === 'rocket') ui.toggle('orders');
    else if (target.kind === 'habitat') ui.toggle('store');
    else if (target.kind === 'rover') world.rover.greet();
    else if (ui.opened) ui.close();
    else world.walkTo(target.x, target.z);
  }

  #tend(bedId, painting = false) {
    const action = this.sim.bedAction(bedId);
    if (action === 'wait' || !action) {
      if (!painting) this.ui.overlay.pin(bedId);
      return;
    }
    if (this.world.tendBed(bedId, this.seed)) this.bus.emit('sound', { name: 'pick' });
  }

  /** Фермер обойдёт все грядки купола, которым что-то нужно. */
  tendDome(plotId) {
    for (const bedId of this.sim.bedsOf(plotId)) {
      if (this.sim.bedAction(bedId) !== 'wait') this.world.tendBed(bedId, this.seed);
    }
    this.ui.close();
  }

  #hover(target) {
    this.world.hovered = target;
    const active = target && !['ground', 'lake'].includes(target.kind);
    this.stage.canvas.style.cursor = active ? 'pointer' : '';
  }

  selectSeed(id) {
    this.seed = id;
    this.ui.seeds.update();
    this.ui.seeds.reveal(id);
  }

  sell(cropId, amount) {
    this.sim.sell(cropId, amount);
  }

  sellAll() {
    for (const id of Object.keys(PRODUCTS)) this.sim.sell(id, Infinity);
  }

  deliver(orderId) {
    this.sim.deliver(orderId);
  }

  build(plotId, type) {
    if (this.sim.build(plotId, type).ok) this.ui.close();
  }

  buyDecor(decorId) {
    this.sim.buyDecor(decorId);
  }

  learnRecipe(recipeId) {
    this.sim.learnRecipe(recipeId);
  }

  cook(dishId, times = 1) {
    this.sim.cook(dishId, times);
  }

  upgrade(plotId) {
    this.sim.upgrade(plotId);
  }

  toggleSpeed() {
    this.speed = SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length];
    this.ui.update();
  }

  // ── Настройки и сохранение ───────────────────────────────────────────

  changeSettings(patch) {
    Object.assign(this.settings, patch);
    saveSettings(this.settings);
    this.sound.applySettings();
    if (patch.quality) this.stage.setQuality(patch.quality);
    this.ui.update();
  }

  #autosave() {
    this.saveWait = AUTOSAVE_SECONDS;
    addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.hiddenAt = Date.now();
        this.save();
      } else if (this.started && this.hiddenAt) {
        this.#catchUp((Date.now() - this.hiddenAt) / 1000);
        this.hiddenAt = 0;
      }
      this.sound.setPaused(document.hidden);
    });
  }

  save() {
    if (this.started && !this.restarting) saveGame(this.sim.state);
  }

  restart() {
    this.restarting = true;
    clearGame();
    location.reload();
  }

  // ── Кадр ─────────────────────────────────────────────────────────────

  /** @param {number} dt секунды с прошлого кадра */
  tick(dt) {
    const time = dt * this.speed;
    if (this.started) {
      this.sim.step(time);
      this.saveWait -= dt;
      if (this.saveWait <= 0) {
        this.saveWait = AUTOSAVE_SECONDS;
        this.save();
      }
    }
    this.input.tick(dt);
    this.world.tick(time, dt);
    this.ui.tick(dt);
    this.sound.tick({ night: this.world.sky.night, dust: this.world.dust, rain: this.world.rain, life: this.world.life });
  }

  render(dt) {
    this.stage.render(dt);
  }
}
