/** Всплывающие цифры урона и подписи над роботами. */
import { h } from './dom.js';

export class Floaters {
  constructor(root) {
    this.layer = h('div.floaters', { 'aria-hidden': 'true' });
    root.append(this.layer);
    this.recent = 0;
  }

  spawn({ x, y }, text, variant = 'damage', { big = false } = {}) {
    // Разносим подряд идущие цифры, чтобы не слипались.
    const slot = this.recent++ % 4;
    const dx = [0, 52, -52, 24][slot];
    const dy = [0, 22, 34, -30][slot];
    // Не даём надписи заехать под верхние панели и за края экрана.
    const { innerWidth: width, innerHeight: height } = window;
    const left = Math.min(width - 90, Math.max(90, x + dx));
    const top = Math.min(height - 60, Math.max(Math.min(170, height * 0.26), y + dy));
    const element = h(`div.floater.floater--${variant}`, { style: { left: `${left}px`, top: `${top}px` }, html: text });
    if (big) element.classList.add('floater--big');
    element.addEventListener('animationend', () => element.remove());
    this.layer.append(element);
  }

  clear() {
    this.layer.replaceChildren();
  }
}
