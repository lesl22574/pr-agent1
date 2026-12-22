/** Подсказка у курсора: что на грядке и что сделает клик. */
import { CROP_BY_ID } from '../config/crops.js';
import { isNight } from '../game/clock.js';
import { h } from './dom.js';
import { icon } from './icons.js';

export function plotTooltip(game, index) {
  const { state } = game;
  const plot = state.plots[index];
  const action = game.plotAction(index);
  const check = action.type === 'wait' ? { ok: true } : game.checkAction(action);
  const crop = plot.crop ? CROP_BY_ID[plot.crop.id] : null;

  let title = 'Пустая грядка';
  let status = 'Готова к посадке';
  let hint = '';
  let progress = null;

  if (action.type === 'clear') {
    title = 'Каменистый участок';
    status = 'Можно расчистить под грядку';
    hint = `Клик — расчистить за ${action.cost} ${icon('coin')}`;
  } else if (action.type === 'plant') {
    const seed = CROP_BY_ID[action.cropId];
    hint = action.cost
      ? `Клик — посадить «${seed.name}» за ${action.cost} ${icon('coin')}`
      : `Клик — посадить «${seed.name}» в подарок от колонии`;
  } else {
    title = crop.name;
    progress = plot.crop.progress;
    const percent = Math.floor(progress * 100);
    if (action.type === 'harvest') {
      status = 'Урожай созрел!';
      hint = `Клик — собрать (+${crop.xp} ${icon('star')})`;
    } else if (action.type === 'water') {
      status = progress > 0 ? `Хочет пить · выросло на ${percent}%` : 'Ждёт первого полива';
      hint = `Клик — полить (−${action.cost} ${icon('drop')})`;
    } else {
      const boost = crop.nightBoost && isNight(state.clock.t) ? crop.nightBoost : 1;
      const untilReady = (1 - progress) * crop.growTime;
      const seconds = Math.ceil(Math.min(plot.crop.moisture, untilReady) / boost);
      status = `Растёт · ${percent}%`;
      hint = plot.crop.moisture < untilReady - 0.5 ? `Следующий полив через ${seconds} с` : `Созреет через ${seconds} с`;
    }
  }

  if (!check.ok) hint = check.reason;

  return `
    <div class="tip-title">${title}</div>
    <div class="tip-status">${status}</div>
    ${progress === null ? '' : `<div class="bar"><i style="width:${progress * 100}%"></i></div>`}
    <div class="tip-hint ${check.ok ? '' : 'soft'}">${hint}</div>`;
}

export function createTooltip(root) {
  const element = h('div', { class: 'tooltip panel', role: 'tooltip' });
  root.append(element);
  let lastHtml = '';

  return {
    show(html, x, y) {
      if (html !== lastHtml) {
        element.innerHTML = html;
        lastHtml = html;
      }
      element.classList.add('visible');
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      const left = Math.min(x + 18, window.innerWidth - width - 8);
      const top = y + 18 + height > window.innerHeight - 8 ? y - height - 14 : y + 18;
      element.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
    },
    hide() {
      element.classList.remove('visible');
    },
  };
}
