/**
 * Короткая запись для создания элементов:
 *   h('button', { class: 'button', onclick }, 'Начать')
 *
 * Свойства on* становятся обработчиками, остальное — атрибутами.
 * Дети: элементы, строки, числа, вложенные массивы; null и false пропускаются.
 */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value);
    else if (name === 'style') for (const [key, item] of Object.entries(value)) element.style.setProperty(key, item);
    else element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

/** Ждёт следующего кадра, чтобы сработали CSS-переходы нового элемента. */
export const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
