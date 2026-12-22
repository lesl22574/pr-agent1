import { ROBOTS, ROBOT_IDS } from '../game/robots.js';
import { RULES } from '../game/rules.js';
import { ICONS, robotAvatar } from './art.js';
import { el } from './dom.js';

/** Главное меню, справка и экран итога боя. */
export class Screens {
  constructor(root, { onSelect, onStart, onRematch, onMenu, onToggleSound }) {
    this.selected = ROBOT_IDS[0];
    this.picks = new Map();
    this.onSelect = onSelect;

    const roster = el(
      'div',
      { class: 'roster', role: 'radiogroup', 'aria-label': 'Выбор робота' },
      ...ROBOT_IDS.map((id) => {
        const robot = ROBOTS[id];
        const pick = el(
          'button',
          { class: 'pick', type: 'button', role: 'radio', style: `--robot:${robot.palette.primary}; --glow:${robot.palette.glow}`, onClick: () => this.select(id) },
          el('span', { class: 'pick__avatar', html: robotAvatar(robot) }),
          el('span', { class: 'pick__name' }, robot.name),
          el('span', { class: 'pick__role' }, robot.role),
          el('span', { class: 'pick__stats', html: `Прочность <b>${robot.hp}</b>` }),
          el('span', { class: 'pick__summary' }, robot.summary),
        );
        this.picks.set(id, pick);
        return pick;
      }),
    );

    this.menuSound = el('button', { class: 'tool menu__sound', type: 'button', 'aria-label': 'Звук', onClick: onToggleSound, html: ICONS.soundOn });
    this.menu = el(
      'section',
      { class: 'screen menu' },
      this.menuSound,
      el('div', { class: 'menu__title' }, el('h1', {}, 'Стальная Арена'), el('p', {}, 'Карточные бои роботов')),
      el(
        'div',
        { class: 'menu__panel' },
        el('p', { class: 'menu__hint' }, 'Выберите бойца'),
        roster,
        el(
          'div',
          { class: 'menu__actions' },
          el('button', { class: 'btn btn--primary', type: 'button', onClick: () => onStart(this.selected) }, 'В бой!'),
          el('button', { class: 'btn btn--ghost', type: 'button', onClick: () => this.showHelp() }, 'Как играть'),
        ),
      ),
    );

    this.resultTitle = el('h2', {});
    this.resultText = el('p', {});
    this.result = el(
      'section',
      { class: 'screen result is-hidden' },
      el(
        'div',
        { class: 'modal' },
        this.resultTitle,
        this.resultText,
        el(
          'div',
          { class: 'menu__actions' },
          el('button', { class: 'btn btn--primary', type: 'button', onClick: onRematch }, 'Реванш'),
          el('button', { class: 'btn btn--ghost', type: 'button', onClick: onMenu }, 'Выбрать бойца'),
        ),
      ),
    );

    this.help = el(
      'section',
      { class: 'screen help is-hidden', onClick: (e) => e.target === this.help && this.hideHelp() },
      el(
        'div',
        { class: 'modal', role: 'dialog', 'aria-label': 'Как играть' },
        el('h2', {}, 'Как играть'),
        el(
          'ul',
          { class: 'help__list' },
          el('li', {}, `Каждый ход вы получаете ${RULES.energyPerTurn} энергии и ${RULES.handSize} карт (в самый первый ход — ${RULES.openingEnergy} энергии). Цифра в углу карты — её цена.`),
          el('li', {}, 'Красные карты — атака, синие — защита. Нажмите на карту, чтобы разыграть.'),
          el('li', {}, 'Щит принимает удар на себя и держится до начала вашего следующего хода.'),
          el('li', {}, 'Над соперником видно, что он готовит: подумайте, атаковать или защищаться.'),
          el('li', {}, 'Победа — когда прочность соперника дойдёт до нуля.'),
        ),
        el('p', { class: 'help__keys' }, 'Клавиши: 1–5 — карты, пробел — конец хода.'),
        el('button', { class: 'btn btn--primary', type: 'button', onClick: () => this.hideHelp() }, 'Понятно'),
      ),
    );

    root.append(this.menu, this.result, this.help);
    this.select(this.selected);
  }

  select(id) {
    this.selected = id;
    for (const [key, pick] of this.picks) {
      pick.classList.toggle('is-active', key === id);
      pick.setAttribute('aria-checked', String(key === id));
    }
    this.onSelect?.(id);
  }

  showMenu() {
    this.menu.classList.remove('is-hidden');
    this.result.classList.add('is-hidden');
  }

  hideAll() {
    this.menu.classList.add('is-hidden');
    this.result.classList.add('is-hidden');
    this.help.classList.add('is-hidden');
  }

  showHelp() {
    this.help.classList.remove('is-hidden');
  }

  hideHelp() {
    this.help.classList.add('is-hidden');
  }

  setSound(muted) {
    this.menuSound.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
  }

  showResult({ victory, winner, turns }) {
    this.result.classList.remove('is-hidden');
    this.result.classList.toggle('result--victory', victory);
    this.resultTitle.textContent = victory ? 'Победа!' : 'Реванш ждёт!';
    this.resultText.textContent = victory
      ? `${winner} — чемпион арены. Ходов в бою: ${turns}.`
      : `В этом раунде сильнее ${winner}. Ходов в бою: ${turns}.`;
  }
}
