import { CROPS, CROP_IDS } from '../config/crops.js';
import { STAGES } from '../config/stages.js';
import { h } from './dom.js';
import { icon } from './icons.js';

/** Полоса семян внизу. Выбранные семена фермер сажает в пустые грядки. */
export class SeedBar {
  constructor(game, ui) {
    this.game = game;
    this.tiles = CROP_IDS.map((id, i) => {
      const crop = CROPS[id];
      const el = h(
        'button.seed',
        {
          'data-id': id,
          onclick: () => {
            if (game.sim.isCropOpen(id)) game.selectSeed(id);
            else ui.toast(`${crop.name}: откроется на этапе «${STAGES[crop.stage].name}».`, 'lock');
          },
        },
        h('span.seed-face', {}, h('img.seed-image', { src: ui.thumbs.crops[id], alt: '', draggable: false }), h('span.seed-lock', { html: icon('lock') })),
        h('span.seed-name', {}, crop.name),
        h('span.seed-price', { html: `${icon('credits')}<b>${crop.seedPrice}</b>` }),
        h('kbd.seed-key', {}, i + 1),
      );
      return { id, el, crop, open: null };
    });
    this.el = h('nav.seeds', { 'aria-label': 'Семена' }, h('div.seeds-row', {}, this.tiles.map((tile) => tile.el)));
    // Колесо мыши двигает ленту в сторону, если культур больше, чем помещается
    this.el.addEventListener(
      'wheel',
      (e) => {
        if (this.el.scrollWidth <= this.el.clientWidth || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
        e.preventDefault();
        this.el.scrollLeft += e.deltaY;
      },
      { passive: false },
    );
  }

  update() {
    const { sim, seed } = this.game;
    for (const tile of this.tiles) {
      const { id, el, crop } = tile;
      const open = sim.isCropOpen(id);
      if (tile.open !== open) {
        if (tile.open === false) el.classList.add('is-fresh'); // только что открылась
        tile.open = open;
        el.classList.toggle('is-locked', !open);
        el.title = open ? `${crop.name}. ${crop.note} Зреет ${crop.growTime} с.` : `${crop.name}: этап «${STAGES[crop.stage].name}»`;
      }
      const selected = id === seed;
      if (selected) el.classList.remove('is-fresh');
      el.classList.toggle('is-selected', selected);
      el.setAttribute('aria-pressed', selected);
      el.classList.toggle('is-short', open && sim.state.credits < crop.seedPrice);
    }
  }

  /** На телефоне полоса прокручивается: показываем выбранную культуру. */
  reveal(id) {
    const tile = this.tiles.find((item) => item.id === id)?.el;
    if (!tile) return;
    // Прокручиваем только ленту, а не страницу: scrollIntoView сдвигал весь экран
    const box = this.el.getBoundingClientRect();
    const rect = tile.getBoundingClientRect();
    this.el.scrollBy({ left: rect.left + rect.width / 2 - (box.left + box.width / 2), behavior: 'smooth' });
  }
}
