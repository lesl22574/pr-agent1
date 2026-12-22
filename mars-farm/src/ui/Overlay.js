import { BUILDINGS, BUILDING_IDS } from '../config/buildings.js';
import { CROPS, CROP_IDS } from '../config/crops.js';
import { h, setText } from './dom.js';
import { icon } from './icons.js';

/** Всё, что появляется поверх сцены: подписи у грядок, всплывающие числа, сообщения и праздник этапа. */
export class Overlay {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.floats = h('div.floats');
    this.toasts = h('div.toasts', { role: 'status' });
    this.banner = h('div.banner', { hidden: true });

    this.labelTitle = h('b');
    this.labelText = h('span');
    this.labelFill = h('i');
    this.labelMeter = h('span.meter', {}, this.labelFill);
    this.label = h('div.label.facet', { hidden: true }, this.labelTitle, this.labelText, this.labelMeter);
    this.elements = [this.floats, this.label, this.toasts, this.banner];
    this.pinned = null;
  }

  /** Короткое сообщение внизу. Одинаковые подряд не повторяются. */
  toast(text, iconName = 'life') {
    if (this.toasts.lastChild?.textContent === text) return;
    const el = h('div.toast.facet', {}, h('span', { html: icon(iconName) }), h('span', {}, text));
    this.toasts.append(el);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    setTimeout(() => el.classList.add('is-leaving'), 4600);
    setTimeout(() => el.remove(), 5000);
  }

  /** Число, всплывающее над точкой мира: «+3» и картинка. */
  float({ x, y, z }, text, image) {
    const el = h('div.float', {}, image && h(image.startsWith('<') ? 'span' : 'img', image.startsWith('<') ? { html: image } : { src: image, alt: '' }), h('b', {}, text));
    const spot = this.game.world.toScreen(x, y, z);
    if (!spot.visible) return;
    el.style.left = `${spot.x}px`;
    el.style.top = `${spot.y}px`;
    el.addEventListener('animationend', () => el.remove());
    this.floats.append(el);
    while (this.floats.children.length > 24) this.floats.firstChild.remove();
  }

  /** Праздник нового этапа: название и всё, что открылось. */
  celebrate(index, stage) {
    const news = [
      ...CROP_IDS.filter((id) => CROPS[id].stage === index).map((id) => [this.ui.thumbs.crops[id], CROPS[id].name]),
      ...BUILDING_IDS.filter((id) => BUILDINGS[id].stage === index).map((id) => [this.ui.thumbs.buildings[id], BUILDINGS[id].name]),
    ];
    this.banner.replaceChildren(
      h('p.banner-kicker', {}, 'Планета меняется'),
      h('h2', {}, stage.name),
      h('p.banner-text', {}, stage.text),
      h('div.banner-news', {}, news.map(([src, name]) => h('span', {}, h('img', { src, alt: '' }), name))),
    );
    this.banner.hidden = false;
    this.banner.classList.remove('is-shown');
    void this.banner.offsetWidth;
    this.banner.classList.add('is-shown');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => (this.banner.hidden = true), 6500);
  }

  /** Закрепляет подпись у грядки на пару секунд: на телефоне нет курсора. */
  pin(bedId) {
    this.pinned = { bedId, until: performance.now() + 2600 };
  }

  /** Подпись у грядки под курсором следует за ней на экране. */
  tick() {
    const { world, sim, seed } = this.game;
    if (this.pinned && performance.now() > this.pinned.until) this.pinned = null;
    const bedId = world.hovered?.kind === 'bed' ? world.hovered.id : this.pinned?.bedId;
    const bed = bedId && sim.state.beds[bedId];
    this.label.hidden = !bed || this.ui.isHidden;
    if (this.label.hidden) return;

    const view = world.beds.byId[bedId];
    const spot = world.toScreen(view.x, world.beds.topOf(view) + 0.75, view.z);
    this.label.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px) translate(-50%, -100%)`;

    const action = sim.bedAction(bedId);
    const crop = CROPS[bed.crop];
    setText(this.labelTitle, crop ? crop.name : 'Свободная грядка');
    this.labelMeter.hidden = !crop;
    if (!crop) setText(this.labelText, `Посадить: ${CROPS[seed].name.toLowerCase()}`);
    else if (action === 'harvest') setText(this.labelText, 'Урожай созрел');
    else if (bed.moisture <= 0) setText(this.labelText, 'Пора полить');
    else {
      const speed = sim.domeOf(bedId).growth * (sim.state.powered ? 1 : 0.5);
      const left = Math.ceil(((1 - bed.growth) * crop.growTime) / speed);
      setText(this.labelText, action === 'water' ? `Ещё ${left} с, можно полить` : `Ещё ${left} с`);
    }
    if (crop) this.labelFill.style.width = `${bed.growth * 100}%`;
  }
}
