/** Интерфейс: ресурсы, цель, семена, быстрые действия, заставка. */
import { BALANCE } from '../config/balance.js';
import { CROPS, CROP_BY_ID } from '../config/crops.js';
import { QUESTS } from '../config/quests.js';
import { formatTime, sunElevation } from '../game/clock.js';
import { getQuestStatus } from '../game/quests.js';
import { h, setText } from './dom.js';
import { createFeed } from './feed.js';
import { icon } from './icons.js';
import { CONTROLS_HINT, createDrawer, howToList } from './panels.js';
import { createTooltip } from './tooltip.js';

export function rewardHtml({ credits, water, xp }) {
  return [
    credits && `${icon('coin')}${credits}`,
    water && `${icon('drop')}${water}`,
    xp && `${icon('star')}${xp}`,
  ]
    .filter(Boolean)
    .join(' &nbsp;');
}

export function createUI({ root, game, thumbnails, actions }) {
  const { state } = game;
  const feed = createFeed(root);

  // ---------- Верхняя панель ----------
  const clock = h('div', { class: 'brand-sub' });
  const dayIcon = h('span', { class: 'daynight' });
  const brand = h(
    'div',
    { class: 'brand panel' },
    h('span', { class: 'logo', html: icon('planet') }),
    h('div', {}, h('div', { class: 'brand-title' }, 'МАРСОФЕРМА'), clock),
    dayIcon,
  );

  const meter = (name, label) => {
    const value = h('b');
    const fill = h('i');
    const element = h(
      'div',
      { class: `res panel ${name}`, title: label },
      h('span', { html: icon(name === 'water' ? 'drop' : name === 'energy' ? 'bolt' : 'star') }),
      h('div', {}, value, h('span', { class: 'bar' }, fill)),
    );
    return { element, value, fill };
  };
  const creditsValue = h('b');
  const credits = h('div', { class: 'res panel credits', title: 'Кредиты' }, h('span', { html: icon('coin') }), creditsValue);
  const water = meter('water', 'Вода');
  const energy = meter('energy', 'Энергия');
  const level = meter('level', 'Уровень и опыт');

  const soundButton = h('button', { class: 'icon-btn panel', title: 'Звук (M)', 'aria-label': 'Звук', onclick: () => actions.toggleSound() });
  const viewButton = h('button', { class: 'icon-btn panel', title: 'Вернуть обзор (V)', 'aria-label': 'Вернуть обзор', html: icon('camera'), onclick: () => actions.resetView() });
  const helpButton = h('button', { class: 'icon-btn panel', title: 'Справка (H)', 'aria-label': 'Справка', html: icon('help'), onclick: () => drawer.toggle('help') });

  const topbar = h(
    'header',
    { class: 'topbar' },
    brand,
    h('div', { class: 'resources' }, credits, water.element, energy.element, level.element),
    h('div', { class: 'top-actions' }, soundButton, viewButton, helpButton),
  );

  // ---------- Цель ----------
  const questLabel = h('div', { class: 'quest-label' });
  const questTitle = h('div', { class: 'quest-title' });
  const questText = h('div', { class: 'quest-text' });
  const questFill = h('i');
  const questCount = h('span');
  const questReward = h('span', { class: 'reward' });
  const quest = h(
    'section',
    { class: 'quest panel', onclick: () => quest.classList.toggle('collapsed') },
    questLabel,
    questTitle,
    questText,
    h('div', { class: 'bar' }, questFill),
    h('div', { class: 'quest-foot' }, questCount, questReward),
  );
  if (window.innerWidth < 720) quest.classList.add('collapsed');

  // ---------- Кнопки панелей ----------
  const badge = h('i', { class: 'badge', hidden: true });
  const shopButton = h('button', { class: 'side-btn panel', title: 'Стройка (B)', onclick: () => drawer.toggle('shop'), html: `${icon('build')}<span>Стройка</span>` });
  const storageButton = h('button', { class: 'side-btn panel', title: 'Склад и заказы (R)', onclick: () => drawer.toggle('storage'), html: `${icon('box')}<span>Склад</span>` });
  storageButton.append(badge);
  const side = h('nav', { class: 'side' }, shopButton, storageButton);

  // ---------- Семена и быстрые действия ----------
  const quickButton = (name, label, key, onclick) =>
    h('button', { class: 'quick-btn panel', title: `${label} (${key})`, onclick, html: `${icon(name)}<span>${label}</span>` });
  const cancel = h('button', { class: 'quick-btn panel cancel', hidden: true, onclick: () => actions.cancelQueue() });
  const quick = h(
    'div',
    { class: 'quick' },
    quickButton('seed', 'Посадить всё', 'Q', () => actions.all('plant')),
    quickButton('drop', 'Полить всё', 'W', () => actions.all('water')),
    quickButton('basket', 'Собрать всё', 'E', () => actions.all('harvest')),
    cancel,
  );

  const seedInfo = h('div', { class: 'seed-info' });
  const seedCards = CROPS.map((crop, i) => {
    const price = h('span', { class: 'price' });
    const button = h(
      'button',
      { class: 'seed', 'data-crop': crop.id, onclick: () => actions.selectCrop(crop.id) },
      h('span', { class: 'key' }, String(i + 1)),
      h('img', { src: thumbnails.crops[crop.id], alt: '' }),
      h('span', { class: 'name' }, crop.name),
      price,
    );
    return { crop, button, price };
  });
  const seeds = h('div', { class: 'seeds panel' }, seedCards.map((s) => s.button));
  const bottom = h('footer', { class: 'bottom' }, quick, seedInfo, seeds);

  // ---------- Баннер погоды ----------
  const banner = h('div', { class: 'banner panel', hidden: true });

  root.append(topbar, quest, side, bottom, banner);
  const tooltip = createTooltip(root);
  const drawer = createDrawer(root, {
    game,
    thumbnails,
    actions,
    onDrawerChange: (id) => {
      shopButton.classList.toggle('active', id === 'shop');
      storageButton.classList.toggle('active', id === 'storage');
      root.classList.toggle('drawer-open', !!id);
    },
  });

  // ---------- Заставка ----------
  let intro = null;
  function showIntro() {
    const started = state.seenIntro;
    const start = h('button', { class: 'btn primary big', onclick: () => actions.start() }, started ? 'Продолжить' : 'Начать');
    intro = h(
      'div',
      { class: 'intro' },
      h(
        'div',
        { class: 'intro-card panel' },
        h('div', { class: 'intro-kicker' }, 'прототип · 3D low-poly'),
        h('h1', {}, 'МАРСО', h('br'), 'ФЕРМА'),
        h('p', {}, 'Первая ферма на красной планете. Выращивайте урожай под куполом, стройте базу и отправляйте грузы на Землю.'),
        howToList(),
        h('p', { class: 'note', html: CONTROLS_HINT }),
        start,
        started ? h('div', { class: 'note center' }, `С возвращением! Сол ${state.clock.sol}, уровень ${state.level}.`) : null,
      ),
    );
    root.append(intro);
    root.classList.add('intro-open');
    requestAnimationFrame(() => start.focus({ preventScroll: true }));
  }

  function hideIntro() {
    intro?.classList.add('leaving');
    const node = intro;
    intro = null;
    root.classList.remove('intro-open');
    setTimeout(() => node?.remove(), 450);
  }

  // ---------- Обновление каждый кадр ----------
  const cache = new Map();
  const changed = (key, value) => {
    if (cache.get(key) === value) return false;
    cache.set(key, value);
    return true;
  };

  function update() {
    const stats = game.stats;
    const night = sunElevation(state.clock.t) < 0;

    setText(clock, `Сол ${state.clock.sol} · ${formatTime(state.clock.t)}`);
    const sky = state.weather.stormLeft > 0 ? 'wind' : night ? 'moon' : 'sun';
    if (changed('sky', sky)) dayIcon.innerHTML = icon(sky);

    setText(creditsValue, String(Math.floor(state.credits)));
    setText(water.value, `${Math.floor(state.water)}/${stats.waterCapacity}`);
    water.fill.style.width = `${Math.min(100, (state.water / stats.waterCapacity) * 100)}%`;
    setText(energy.value, `${Math.floor(state.energy)}/${stats.energyCapacity}`);
    energy.fill.style.width = `${Math.min(100, (state.energy / stats.energyCapacity) * 100)}%`;

    const floor = BALANCE.levelXp[state.level - 1] ?? 0;
    const ceiling = BALANCE.levelXp[state.level];
    setText(level.value, `Ур. ${state.level}`);
    level.fill.style.width = ceiling ? `${Math.min(100, ((state.xp - floor) / (ceiling - floor)) * 100)}%` : '100%';

    const status = getQuestStatus(state);
    if (changed('quest', status ? `${status.quest.id}:${status.value}` : 'done')) {
      if (status) {
        setText(questLabel, `Цель ${state.quest.index + 1} из ${QUESTS.length}`);
        setText(questTitle, status.quest.title);
        setText(questText, status.quest.text);
        questFill.style.width = `${(status.value / status.target) * 100}%`;
        setText(questCount, `${Math.floor(status.value)} / ${status.target}`);
        questReward.innerHTML = rewardHtml(status.quest.reward);
      } else {
        setText(questLabel, 'Все цели выполнены');
        setText(questTitle, 'Колония процветает!');
        setText(questText, 'Растите ферму дальше в своё удовольствие.');
        questFill.style.width = '100%';
        setText(questCount, '');
        questReward.textContent = '';
      }
    }

    for (const { crop, button, price } of seedCards) {
      const locked = crop.level > state.level;
      const cost = crop.seedCost;
      const key = `${locked}:${state.selectedCrop === crop.id}:${state.credits >= cost}`;
      if (!changed(`seed:${crop.id}`, key)) continue;
      button.classList.toggle('locked', locked);
      button.classList.toggle('selected', state.selectedCrop === crop.id);
      button.classList.toggle('poor', !locked && state.credits < cost);
      price.innerHTML = locked ? `${icon('lock')}ур. ${crop.level}` : `${icon('coin')}${cost}`;
      button.title = locked ? `Откроется на уровне ${crop.level}` : `${crop.name}: ${crop.about}`;
    }

    const selected = CROP_BY_ID[state.selectedCrop];
    if (changed('seedInfo', selected.id)) {
      const waterings = selected.waterings === 1 ? '1 полив' : `${selected.waterings} полива`;
      seedInfo.innerHTML = `<b>${selected.name}</b> · растёт ${selected.growTime} с · ${waterings} · продажа ${icon('coin')}${selected.sellPrice} · ${icon('star')}${selected.xp}`;
    }

    const ready = state.orders.filter((o) => Object.entries(o.items).every(([id, n]) => (state.inventory[id] ?? 0) >= n)).length;
    const showBadge = ready > 0 && state.rocketAway <= 0;
    if (changed('badge', `${showBadge}:${ready}`)) {
      badge.hidden = !showBadge;
      badge.textContent = String(ready);
    }

    const queued = actions.queueLength();
    if (changed('queue', queued)) {
      cancel.hidden = queued < 2;
      cancel.innerHTML = `${icon('stop')}<span>Отменить (${queued})</span>`;
    }

    const { stormLeft } = state.weather;
    if (stormLeft > 0) {
      banner.hidden = false;
      const html = `${icon('wind')} Пыльный ветер · панели дают меньше · ${Math.ceil(stormLeft)} с`;
      if (changed('banner', html)) banner.innerHTML = html;
    } else if (!banner.hidden) {
      banner.hidden = true;
      cache.delete('banner');
    }

    if (changed('muted', state.muted)) soundButton.innerHTML = icon(state.muted ? 'soundOff' : 'soundOn');
    drawer.update();
  }

  return {
    feed,
    tooltip,
    drawer,
    update,
    showIntro,
    hideIntro,
    get introOpen() {
      return !!intro;
    },
    pulse(name) {
      const element = { credits, water: water.element, energy: energy.element, level: level.element, quest }[name];
      if (!element) return;
      element.classList.remove('pulse');
      void element.offsetWidth;
      element.classList.add('pulse');
    },
  };
}
