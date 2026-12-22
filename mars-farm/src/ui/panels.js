/** Боковые панели: стройка, склад с заказами и справка. */
import { CROP_BY_ID } from '../config/crops.js';
import { UPGRADES } from '../config/upgrades.js';
import { canFulfill, inventoryValue } from '../game/market.js';
import { getUpgradeInfo } from '../game/upgrades.js';
import { h, setText } from './dom.js';
import { icon } from './icons.js';

export const HOW_TO_PLAY = [
  ['seed', 'Выберите семена внизу экрана'],
  ['drop', 'Клик по грядке: посадить → полить → собрать'],
  ['rocket', 'Продавайте урожай и отправляйте заказы на Землю'],
  ['build', 'Стройте панели, буры, баки и дронов'],
];

export const CONTROLS_HINT =
  'Обзор: левая кнопка — вращать, правая — двигать, колесо — масштаб. На телефоне — пальцами.<br>Клавиши: 1–7 семена · Q посадить всё · W полить всё · E собрать всё.';

export function howToList() {
  return h(
    'ol',
    { class: 'how' },
    HOW_TO_PLAY.map(([name, text]) => h('li', { html: `${icon(name)}<span>${text}</span>` })),
  );
}

function shopPanel(ctx) {
  const { game, thumbnails, actions } = ctx;
  const cards = UPGRADES.map((upgrade) => {
    const button = h('button', { class: 'btn primary', onclick: () => actions.buy(upgrade.id) });
    const pips = h('div', { class: 'pips' });
    const current = h('div', { class: 'now' });
    const next = h('div', { class: 'next' });
    const card = h(
      'article',
      { class: 'card upgrade' },
      h('img', { src: thumbnails.upgrades[upgrade.id], alt: '' }),
      h('div', { class: 'grow' }, h('h3', {}, upgrade.name), h('div', { class: 'about' }, upgrade.about), pips, current, next),
      button,
    );
    const update = () => {
      const { level, max, cost, locked } = getUpgradeInfo(game.state, upgrade.id);
      if (pips.childElementCount !== max) pips.replaceChildren(...Array.from({ length: max }, () => h('i')));
      [...pips.children].forEach((pip, i) => pip.classList.toggle('on', i < level));
      current.hidden = level === 0;
      setText(current, `Сейчас: ${upgrade.describe(level)}`);
      setText(next, cost === null ? 'Максимальный уровень' : `Дальше: ${upgrade.describe(level + 1)}`);

      let html;
      if (cost === null) html = `${icon('check')} Готово`;
      else if (locked) html = `${icon('lock')} Уровень ${upgrade.requiresLevel}`;
      else html = `${level ? 'Улучшить' : 'Построить'} <span class="price">${icon('coin')}${cost}</span>`;
      if (button.dataset.html !== html) {
        button.innerHTML = html;
        button.dataset.html = html;
      }
      button.disabled = cost === null || locked;
      button.classList.toggle('poor', cost !== null && !locked && game.state.credits < cost);
      card.classList.toggle('locked', locked);
    };
    return { card, update };
  });

  const note = h('p', { class: 'note' }, 'Новые грядки покупаются прямо на поле: кликните по участку с камнями.');
  return {
    title: 'Стройка',
    body: [...cards.map((c) => c.card), note],
    update: () => cards.forEach((c) => c.update()),
  };
}

