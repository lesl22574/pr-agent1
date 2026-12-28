import { BUILDINGS, BUILDING_IDS } from '../config/buildings.js';
import { DECOR, DECOR_IDS } from '../config/decor.js';
import { CROPS, CROP_IDS } from '../config/crops.js';
import { ANIMAL_IDS } from '../config/animals.js';
import { DISH_IDS, DISHES, PRODUCTS, RECIPES } from '../config/dishes.js';
import { plotById } from '../config/map.js';
import { STAGES } from '../config/stages.js';
import { askButton, formatNumber, h, plural, setHtml, setText } from './dom.js';
import { icon } from './icons.js';

const price = (value) => `${icon('credits')}<b>${formatNumber(value)}</b>`;

/**
 * Основа панели. Содержимое (render) пересобирается, только когда меняется key(),
 * а мелкие обновления — числа, доступность кнопок — делают функции из live().
 */
class Panel {
  #live = [];
  #key;

  constructor(game, ui, { title, iconName }) {
    Object.assign(this, { game, ui, sim: game.sim });
    this.heading = h('h2.panel-title', {}, title);
    this.body = h('div.panel-body');
    this.el = h(
      'section.panel.facet',
      { 'aria-label': title },
      h(
        'header.panel-head',
        {},
        h('span.panel-icon', { html: icon(iconName) }),
        this.heading,
        h('button.panel-close', { onclick: () => ui.close(), 'aria-label': 'Закрыть', title: 'Закрыть (Esc)', html: icon('close') }),
      ),
      this.body,
    );
  }

  key() {
    return '';
  }

  live(update) {
    this.#live.push(update);
    update();
  }

  /** Открыли заново — собираем с нуля. */
  open() {
    this.#key = undefined;
    this.update();
    this.body.scrollTop = 0;
  }

  update() {
    const key = this.key();
    if (key !== this.#key) {
      this.#key = key;
      this.#live = [];
      this.body.replaceChildren(...[this.render()].flat().filter(Boolean));
    } else {
      for (const update of this.#live) update();
    }
  }

  /** Кнопка с ценой: сама подсказывает, сколько ещё накопить. */
  buyButton(label, cost, onclick) {
    const text = h('span');
    const button = h('button.button.button-main', { onclick }, text, h('span.price', { html: price(cost) }));
    this.live(() => {
      const missing = cost - this.sim.state.credits;
      button.disabled = missing > 0;
      setText(text, missing > 0 ? `Ещё ${formatNumber(missing)} — и готово` : label);
    });
    return button;
  }
}

export class OrdersPanel extends Panel {
  constructor(game, ui) {
    super(game, ui, { title: 'Заказы', iconName: 'orders' });
  }

  key() {
    return this.sim.state.orders.map((order) => order.id ?? 'wait').join();
  }

  render() {
    return this.sim.state.orders.map((order) => (order.items ? this.#card(order) : this.#waiting(order)));
  }

  #card(order) {
    const { sim } = this;
    const items = Object.entries(order.items).map(([id, count]) => {
      const have = h('b');
      const chip = h('span.need', { title: PRODUCTS[id].name }, h('img', { src: this.ui.thumbs.crops[id], alt: PRODUCTS[id].name }), have);
      this.live(() => {
        const stored = sim.state.store[id] ?? 0;
        setText(have, `${Math.min(stored, count)} / ${count}`);
        chip.classList.toggle('is-ready', stored >= count);
      });
      return chip;
    });
    const send = h('button.button.button-main', { onclick: () => this.game.deliver(order.id) }, h('span', {}, 'Отправить'));
    const card = h(
      'article.card.order',
      {},
      h('div.card-head', {}, h('h3', {}, order.name), h('button.link', { onclick: () => sim.replaceOrder(order.id), title: 'Попросить другой заказ', html: `${icon('refresh')}<span>Другой</span>` })),
      h('p.card-note', {}, order.wish),
      h('div.needs', {}, items),
      h(
        'div.card-foot',
        {},
        h('span.price', { html: price(sim.orderReward(order)), title: 'Награда' }),
        h('span.price', { html: `${icon('life')}<b>+${order.life}</b>`, title: 'Озеленение' }),
        send,
      ),
    );
    this.live(() => {
      const ready = sim.canDeliver(order);
      send.disabled = !ready;
      card.classList.toggle('is-ready', ready);
    });
    return card;
  }

  #waiting(slot) {
    const text = h('span');
    this.live(() => setText(text, `Новый заказ появится через ${Math.max(1, Math.ceil(slot.wait))} с`));
    return h('article.card.order-wait', {}, h('span', { html: icon('refresh') }), text);
  }
}

const DECOR_TIERS = { 0: 'Простой', 3: 'Средний', 5: 'Поздний' };

/** Декор: покупается за кредиты, очков не даёт. Ставится сам на свободное место. */
export class DecorPanel extends Panel {
  constructor(game, ui) {
    super(game, ui, { title: 'Декор', iconName: 'decor' });
  }

