import { STATUSES } from '../data/statuses.js';
import { h } from './dom.js';
import { icon } from './icons.js';

/**
 * Панель робота: имя, прочность, щит и действующие состояния.
 *
 * sync(state)      — новые значения из снимка состояния;
 * expectLoss(loss) — подсветить часть полосы, которую робот потеряет к концу хода.
 */
export function createFighterPanel(side) {
  const name = h('h2', { class: 'panel__name' });
  const value = h('b', {});
  const total = h('span', {});
  const fill = h('i', { class: 'bar__fill' });
  const trail = h('i', { class: 'bar__trail' });
  const loss = h('i', { class: 'bar__loss' });
  const shield = h(
    'div',
    {
      class: 'panel__shield',
      'data-tip-title': 'Щит',
      'data-tip': 'Принимает попадания раньше прочности. Держится до следующего хода робота.',
    },
    h('b', {}),
  );
  const statuses = h('ul', { class: 'panel__statuses' });

  const element = h(
    'section',
    { class: `panel panel--${side}` },
    h(
      'div',
      { class: 'panel__plate', 'data-tip-title': 'Прочность', 'data-tip': 'Когда она закончится, робот уйдёт на подзарядку.' },
      h('header', { class: 'panel__head' }, name, h('span', { class: 'panel__numbers' }, value, total)),
      h('div', { class: 'bar' }, trail, fill, loss),
    ),
    shield,
    statuses,
  );

  const badges = new Map();
  let current = null;
  let expected = 0;

  function drawLoss() {
    const amount = current ? Math.min(expected, current.hp) : 0;
    loss.style.setProperty('--from', current ? (current.hp - amount) / current.maxHp : 0);
    loss.style.setProperty('--size', current ? amount / current.maxHp : 0);
  }

  function sync(state) {
    const share = state.hp / state.maxHp;
    value.textContent = state.hp;
    total.textContent = ` / ${state.maxHp}`;
    fill.style.setProperty('--share', share);
    trail.style.setProperty('--share', share);
    element.classList.toggle('panel--low', share <= 0.3 && state.hp > 0);

    shield.querySelector('b').textContent = state.shield;
    shield.classList.toggle('panel__shield--visible', state.shield > 0);
    if (current && state.shield > current.shield) pulse(shield);

    for (const [id, amount] of Object.entries(state.status)) syncStatus(id, amount);
    current = state;
    drawLoss();
  }

  /** Значок состояния появляется, меняет число и исчезает вместе с состоянием. */
  function syncStatus(id, amount) {
    let badge = badges.get(id);
    if (amount <= 0) {
      badge?.remove();
      badges.delete(id);
      return;
    }
    const { name: title, icon: iconName, good, about } = STATUSES[id];
    if (!badge) {
      badge = h('li', { class: `status status--${good ? 'good' : 'bad'}`, 'data-tip-title': title, tabindex: 0 }, icon(iconName), h('b', {}));
      badges.set(id, badge);
      statuses.append(badge);
    }
    badge.dataset.tip = about(amount);
    badge.setAttribute('aria-label', `${title}: ${amount}`);
    badge.querySelector('b').textContent = amount;
  }

  return {
    element,
    sync,
    introduce(robot) {
      name.textContent = robot.name;
      current = null;
      expected = 0;
    },
    expectLoss(amount) {
      expected = amount;
      drawLoss();
    },
  };
}

/** Перезапускает короткую анимацию «подпрыгнул». */
export function pulse(element) {
  element.classList.remove('pulse');
  void element.offsetWidth;
  element.classList.add('pulse');
}
