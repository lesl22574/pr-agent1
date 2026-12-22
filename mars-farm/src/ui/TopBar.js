import { STAGES } from '../config/stages.js';
import { WEATHER } from '../config/weather.js';
import { clamp } from '../core/math.js';
import { formatNumber, h, setText } from './dom.js';
import { icon } from './icons.js';

const dayPart = (t) => (t < 0.2 || t >= 0.85 ? 'Ночь' : t < 0.34 ? 'Утро' : t < 0.68 ? 'День' : 'Вечер');
const signed = (value) => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(1).replace('.', ',')} в секунду`;

/** Верхняя строка: ресурсы, этап озеленения, время и кнопки. */
export class TopBar {
  constructor(game, ui) {
    this.game = game;
    this.shownCredits = game.sim.state.credits;

    this.credits = this.#chip('credits', 'Кредиты');
    this.energy = this.#chip('energy', 'Энергия', true);
    this.water = this.#chip('water', 'Вода', true);

    this.stageName = h('span.stage-name');
    this.stageGoal = h('span.stage-goal');
    this.stageFill = h('i');
    this.stage = h(
      'button.facet.stage',
      { onclick: () => ui.toggle('stages'), title: 'Путь озеленения' },
      h('span.stage-icon', { html: icon('life') }),
      h('span.stage-text', {}, this.stageName, this.stageGoal),
      h('span.meter.meter-life', {}, this.stageFill),
    );

    this.clockIcon = h('span.clock-icon');
    this.clockText = h('span.clock-text');
    this.weather = h('span.clock-weather');
    this.speedButton = h('button.facet.tool.speed', { onclick: () => game.toggleSpeed(), title: 'Скорость времени (пробел)' });
    this.el = h(
      'header.top',
      {},
      h('div.resources', {}, this.credits.el, this.energy.el, this.water.el),
      this.stage,
      h(
        'div.tools',
        {},
        h('div.facet.clock', {}, this.clockIcon, h('span.clock-lines', {}, this.clockText, this.weather)),
        this.speedButton,
        h('button.facet.tool.photo', { onclick: () => game.setPhoto(true), title: 'Режим любования (P)', 'aria-label': 'Режим любования', html: icon('camera') }),
        h('button.facet.tool', { onclick: () => ui.toggle('menu'), title: 'Меню', 'aria-label': 'Меню', html: icon('menu') }),
      ),
    );
  }

  #chip(name, label, meter = false) {
    const value = h('b.chip-value');
    const fill = h('i');
    const el = h(
      'div.facet.chip',
      { 'data-kind': name, role: 'group', 'aria-label': label },
      h('span.chip-icon', { html: icon(name) }),
      h('span.chip-body', {}, value, meter && h('span.meter', {}, fill)),
    );
    return { el, value, fill, label };
  }

  /** Подпрыгивание плашки, когда ресурс прибавился. */
  bump(name) {
    const { el } = this[name];
    el.classList.remove('is-bump');
    void el.offsetWidth; // перезапускает анимацию
    el.classList.add('is-bump');
  }

  /** Каждый кадр: только плавный счётчик кредитов. */
  tick(dt) {
    const target = this.game.sim.state.credits;
    if (this.shownCredits === target) return;
    const step = Math.max(1, Math.abs(target - this.shownCredits) * dt * 7);
    this.shownCredits = Math.abs(target - this.shownCredits) <= step ? target : this.shownCredits + Math.sign(target - this.shownCredits) * step;
    setText(this.credits.value, formatNumber(this.shownCredits));
  }

  update() {
    const { sim } = this.game;
    const { state } = sim;
    setText(this.credits.value, formatNumber(this.shownCredits));

    const gauge = (chip, value, cap, rate) => {
      setText(chip.value, `${Math.floor(value)} / ${cap}`);
      chip.fill.style.width = `${clamp(value / cap) * 100}%`;
      chip.el.classList.toggle('is-low', value < cap * 0.15);
      chip.el.title = `${chip.label}: ${signed(rate)}`;
    };
    gauge(this.energy, state.energy, sim.energyCap, sim.energyRate);
    gauge(this.water, state.water, sim.waterCap, sim.waterRate);
    this.credits.el.title = 'Кредиты: их приносят продажи и заказы';

    const current = STAGES[state.stage];
    const next = STAGES[state.stage + 1];
    setText(this.stageName, current.name);
    setText(this.stageGoal, next ? `${Math.floor(state.life)} / ${next.life}` : 'Марс зеленеет!');
    this.stageFill.style.width = `${next ? clamp((state.life - current.life) / (next.life - current.life)) * 100 : 100}%`;

    const { dayTime } = sim;
    const night = dayTime < 0.2 || dayTime >= 0.82;
    if (this.night !== night) {
      this.night = night;
      this.clockIcon.innerHTML = icon(night ? 'moon' : 'sun');
    }
    setText(this.clockText, `Сол ${sim.sol} · ${dayPart(dayTime)}`);
    setText(this.weather, WEATHER[state.weather.type].name);
    setText(this.speedButton, `${this.game.speed}×`);
    this.speedButton.classList.toggle('is-on', this.game.speed > 1);
    this.speedButton.setAttribute('aria-label', `Скорость времени: ${this.game.speed}`);
  }
}