function storagePanel(ctx) {
  const { game, thumbnails, actions } = ctx;
  const { state } = game;
  const updates = [];

  const items = Object.entries(state.inventory).filter(([, n]) => n > 0);
  const stock = items.length
    ? items.map(([id, count]) => {
        const crop = CROP_BY_ID[id];
        return h(
          'div',
          { class: 'stock-row' },
          h('img', { src: thumbnails.crops[id], alt: '' }),
          h('span', { class: 'grow' }, `${crop.name} × ${count}`),
          h('span', { class: 'price', html: `${icon('coin')}${crop.sellPrice * count}` }),
        );
      })
    : [h('p', { class: 'note' }, 'Здесь появится собранный урожай.')];

  const sell = h('button', {
    class: 'btn primary wide',
    html: `Продать всё колонии <span class="price">${icon('coin')}+${inventoryValue(state)}</span>`,
    onclick: () => actions.sellAll(),
  });
  sell.disabled = !items.length;

  const rocketStatus = h('div', { class: 'rocket-status' });
  updates.push(() => {
    const away = state.rocketAway;
    const html = away > 0 ? `${icon('rocket')} Ракета в пути · ${Math.ceil(away)} с` : `${icon('rocket')} Ракета ждёт на площадке`;
    if (rocketStatus.dataset.html !== html) {
      rocketStatus.innerHTML = html;
      rocketStatus.dataset.html = html;
    }
  });

  const orders = state.orders.map((order) => {
    const lines = Object.entries(order.items).map(([id, qty]) => {
      const have = Math.min(state.inventory[id] ?? 0, qty);
      return h(
        'div',
        { class: `need ${have >= qty ? 'ready' : ''}` },
        h('img', { src: thumbnails.crops[id], alt: '' }),
        h('span', {}, `${CROP_BY_ID[id].name}`),
        h('b', {}, `${have}/${qty}`),
      );
    });
    const button = h('button', { class: 'btn accent', onclick: () => actions.sendOrder(order.id) }, 'Отправить');
    updates.push(() => {
      button.disabled = !canFulfill(state, order) || state.rocketAway > 0;
    });
    return h(
      'article',
      { class: 'card order' },
      h('div', { class: 'needs' }, lines),
      h(
        'div',
        { class: 'order-foot' },
        h('span', { class: 'reward', html: `${icon('coin')}${order.reward.credits} &nbsp;${icon('star')}${order.reward.xp}` }),
        button,
      ),
    );
  });

  return {
    title: 'Склад и заказы',
    body: [
      h('h4', {}, 'Урожай'),
      h('div', { class: 'stock' }, stock),
      sell,
      h('h4', {}, 'Заказы с Земли'),
      rocketStatus,
      ...orders,
      orders.length < 3 ? h('p', { class: 'note' }, 'Новые заказы приходят по радио…') : null,
    ],
    update: () => updates.forEach((fn) => fn()),
  };
}

function helpPanel(ctx) {
  const { game, actions } = ctx;
  const sound = h('button', { class: 'btn wide', onclick: () => actions.toggleSound() });
  const confirm = h(
    'div',
    { class: 'confirm', hidden: true },
    h('p', {}, 'Начать колонию заново? Текущий прогресс сотрётся.'),
    h(
      'div',
      { class: 'row' },
      h('button', { class: 'btn primary', onclick: () => actions.newGame() }, 'Да, заново'),
      h('button', { class: 'btn', onclick: () => (confirm.hidden = true) }, 'Оставить'),
    ),
  );
  return {
    title: 'Как играть',
    body: [
      howToList(),
      h('p', { class: 'note', html: CONTROLS_HINT }),
      h('p', { class: 'note', html: 'Растения без воды просто ждут. Ночью панели отдыхают, а светогриб растёт быстрее. Во время пыльного ветра энергии меньше.' }),
      sound,
      h('button', { class: 'btn wide ghost', onclick: () => (confirm.hidden = false) }, 'Новая игра'),
      confirm,
    ],
    update: () => {
      const html = game.state.muted ? `${icon('soundOff')} Звук выключен` : `${icon('soundOn')} Звук включён`;
      if (sound.dataset.html !== html) {
        sound.innerHTML = html;
        sound.dataset.html = html;
      }
    },
  };
}

const PANELS = { shop: shopPanel, storage: storagePanel, help: helpPanel };

export function createDrawer(root, ctx) {
  const title = h('h2');
  const body = h('div', { class: 'drawer-body' });
  const drawer = h(
    'aside',
    { class: 'drawer panel', 'aria-hidden': 'true' },
    h('header', {}, title, h('button', { class: 'icon-btn', 'aria-label': 'Закрыть', html: icon('close'), onclick: () => close() })),
    body,
  );
  root.append(drawer);

  let openId = null;
  let current = null;

  function render() {
    if (!openId) return;
    const scroll = body.scrollTop;
    current = PANELS[openId](ctx);
    setText(title, current.title);
    body.replaceChildren(...current.body.filter(Boolean));
    current.update();
    body.scrollTop = scroll;
  }

  function close() {
    openId = null;
    current = null;
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    ctx.onDrawerChange?.(null);
  }

  return {
    get openId() {
      return openId;
    },
    open(id) {
      openId = id;
      body.scrollTop = 0;
      render();
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
      ctx.onDrawerChange?.(id);
    },
    toggle(id) {
      if (openId === id) close();
      else this.open(id);
    },
    close,
    render,
    update() {
      current?.update();
    },
  };
}
