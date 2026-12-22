import { el } from './dom.js';

/** Всплывающие числа и надписи над роботами. */
export class Popups {
  constructor(root, stage) {
    this.layer = el('div', { class: 'popups', 'aria-live': 'polite' });
    root.append(this.layer);
    this.stage = stage;
    this.recent = 0;
  }

  show(worldPoint, text, kind = 'info') {
    const { x, y } = this.stage.project(worldPoint);
    // Соседние надписи разносим, чтобы они не накладывались.
    this.recent = (this.recent + 1) % 4;
    const node = el('span', { class: `popup popup--${kind}` }, text);
    node.style.left = `${x + (this.recent - 1.5) * 26}px`;
    node.style.top = `${y - this.recent * 10}px`;
    this.layer.append(node);
    node.addEventListener('animationend', () => node.remove());
  }

  clear() {
    this.layer.replaceChildren();
  }
}
