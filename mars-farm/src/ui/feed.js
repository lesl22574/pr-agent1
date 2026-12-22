/** Уведомления и всплывающие «+12» над грядками. */
import { h } from './dom.js';

export function createFeed(root) {
  const toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
  const floats = h('div', { class: 'floats' });
  root.append(floats, toasts);
  const recent = new Map();

  return {
    toast(html, kind = 'info', duration = 3200) {
      // Одно и то же сообщение не повторяем подряд
      const now = performance.now();
      if (now - (recent.get(html) ?? -1e9) < 1800) return;
      recent.set(html, now);
      const item = h('div', { class: `toast panel ${kind}`, html });
      toasts.append(item);
      while (toasts.children.length > 3) toasts.firstChild.remove();
      setTimeout(() => {
        item.classList.add('leaving');
        setTimeout(() => item.remove(), 350);
      }, duration);
    },

    float(position, html, kind = '') {
      const offset = (floats.children.length % 3) * 16;
      const item = h('div', { class: `float ${kind}`, html });
      item.style.left = `${position.x}px`;
      item.style.top = `${position.y - offset}px`;
      floats.append(item);
      setTimeout(() => item.remove(), 1500);
    },
  };
}