  key() {
    return `${this.sim.state.stage}|${this.sim.state.decor.join()}`;
  }

  render() {
    const { sim, game } = this;
    const placed = sim.state.decor.length;
    const out = [h('p.tip', {}, `Установлено: ${placed}. Декор не даёт очков, только вид.`)];
    let tier = null;
    for (const id of DECOR_IDS) {
      const info = DECOR[id];
      if (DECOR_TIERS[info.stage] !== tier) {
        tier = DECOR_TIERS[info.stage];
        out.push(h('h3.tier', {}, tier));
      }
      const bought = sim.state.decor.includes(id);
      const locked = sim.state.stage < info.stage;
      out.push(
        h(
          'article.card.option',
          { 'data-bought': bought },
          h('img.option-image', { src: this.ui.thumbs.decor[id], alt: '' }),
          h(
            'div.option-text',
            {},
            h('h3', {}, info.name),
            h('p.card-note', {}, info.note),
            locked && h('p.effect', { html: `${icon('lock')}<span>Откроется на этапе «${STAGES[info.stage].name}»</span>` }),
          ),
          bought
            ? h('span.tag', {}, 'Установлено')
            : locked
              ? null
              : this.buyButton('Поставить', info.price, () => game.buyDecor(id)),
        ),
      );
    }
    return out;
  }
}

export class StorePanel extends Panel {
  constructor(game, ui) {
    super(game, ui, { title: 'Склад', iconName: 'store' });
  }

  key() {
    return [...CROP_IDS, ...DISH_IDS, ...ANIMAL_IDS].filter((id) => this.sim.isProductOpen(id) || this.sim.state.store[id]).join() + `|${this.sim.state.recipes.length}`;
  }

  render() {
    const { sim, game } = this;
    const count = (id) => sim.state.store[id] ?? 0;
    const rows = [...CROP_IDS, ...DISH_IDS, ...ANIMAL_IDS].filter((id) => sim.isProductOpen(id) || count(id)).map((id) => {
      const crop = PRODUCTS[id];
      const amount = h('b.row-count');
      const note = h('span.row-note');
      const one = h('button.button', { onclick: () => game.sell(id, 1), 'aria-label': `Продать 1: ${crop.name}` }, 'Продать 1');
      const all = h('button.button', { onclick: () => game.sell(id, count(id)), 'aria-label': `Продать всё: ${crop.name}` }, 'Всё');
      const row = h(
        'article.row',
        {},
        h('img.row-image', { src: this.ui.thumbs.crops[id], alt: '' }),
        h('div.row-text', {}, h('h3', {}, crop.name), note),
        amount,
        h('div.row-actions', {}, one, all),
      );
      this.live(() => {
        const n = count(id);
        const reserved = sim.state.orders.reduce((sum, order) => sum + (order.items?.[id] ?? 0), 0);
        setText(amount, n);
        setHtml(note, reserved ? `${price(sim.unitPrice(id))} · для заказов: ${reserved}` : price(sim.unitPrice(id)));
        one.disabled = all.disabled = n === 0;
        row.classList.toggle('is-empty', n === 0);
      });
      return row;
    });

    const total = h('span.price');
    const sellAll = h('button.button.button-main.wide', { onclick: () => game.sellAll() }, h('span', {}, 'Продать весь урожай'), total);
    this.live(() => {
      const sum = Object.keys(PRODUCTS).reduce((value, id) => value + count(id) * sim.unitPrice(id), 0);
      setHtml(total, price(sum));
      sellAll.disabled = sum === 0;
    });
    return [...rows, sellAll, h('p.tip', {}, 'Заказы платят почти вдвое больше, чем продажа со склада.')];
  }
}

/** Панель площадки: выбор постройки или улучшение уже готовой. */
export class PlotPanel extends Panel {
  constructor(game, ui) {
    super(game, ui, { title: 'Постройка', iconName: 'build' });
    this.plotId = null;
  }

  key() {
    const building = this.sim.state.buildings[this.plotId];
    return [this.plotId, building?.type, building?.level, this.sim.state.stage, this.sim.state.recipes.length].join();
  }

  render() {
    const building = this.sim.state.buildings[this.plotId];
    setText(this.heading, building ? BUILDINGS[building.type].name : 'Что построить?');
    return building ? this.#details(building) : this.#choices();
  }

