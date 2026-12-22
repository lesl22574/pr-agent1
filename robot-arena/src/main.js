import '@fontsource/russo-one';
import '@fontsource-variable/exo-2';
import './styles.css';
import { App } from './app.js';

const canvas = document.querySelector('#scene');
const ui = document.querySelector('#ui');

try {
  const app = new App({ canvas, ui });
  // Удобно для отладки в консоли во время разработки.
  if (import.meta.env.DEV) window.__arena = app;
} catch (error) {
  console.error(error);
  ui.innerHTML = '<p class="fallback">Для игры нужен браузер с поддержкой WebGL 2. Откройте страницу в свежей версии Chrome, Firefox, Edge или Safari.</p>';
}
document.querySelector('#boot')?.remove();
