/** Главное меню, экран результата и правила. */
import { CARDS } from '../core/cards.js';
import { ROBOTS } from '../core/robots.js';
import { DIFFICULTIES } from '../core/config.js';
import { h } from './dom.js';
import { ICONS } from './icons.js';

export class Menu {
  constructor(root, { onSelect, onStart, onDifficulty, onHelp }) {
    this.picker = h('div.robot-picker', { role: 'radiogroup', 'aria-label': 'Выберите робота' });
    this.robotCards = Object.values(ROBOTS).map((robot) => {
      const deck = Object.entries(robot.deck).map(([id, count]) =>
        h(`li.deck-chip.deck-chip--${CARDS[id].type}`, {}, `${CARDS[id].name} ×${count}`),
      );
      const card = h('button.robot-card', {
        type: 'button', role: 'radio', 'data-robot': robot.id,
        style: { '--robot': robot.palette.primary, '--robot-glow': robot.palette.glow },
        onclick: () => onSelect(robot.id),
      },
        h('span.robot-card__name', {}, robot.name),
        h('span.robot-card__role', {}, robot.role),
        h('span.robot-card__hp', { html: `${ICONS.heart}${robot.hp}` }),
        h('span.robot-card__about', {}, robot.about),
        h('ul.robot-card__deck', {}, ...deck),
      );
      return card;
    });
    this.picker.append(...this.robotCards);

    this.difficulty = h('div.difficulty', { role: 'radiogroup', 'aria-label': 'Сложность' },
      ...Object.values(DIFFICULTIES).map((level) =>
        h('button.difficulty__option', { type: 'button', role: 'radio', 'data-level': level.id, onclick: () => onDifficulty(level.id) }, level.name),
      ),
    );

    this.startButton = h('button.button.button--start', { type: 'button', onclick: onStart }, 'В бой!');

    this.element = h('section.menu', { hidden: true },
      h('header.menu__title', {},
        h('p.menu__eyebrow', {}, 'Карточные бои роботов'),
        h('h1', {}, 'Стальная Арена'),
      ),
      h('div.menu__bottom', {},
        this.picker,
        h('div.menu__actions', {},
          this.difficulty,
          this.startButton,
          h('button.button.button--ghost', { type: 'button', onclick: onHelp, html: `${ICONS.help}<span>Как играть</span>` }),
        ),
      ),
    );
    root.append(this.element);
  }

  show() {
    this.element.hidden = false;
  }

  hide() {
    this.element.hidden = true;
  }

  update({ robot, difficulty }) {
    for (const card of this.robotCards) {
      const selected = card.dataset.robot === robot;
      card.setAttribute('aria-checked', String(selected));
      card.tabIndex = selected ? 0 : -1;
    }
    for (const option of this.difficulty.children) {
      option.setAttribute('aria-checked', String(option.dataset.level === difficulty));
    }
  }
}

export class ResultScreen {
  constructor(root, { onRematch, onMenu }) {
    this.title = h('h2.result__title');
    this.subtitle = h('p.result__subtitle');
    this.stats = h('dl.result__stats');
    this.element = h('div.overlay.result', { hidden: true, role: 'dialog', 'aria-modal': 'true' },
      h('div.panel', {},
        this.title, this.subtitle, this.stats,
        h('div.result__actions', {},
          h('button.button.button--start', { type: 'button', onclick: onRematch }, 'Реванш'),
          h('button.button.button--ghost', { type: 'button', onclick: onMenu }, 'Выбрать робота'),
        ),
      ),
    );
    root.append(this.element);
  }

  show({ won, enemyName, rounds, stats }) {
    this.element.classList.toggle('result--won', won);
    this.title.textContent = won ? 'Победа!' : 'Почти получилось!';
    this.subtitle.textContent = won
      ? `${enemyName} разобран на запчасти. Отличный бой!`
      : `${enemyName} оказался чуть быстрее. Возьмём реванш?`;
    const rows = [['Раундов', rounds], ['Урона нанесено', stats.damageDealt], ['Урона получено', stats.damageTaken], ['Карт сыграно', stats.cardsPlayed]];
    this.stats.replaceChildren(...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v))]));
    this.element.hidden = false;
    this.element.querySelector('button').focus({ preventScroll: true });
  }

  hide() {
    this.element.hidden = true;
  }
}

export class HelpScreen {
  constructor(root) {
    const rule = (icon, kind, html) => h(`li.rule.rule--${kind}`, { html: `${ICONS[icon]}<span>${html}</span>` });
    this.element = h('div.overlay.help', { hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Как играть' },
      h('div.panel', {},
        h('button.icon-button.help__close', { type: 'button', 'aria-label': 'Закрыть', html: ICONS.close, onclick: () => this.hide() }),
        h('h2', {}, 'Как играть'),
        h('ul', {},
          rule('bolt', 'energy', 'Каждый ход — <b>5 новых карт</b> и <b>3 энергии</b>. Цена карты — в шестиугольнике.'),
          rule('attack', 'attack', '<b>Атака</b> наносит урон. Сначала он гасится щитом, затем уменьшает прочность.'),
          rule('shield', 'shield', '<b>Защита</b> ставит щит (держится до вашего следующего хода), чинит, отражает или уклоняется.'),
          rule('wait', 'intent', 'Над соперником видно <b>намерение</b> — что он сделает после вас. Защищайтесь или добивайте!'),
          rule('drain', 'drain', '<b>ЭМИ</b> отнимает у соперника энергию — его план тут же слабеет.'),
        ),
        h('p.help__keys', {
          html: window.matchMedia('(hover: none)').matches
            ? 'Коснитесь карты, чтобы рассмотреть, и ещё раз — чтобы сыграть'
            : 'Клик по карте — сыграть · <kbd>1</kbd>–<kbd>8</kbd> — карта · <kbd>Пробел</kbd> — конец хода · <kbd>M</kbd> — звук',
        }),
        h('button.button.button--start', { type: 'button', onclick: () => this.hide() }, 'Понятно'),
      ),
    );
    this.element.addEventListener('click', (event) => event.target === this.element && this.hide());
    root.append(this.element);
  }

  show() {
    this.element.hidden = false;
  }

  hide() {
    this.element.hidden = true;
  }

  get open() {
    return !this.element.hidden;
  }
}