  #choices() {
    const { kind } = plotById[this.plotId];
    const fitting = BUILDING_IDS.filter((id) => BUILDINGS[id].plot === kind);
    const open = fitting.filter((id) => this.sim.isBuildingOpen(id));
    const later = fitting.filter((id) => !this.sim.isBuildingOpen(id));
    return [
      ...open.map((id) => {
        const info = BUILDINGS[id];
        return h(
          'article.card.option',
          {},
          h('img.option-image', { src: this.ui.thumbs.buildings[id], alt: '' }),
          h('div.option-text', {}, h('h3', {}, info.name), h('p.card-note', {}, info.note), h('p.effect', { html: `${icon('up')}<span>${info.levels[0].text}</span>` })),
          this.buyButton('Построить', info.levels[0].price, () => this.game.build(this.plotId, id)),
        );
      }),
      later.length > 0 && h('p.tip', {}, `Позже откроются: ${later.map((id) => `${BUILDINGS[id].name.toLowerCase()} (этап «${STAGES[BUILDINGS[id].stage].name}»)`).join(', ')}.`),
    ];
  }

  #details({ type, level }) {
    const info = BUILDINGS[type];
    const next = info.levels[level];
    return [
      h(
        'div.building',
        {},
        h('img.building-image', { src: this.ui.thumbs.buildings[type], alt: '' }),
        h('div', {}, h('p.level', { 'aria-label': `Уровень ${level} из ${info.levels.length}` }, `Уровень ${level}`, h('span.pips', {}, info.levels.map((_, i) => h(i < level ? 'i.is-on' : 'i')))), h('p.card-note', {}, info.note)),
      ),
      h('p.effect', { html: `${icon('check')}<span>${info.levels[level - 1].text}</span>` }),
      type === 'dome' && this.#domeCare(),
      ...(type === 'lab' ? this.#recipes() : []),
      ...(type === 'kitchen' ? this.#cooking() : []),
      next
        ? h('article.card.option', {}, h('div.option-text', {}, h('h3', {}, `Уровень ${level + 1}`), h('p.effect', { html: `${icon('up')}<span>${next.text}</span>` })), this.buyButton('Улучшить', next.price, () => this.game.upgrade(this.plotId)))
        : h('p.tip', {}, 'Постройка улучшена полностью. Красота!'),
    ];
  }

  /** Лаборатория: изучение рецептов за кредиты. */
  #recipes() {
    const { sim, game } = this;
    return [
      h('h3.section-title', {}, 'Рецепты'),
      ...Object.keys(RECIPES).map((id) => {
        const recipe = RECIPES[id];
        const learned = sim.state.recipes.includes(id);
        const names = recipe.ingredients.map((cropId) => PRODUCTS[cropId].name.toLowerCase()).join(' + ');
        return h(
          'article.card.option',
          { 'data-learned': learned },
          h('img.option-image', { src: this.ui.thumbs.crops[id], alt: '' }),
          h('div.option-text', {}, h('h3', {}, recipe.name), h('p.card-note', {}, recipe.note), h('p.effect', { html: `${icon('up')}<span>${names}</span>` })),
          learned
            ? h('span.tag', {}, 'Изучено')
            : recipe.stage > sim.state.stage
              ? h('span.tag', {}, `Откроется на этапе «${STAGES[recipe.stage].name}»`)
              : this.buyButton('Изучить', recipe.cost, () => game.learnRecipe(id)),
        );
      }),
    ];
  }

  /** Кухня: готовка блюд из склада. */
  #cooking() {
    const { sim, game } = this;
    if (sim.state.recipes.length === 0) return [h('p.tip', {}, 'Рецепты изучаются в лаборатории.')];
    return [
      h('h3.section-title', {}, 'Готовка'),
      ...sim.state.recipes.map((id) => {
        const dish = DISHES[id];
        const stock = h('span.card-note');
        const once = h('button.button', { onclick: () => game.cook(id, 1) }, 'Приготовить');
        const five = h('button.button', { onclick: () => game.cook(id, 5) }, 'Ещё 5');
        this.live(() => {
          const ready = sim.cookable(id);
          setText(stock, `Можно приготовить: ${ready}. На складе: ${sim.state.store[id] ?? 0}`);
          once.disabled = ready < 1;
          five.disabled = ready < 5;
        });
        return h(
          'article.card.option',
          {},
          h('img.option-image', { src: this.ui.thumbs.crops[id], alt: '' }),
          h('div.option-text', {}, h('h3', {}, dish.name), stock, h('p.effect', { html: `${icon('up')}<span>Нужно по одной штуке: ${dish.ingredients.map((c) => PRODUCTS[c].name.toLowerCase()).join(', ')}</span>` })),
          h('div.row-actions', {}, once, five),
        );
      }),
    ];
  }

  #domeCare() {
    const text = h('span');
    const button = h('button.button.wide', { onclick: () => this.game.tendDome(this.plotId) }, h('span', { html: icon('hand') }), text);
    this.live(() => {
      const count = this.sim.bedsOf(this.plotId).filter((id) => this.sim.bedAction(id) !== 'wait').length;
      button.disabled = count === 0;
      setText(text, count ? `Обойти ${count} ${plural(count, 'грядку', 'грядки', 'грядок')}` : 'Все грядки ухожены');
    });
    return button;
  }
}

