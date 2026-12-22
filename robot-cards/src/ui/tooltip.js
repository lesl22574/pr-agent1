import { h } from './dom.js';

/**
 * Подсказки. Любому элементу внутри root достаточно атрибутов
 * data-tip-title и data-tip — подсказка появится при наведении, с клавиатуры
 * и по касанию.
 */
export function createTooltip(root) {
  const title = h('b', {});
  const text = h('span', {});
  const bubble = h('div', { class: 'tooltip', role: 'tooltip', id: 'tooltip' }, title, text);
  root.append(bubble);
  let owner = null;

  function show(target) {
    owner = target;
    title.textContent = target.dataset.tipTitle ?? '';
    text.textContent = target.dataset.tip;
    const box = target.getBoundingClientRect();
    const area = root.getBoundingClientRect();
    bubble.classList.add('tooltip--visible');
    const { offsetWidth: width, offsetHeight: height } = bubble;
    const left = Math.min(Math.max(8, box.left + box.width / 2 - width / 2), area.width - width - 8);
    const below = box.bottom + 10 + height < area.height;
    bubble.style.left = `${left}px`;
    bubble.style.top = `${below ? box.bottom + 10 : box.top - height - 10}px`;
  }

  function hide() {
    owner = null;
    bubble.classList.remove('tooltip--visible');
  }

  const find = (event) => event.target.closest?.('[data-tip]');
  root.addEventListener('pointerover', (event) => {
    const target = find(event);
    if (target) show(target);
    else if (event.pointerType === 'mouse') hide();
  });
  root.addEventListener('focusin', (event) => {
    const target = find(event);
    if (target?.matches(':focus-visible')) show(target);
  });
  root.addEventListener('focusout', hide);
  root.addEventListener('pointerdown', (event) => {
    if (owner && !find(event)) hide();
  });

  // Значок может исчезнуть вместе с состоянием, пока на него смотрят.
  new MutationObserver(() => owner && !owner.isConnected && hide()).observe(root, { childList: true, subtree: true });
}
