import { createCard } from '../core/battle.js';
import { createCardView } from './cardView.js';
import { h, nextFrame } from './dom.js';
import { icon } from './icons.js';

/** Правила игры для окна «Как играть». */
const RULES_TEXT = [
  ['attack', 'Атака', 'Уменьшает прочность соперника. Побеждает робот, у которого она осталась.'],
  ['shield', 'Защита', 'Прикрывает вашего робота до начала следующего хода.'],
  ['energy', 'Энергия', 'Цена карты указана в жёлтом шестиграннике. Каждый ход запас пополняется.'],
  ['draw', 'План соперника', 'Виден заранее в правом верхнем углу. Сверьтесь с ним и решите: нападать или прикрыться.'],
];

const CONTROLS_TEXT = 'Карту можно нажать или перетащить на арену. Клавиши: 1–8 играют карты по порядку, E завершает ход.';

/**
 * Экраны поверх арены: заставка, выбор карты, итоги, правила.
 * Каждый метод возвращает промис с выбором игрока.
 */
export class Screens {
  constructor() {
    this.element = h('div', { class: 'screens' });
    this.help = this.#buildHelp();
    this.element.append(this.help);
  }

  /** Заставка. savedFight — номер боя, на котором остановился игрок. */
  title({ cards, savedFight }) {
    return this.#show('title', (choose) => [
      h(
        'div',
        { class: 'title__text' },
        h('h1', { class: 'logo' }, h('span', {}, 'Стальная'), h('span', {}, 'колода')),
        h('p', { class: 'title__lead' }, 'Собирайте карты атаки и защиты и проведите робота Искру через три поединка.'),
        h(
          'div',
          { class: 'screen__actions' },
          savedFight
            ? [
                h('button', { class: 'button button--main', type: 'button', onclick: () => choose('continue') }, `Продолжить: бой ${savedFight}`),
                h('button', { class: 'button', type: 'button', onclick: () => choose('new') }, 'Начать заново'),
              ]
            : h('button', { class: 'button button--main', type: 'button', onclick: () => choose('new') }, 'Начать игру'),
          h('button', { class: 'button button--quiet', type: 'button', onclick: () => this.openHelp() }, 'Как играть'),
        ),
      ),
      h(
        'div',
        { class: 'title__fan', 'aria-hidden': 'true' },
        cards.map((id, i) => {
          const { element } = createCardView(createCard(id), { tag: 'div' });
          return h('div', { class: 'title__card', style: { '--i': i - (cards.length - 1) / 2 } }, element);
        }),
      ),
    ]);
  }

  /** Выбор новой карты после победы. Возвращает id карты или null. */
  reward({ cards, next }) {
    return this.#show('reward', (choose) => [
      h('h2', { class: 'screen__title' }, 'Победа!'),
      h('p', { class: 'screen__lead' }, 'Выберите карту в свою колоду. Следующий соперник: ', h('b', {}, next), '.'),
      h(
        'div',
        { class: 'reward__cards' },
        cards.map((id, i) => {
          const { element } = createCardView(createCard(id));
          element.style.setProperty('--i', i);
          element.addEventListener('click', () => choose(id, element));
          return element;
        }),
      ),
      h('div', { class: 'screen__actions' }, h('button', { class: 'button button--quiet', type: 'button', onclick: () => choose(null) }, 'Не менять колоду')),
    ]);
  }

  defeat({ opponent }) {
    return this.#show('defeat', (choose) => [
      h('h2', { class: 'screen__title' }, 'Искра на подзарядке'),
      h('p', { class: 'screen__lead' }, `В этот раз сильнее ${opponent}. Колода цела, и реванш можно начать прямо сейчас.`),
      h(
        'div',
        { class: 'screen__actions' },
        h('button', { class: 'button button--main', type: 'button', onclick: () => choose('retry') }, 'Реванш'),
        h('button', { class: 'button button--quiet', type: 'button', onclick: () => choose('title') }, 'На заставку'),
      ),
    ]);
  }

  victory({ rounds, deck }) {
    return this.#show('victory', (choose) => [
      h('h2', { class: 'screen__title' }, 'Искра — чемпион арены!'),
      h('p', { class: 'screen__lead' }, `Все три соперника позади. Ходов в последнем бою: ${rounds}, карт в колоде: ${deck}.`),
      h('div', { class: 'screen__actions' }, h('button', { class: 'button button--main', type: 'button', onclick: () => choose('title') }, 'Сыграть ещё раз')),
    ]);
  }

  openHelp() {
    this.help.showModal();
  }

  // ─── Внутреннее ───────────────────────────────────────────────────────────

  #show(name, build) {
    return new Promise((resolve) => {
      let done = false;
      const choose = async (value, picked) => {
        if (done) return;
        done = true;
        picked?.classList.add('card--picked');
        screen.classList.remove('screen--visible');
        resolve(value);
        setTimeout(() => screen.remove(), 450);
      };
      const screen = h('section', { class: `screen screen--${name}` }, build(choose));
      this.element.prepend(screen);
      nextFrame().then(() => {
        screen.classList.add('screen--visible');
        screen.querySelector('.button--main')?.focus({ preventScroll: true, focusVisible: false });
      });
    });
  }

  #buildHelp() {
    const dialog = h(
      'dialog',
      { class: 'help', 'aria-labelledby': 'help-title', onclick: (event) => event.target === dialog && dialog.close() },
      h(
        'div',
        { class: 'help__sheet' },
        h('h2', { id: 'help-title' }, 'Как играть'),
        h('dl', {}, RULES_TEXT.map(([name, term, text]) => h('div', { class: `help__row help__row--${name}` }, icon(name), h('dt', {}, term), h('dd', {}, text)))),
        h('p', {}, CONTROLS_TEXT),
        h('button', { class: 'button button--main', type: 'button', onclick: () => dialog.close() }, 'Понятно'),
      ),
    );
    return dialog;
  }
}