/** Путь озеленения: что уже случилось и что откроется дальше. */
export class StagesPanel extends Panel {
  constructor(game, ui) {
    super(game, ui, { title: 'Путь озеленения', iconName: 'life' });
  }

  key() {
    return this.sim.state.stage;
  }

  render() {
    const { stage } = this.sim.state;
    return [
      h('p.tip', {}, 'Каждый собранный урожай и каждый заказ делают планету зеленее.'),
      h(
        'ol.stages',
        {},
        STAGES.map((info, i) => {
          const news = [
            ...CROP_IDS.filter((id) => CROPS[id].stage === i).map((id) => [this.ui.thumbs.crops[id], CROPS[id].name]),
            ...BUILDING_IDS.filter((id) => BUILDINGS[id].stage === i).map((id) => [this.ui.thumbs.buildings[id], BUILDINGS[id].name]),
          ];
          return h(
            `li.step${i === stage ? '.is-now' : i < stage ? '.is-done' : ''}`,
            {},
            h('span.step-mark', i < stage ? { html: icon('check') } : {}, i < stage ? null : i + 1),
            h('div.step-text', {}, h('h3', {}, info.name), h('p.card-note', {}, i <= stage ? info.text : `${info.life} очков озеленения`)),
            h('div.step-news', {}, news.map(([src, title]) => h('img', { src, title, alt: title }))),
          );
        }),
      ),
    ];
  }
}

export class MenuPanel extends Panel {
  constructor(game, ui) {
    super(game, ui, { title: 'Меню', iconName: 'home' });
  }

  render() {
    const { game } = this;
    const toggle = (key, label) => {
      const button = h('button.switch', { role: 'switch', onclick: () => game.changeSettings({ [key]: !game.settings[key] }) }, h('span', {}, label), h('i'));
      this.live(() => button.setAttribute('aria-checked', game.settings[key]));
      return button;
    };
    const levels = [['auto', 'Авто'], ['high', 'Высокая'], ['medium', 'Средняя'], ['low', 'Лёгкая']];
    const quality = h(
      'div.segmented',
      { role: 'group', 'aria-label': 'Графика' },
      levels.map(([id, label]) => {
        const button = h('button', { onclick: () => game.changeSettings({ quality: id }) }, label);
        this.live(() => button.setAttribute('aria-pressed', game.settings.quality === id));
        return button;
      }),
    );
    const speed = h('button.button', { onclick: () => game.toggleSpeed() });
    this.live(() => setText(speed, `Скорость ${game.speed}×`));
    const restart = askButton('button.button.wide', 'Начать новую ферму', 'Точно начать с первого салата?', () => game.restart());

    const touch = matchMedia('(pointer: coarse)').matches;
    const help = touch
      ? [['Один палец', 'двигать карту'], ['Два пальца', 'приближать и вращать'], ['Нажать на грядку', 'посадить, полить или собрать'], ['Провести по грядкам', 'обойти сразу несколько']]
      : [['Нажать на грядку', 'посадить, полить или собрать'], ['Провести по грядкам', 'обойти сразу несколько'], ['Левая кнопка', 'двигать карту'], ['Правая кнопка', 'вращать, ещё можно Q и E'], ['Колесо', 'приближать'], ['1–8', 'выбрать семена'], ['O, I, P', 'заказы, склад, любование'], ['Пробел', 'ускорить время']];
    return [
      toggle('sound', 'Звуки'),
      toggle('music', 'Музыка'),
      // На больших экранах эти кнопки всегда видны в верхней строке
      h('div.only-small', {},
        h('button.button', { onclick: () => game.setPhoto(true), html: `${icon('camera')} Любоваться` }),
        speed,
      ),
      h('p.label', {}, 'Графика'),
      quality,
      h('p.label', {}, 'Управление'),
      h('dl.help', {}, help.map(([key, text]) => h('div', {}, h('dt', {}, key), h('dd', {}, text)))),
      restart,
      h('p.tip', {}, 'Игра сохраняется сама.'),
    ];
  }
}
