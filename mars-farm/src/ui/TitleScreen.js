import { askButton, h } from './dom.js';

/** Заставка: живая сцена, название и одна большая кнопка. */
export class TitleScreen {
  /** @param {{ progress: string|null, onStart, onRestart }} options  progress — строка о сохранённой ферме */
  constructor({ progress, onStart, onRestart }) {
    this.start = h('button.start', { onclick: () => this.#leave(onStart) }, progress ? 'Вернуться на ферму' : 'Начать');
    this.el = h(
      'div.title',
      {},
      h(
        'div.title-inner',
        {},
        h('h1', {}, h('span', {}, 'Ферма'), h('span', {}, 'на Марсе')),
        h('p', {}, progress ?? 'Посадите первый салат, и красная планета начнёт зеленеть.'),
        h('div.title-actions', {}, this.start, progress && askButton('button.title-link', 'Начать новую', 'Точно начать с первого салата?', onRestart)),
      ),
    );
  }

  #leave(done) {
    if (this.el.classList.contains('is-leaving')) return;
    this.el.classList.add('is-leaving');
    setTimeout(() => this.el.remove(), 900);
    done();
  }
}
