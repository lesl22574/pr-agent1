/**
 * Маленький помощник для создания элементов:
 *   h('button.big', { onclick: save, title: 'Сохранить' }, 'Готово', другойЭлемент)
 * Строки — это текст, а не HTML. Для готовой разметки (например, иконок) есть свойство html.
 */
export function h(selector, props = {}, ...children) {
  const [tag, ...classes] = selector.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;
    if (key === 'html') el.innerHTML = value;
    else if (key === 'style') for (const [name, v] of Object.entries(value)) el.style.setProperty(name, v);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key in el && !key.includes('-')) el[key] = value;
    else if (value !== false) el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return el;
}

/** Меняет текст, только если он действительно другой: так браузеру меньше работы. */
export function setText(el, text) {
  const value = String(text);
  if (el.textContent !== value) el.textContent = value;
}

const lastHtml = new WeakMap();

/** То же для готовой разметки. */
export function setHtml(el, html) {
  if (lastHtml.get(el) === html) return;
  lastHtml.set(el, html);
  el.innerHTML = html;
}

/** Кнопка, которая переспрашивает: действие выполнится только после второго нажатия. */
export function askButton(selector, text, question, action) {
  const button = h(selector, {
    onclick: () => {
      if (button.dataset.sure) {
        action();
        return;
      }
      button.dataset.sure = '1';
      setText(button, question);
      setTimeout(() => {
        delete button.dataset.sure;
        setText(button, text);
      }, 5000);
    },
  }, text);
  return button;
}

/** Собирает подпись из чисел: 1 минута, 2 минуты, 5 минут. */
export function plural(count, one, few, many) {
  const n = Math.abs(count) % 100;
  const last = n % 10;
  if (n > 10 && n < 20) return many;
  if (last === 1) return one;
  return last > 1 && last < 5 ? few : many;
}

const formatter = new Intl.NumberFormat('ru-RU');
export const formatNumber = (value) => formatter.format(Math.round(value));
