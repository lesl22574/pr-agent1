import '@fontsource-variable/onest/index.css';
import '@fontsource-variable/unbounded/index.css';
import './style.css';

import { CROPS, CROP_IDS } from '../config/crops.js';
import { STAGES } from '../config/stages.js';
import { h, setText } from './dom.js';
import { icon } from './icons.js';
import { Overlay } from './Overlay.js';
import { DecorPanel, MenuPanel, OrdersPanel, PlotPanel, StagesPanel, StorePanel } from './panels.js';
import { DECOR } from '../config/decor.js';
import { DISHES, RECIPES } from '../config/dishes.js';
import { QuestCard } from './QuestCard.js';
import { SeedBar } from './SeedBar.js';
import { renderThumbnails } from './thumbnails.js';
import { TopBar } from './TopBar.js';

/** Как часто обновлять числа и кнопки, секунды. */
const REFRESH = 0.2;

/** Интерфейс целиком: собирает части, слушает события логики и горячие клавиши. */
export class Ui {
  constructor(game) {
    this.game = game;
    this.thumbs = renderThumbnails();
    this.isHidden = false;
    this.wait = 0;

    this.top = new TopBar(game, this);
    this.quest = new QuestCard(game);
    this.seeds = new SeedBar(game, this);
    this.overlay = new Overlay(game, this);
    this.panels = {
      orders: new OrdersPanel(game, this),
      store: new StorePanel(game, this),
      decor: new DecorPanel(game, this),
      plot: new PlotPanel(game, this),
      stages: new StagesPanel(game, this),
      menu: new MenuPanel(game, this),
    };
    this.opened = null;

    this.ordersButton = this.#sideButton('orders', 'Заказы');
    this.storeButton = this.#sideButton('store', 'Склад');
    this.decorButton = this.#sideButton('decor', 'Декор');
    this.slot = h('div.panel-slot');
    this.leavePhoto = h('button.photo-exit.facet', { onclick: () => game.setPhoto(false), hidden: true }, 'Вернуться к ферме');
    this.hud = h(
      'div.hud',
      {},
      this.top.el,
      this.quest.el,
      h('nav.side', { 'aria-label': 'Хозяйство' }, this.ordersButton.el, this.storeButton.el, this.decorButton.el),
      this.seeds.el,
      this.slot,
    );
    this.el = h('div.ui', {}, this.overlay.elements, this.hud, this.leavePhoto);

    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      game.bus.emit('sound', { name: 'click' });
      if (e.detail > 0) button.blur(); // после мыши пробел снова управляет скоростью, а не кнопкой
    });
    addEventListener('keydown', (e) => this.#hotkey(e));
    this.#listen();
    this.update();
  }

  #sideButton(name, label) {
    const badge = h('span.badge', { hidden: true });
    const el = h('button.facet.side-button', { onclick: () => this.toggle(name) }, h('span.side-icon', { html: icon(name) }), h('span', {}, label), badge);
    return { el, badge };
  }

  // ── Панели ───────────────────────────────────────────────────────────

  open(name) {
    this.close();
    this.opened = name;
    const panel = this.panels[name];
    panel.open();
    this.slot.append(panel.el);
    this.hud.dataset.panel = name;
  }

  close() {
    if (!this.opened) return;
    this.panels[this.opened].el.remove();
    this.opened = null;
    delete this.hud.dataset.panel;
  }

  toggle(name) {
    if (this.opened === name) this.close();
    else this.open(name);
  }

  openPlot(plotId) {
    this.panels.plot.plotId = plotId;
    this.open('plot');
  }

  toast(text, iconName) {
    this.overlay.toast(text, iconName);
  }

  /** Прячет всё, кроме кнопки возврата, — для режима любования. */
  setHidden(hidden) {
    this.isHidden = hidden;
    this.close();
    this.hud.inert = hidden;
    this.el.classList.toggle('is-hidden', hidden);
    this.leavePhoto.hidden = !hidden;
  }

  // ── События логики ───────────────────────────────────────────────────

  #listen() {
    const { bus, sim, world } = this.game;
    const above = (bedId) => ({ x: world.beds.byId[bedId].x, y: 1.6, z: world.beds.byId[bedId].z });

    bus.on('harvest', ({ bedId, cropId, amount }) => this.overlay.float(above(bedId), `+${amount}`, this.thumbs.crops[cropId]));
    bus.on('plant', ({ bedId, cropId }) => this.overlay.float(above(bedId), `−${CROPS[cropId].seedPrice}`, icon('credits')));
    bus.on('sell', () => this.top.bump('credits'));
    bus.on('decor', ({ decorId }) => this.toast(`Поставлено: ${DECOR[decorId].name}.`, 'build'));
    bus.on('recipe', ({ recipeId }) => this.toast(`Рецепт изучен: ${RECIPES[recipeId].name}.`, 'check'));
    bus.on('cook', ({ dishId, amount }) => this.toast(`Приготовлено: ${DISHES[dishId].name}${amount > 1 ? ` ×${amount}` : ''}.`, 'check'));
    bus.on('order:done', ({ order, credits }) => {
      this.top.bump('credits');
      this.toast(`${order.name}: заказ в пути, +${credits} кредитов.`, 'orders');
    });
    bus.on('quest:done', ({ quest }) => this.toast(`Готово: «${quest.title}», +${quest.reward} кредитов.`, 'check'));
    bus.on('stage', ({ index, stage }) => {
      this.close();
      this.overlay.celebrate(index, stage);
    });
    bus.on('gift', ({ credits }) => this.toast(`Соседи прислали ${credits} кредитов на семена.`, 'gift'));
    bus.on('weather', ({ type, info }) => info.text && this.toast(`${info.name}. ${info.text}`, type));
    bus.on('power', ({ on }) =>
      this.toast(on ? 'Батареи снова заряжены.' : 'Батареи отдыхают: до рассвета ферма растёт в спокойном темпе.', on ? 'energy' : 'moon'));
    bus.on('refuse', ({ reason, cropId }) => {
      const crop = CROPS[cropId];
      if (reason === 'credits') this.toast(`На семена (${crop.name.toLowerCase()}) нужно ещё ${crop.seedPrice - sim.state.credits}. Урожай со склада можно продать.`, 'credits');
      else if (reason === 'water') this.toast(sim.state.powered ? 'Вода набирается: ледобур уже работает.' : 'Вода появится, как только зарядятся батареи.', 'water');
      else if (reason === 'locked') this.toast(`${crop.name}: откроется на этапе «${STAGES[crop.stage].name}».`, 'lock');
    });
    for (const type of ['harvest', 'plant', 'sell', 'order:done', 'order:new', 'build', 'upgrade', 'stage', 'quest:new', 'quest:progress']) {
      bus.on(type, () => (this.wait = 0)); // после важных событий обновляемся сразу
    }
  }

  #hotkey(e) {
    const { game } = this;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !game.started) return;
    if (this.isHidden) {
      if (e.code === 'Escape' || e.code === 'KeyP') game.setPhoto(false);
      return;
    }
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    const cropId = digit && CROP_IDS[digit - 1];
    if (cropId && game.sim.isCropOpen(cropId)) game.selectSeed(cropId);
    else if (e.code === 'Escape') this.close();
    else if (e.code === 'KeyO') this.toggle('orders');
    else if (e.code === 'KeyI') this.toggle('store');
    else if (e.code === 'KeyP') game.setPhoto(true);
    else if (e.code === 'KeyM') game.changeSettings({ sound: !game.settings.sound, music: !game.settings.sound });
    else if (e.code === 'Space' && !e.target.closest?.('button')) {
      e.preventDefault();
      game.toggleSpeed();
    }
  }

  // ── Обновление ───────────────────────────────────────────────────────

  update() {
    const { sim } = this.game;
    this.top.update();
    this.quest.update();
    this.seeds.update();
    if (this.opened) this.panels[this.opened].update();

    const ready = sim.state.orders.filter((order) => sim.canDeliver(order)).length;
    this.#badge(this.ordersButton, ready);
    this.#badge(this.storeButton, Object.values(sim.state.store).reduce((sum, count) => sum + count, 0));
    this.ordersButton.el.classList.toggle('is-ready', ready > 0);

    // Мягко подсвечиваем то, о чём говорит текущая цель
    this.hud.dataset.focus = sim.quests.current?.focus ?? '';
  }

  #badge({ badge }, count) {
    badge.hidden = count === 0;
    setText(badge, count > 99 ? '99+' : count);
  }

  tick(dt) {
    this.top.tick(dt);
    this.overlay.tick();
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = REFRESH;
    this.update();
  }
}
