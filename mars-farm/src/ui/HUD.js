import { CROPS, CROP_LIST } from '../data/crops.js';
import { CONFIG } from '../config.js';

// Интерфейс: ресурсы, карточки культур, тултип, тосты, кнопки.
export class HUD {
  constructor(game) {
    this.game = game;
    this.el = {
      credits: document.getElementById('res-credits'),
      water: document.getElementById('res-water'),
      energy: document.getElementById('res-energy'),
      oxygen: document.getElementById('res-oxygen'),
      day: document.getElementById('res-day'),
      tooltip: document.getElementById('tooltip'),
      cards: document.getElementById('crop-cards'),
      toasts: document.getElementById('toasts'),
      help: document.getElementById('help'),
      pauseBtn: document.getElementById('btn-pause'),
      speedBtn: document.getElementById('btn-speed'),
    };
    this.buildCards();
    this.bindButtons();
    this.refresh();
  }

  buildCards() {
    this.el.cards.innerHTML = '';
    for (const crop of CROP_LIST) {
      const btn = document.createElement('button');
      btn.className = 'crop-card' + (crop.id === this.game.selectedCrop ? ' selected' : '');
      btn.dataset.crop = crop.id;
      btn.innerHTML = `
        <img class="crop-art" src="./assets/crops/${crop.id}.svg" alt="${crop.name}" />
        <span class="crop-info">
          <span class="name">${crop.name}</span>
          <span class="meta">${crop.desc}</span>
          <span class="meta crop-cost"><img src="./assets/icons/coin.svg" alt="">${crop.cost}<img src="./assets/icons/water.svg" alt="">${crop.water} → +${crop.reward}<img src="./assets/icons/coin.svg" alt=""></span>
          <span class="stock-label">Склад: <b data-stock="${crop.id}">0</b></span>
        </span>`;
      btn.addEventListener('click', () => {
        this.game.selectedCrop = crop.id;
        this.el.cards.querySelectorAll('.crop-card').forEach(c =>
          c.classList.toggle('selected', c.dataset.crop === crop.id));
      });
      this.el.cards.appendChild(btn);
    }
  }

  bindButtons() {
    this.el.pauseBtn.addEventListener('click', () => {
      this.game.paused = !this.game.paused;
      this.el.pauseBtn.classList.toggle('is-paused', this.game.paused);
      this.toast(this.game.paused ? 'Пауза' : 'Продолжаем');
    });
    this.el.speedBtn.addEventListener('click', () => {
      this.game.speed = this.game.speed === 1 ? 2 : this.game.speed === 2 ? 4 : 1;
      this.el.speedBtn.textContent = this.game.speed + '×';
    });
    document.getElementById('btn-help').addEventListener('click', () => this.el.help.classList.remove('hidden'));
    document.getElementById('btn-close-help').addEventListener('click', () => this.el.help.classList.add('hidden'));
    this.el.help.addEventListener('click', (e) => { if (e.target === this.el.help) this.el.help.classList.add('hidden'); });
    document.querySelectorAll('.build-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const building = btn.dataset.build;
        if (building === 'greenhouse') {
          this.game.buildMode = this.game.buildMode === building ? null : building;
          this.toast(this.game.buildMode ? 'Выберите ячейку для новой теплицы' : 'Строительство отменено');
          this.refresh();
        } else {
          this.game.purchase(building);
        }
      });
    });
  }

  refresh() {
    const g = this.game;
    this.el.credits.textContent = Math.floor(g.credits);
    this.el.water.textContent = Math.floor(g.water);
    this.el.energy.textContent = `${Math.floor(g.energy)}/${CONFIG.energyCapacity}`;
    this.el.oxygen.textContent = Math.floor(g.oxygen);
    this.el.day.textContent = `День ${g.day}`;
    document.querySelectorAll('[data-stock]').forEach((stock) => {
      stock.textContent = g.inventory[stock.dataset.stock] ?? 0;
    });
    const costs = CONFIG.buildingCosts;
    const solarCost = Math.round(costs.solar * (1 + g.solarCount * 0.45));
    const extractorCost = Math.round(costs.extractor * (1 + g.extractorCount * 0.45));
    document.querySelectorAll('.build-btn').forEach((btn) => {
      const kind = btn.dataset.build;
      const cost = kind === 'greenhouse' ? costs.greenhouse : kind === 'solar' ? solarCost : extractorCost;
      const label = btn.querySelector('b');
      if (label) label.innerHTML = `<img src="./assets/icons/coin.svg" alt="">${cost}`;
      btn.classList.toggle('selected', g.buildMode === kind);
      btn.classList.toggle('disabled', g.credits < cost);
    });
    const sunlight = CONFIG.solarNightOutput
      + (CONFIG.solarDayOutput - CONFIG.solarNightOutput) * g.daylight;
    const greenhouses = g.farm.plots.filter((plot) => plot.hasGreenhouse).length;
    const hint = document.getElementById('economy-hint');
    hint.innerHTML = `<img class="hint-icon" src="./assets/icons/sun.svg" alt=""> ${g.solarCount} пан. · <img class="hint-icon" src="./assets/icons/energy.svg" alt=""> ${sunlight.toFixed(1)}/с<br>`
      + `<img class="hint-icon" src="./assets/icons/water.svg" alt=""> ${g.extractorCount} добыт. · ${greenhouses} теплиц · ночью рост медленнее`;
    // Карточки недоступных культур приглушаем
    this.el.cards.querySelectorAll('.crop-card').forEach(card => {
      const crop = CROPS[card.dataset.crop];
      card.classList.toggle('disabled', g.credits < crop.cost || g.water < crop.water);
    });
  }

  refreshThrottled() {
    const now = performance.now();
    if (!this._lastRefresh || now - this._lastRefresh > 200) {
      this._lastRefresh = now;
      this.refresh();
    }
  }

  updateTooltip(plot, mouse) {
    if (!plot || !mouse) { this.el.tooltip.classList.add('hidden'); return; }
    this.el.tooltip.innerHTML = plot.describe();
    this.el.tooltip.style.left = mouse.x + 'px';
    this.el.tooltip.style.top = mouse.y + 'px';
    this.el.tooltip.classList.remove('hidden');
  }

  toast(text, kind = '') {
    const t = document.createElement('div');
    t.className = 'toast ' + kind;
    t.textContent = text;
    this.el.toasts.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .4s'; }, 2200);
    setTimeout(() => t.remove(), 2700);
  }

  bump(id) {
    const map = { credits: this.el.credits, water: this.el.water, oxygen: this.el.oxygen };
    const el = map[id];
    if (!el) return;
    el.closest('.res').classList.remove('bump');
    void el.offsetWidth;
    el.closest('.res').classList.add('bump');
  }
}
