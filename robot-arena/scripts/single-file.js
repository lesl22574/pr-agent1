/**
 * Склеивает сборку из dist-single/ в один файл play.html.
 * Его можно открыть двойным щелчком: без установки и сервера.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const dist = new URL('dist-single/', root);
const read = (path, base = dist) => readFileSync(new URL(path, base), 'utf8');

/** Заменяет тег и проверяет, что он действительно нашёлся. */
function replaceTag(html, pattern, build) {
  if (!pattern.test(html)) throw new Error(`Не найден тег по шаблону ${pattern}`);
  // Функция вместо строки: символы `$` в коде не должны трактоваться особо.
  return html.replace(pattern, (_, path) => build(path));
}

let html = read('index.html');
html = replaceTag(html, /<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/, (path) => `<script type="module">${read(path).replace(/<\/script/gi, '<\\/script')}</script>`);
html = replaceTag(html, /<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/, (path) => `<style>${read(path)}</style>`);
const icon = Buffer.from(read('public/favicon.svg', root)).toString('base64');
html = replaceTag(html, /href="\.\/(favicon\.svg)"/, () => `href="data:image/svg+xml;base64,${icon}"`);

writeFileSync(new URL('play.html', root), html);
console.log(`play.html готов: ${(Buffer.byteLength(html) / 1024).toFixed(0)} КБ → ${fileURLToPath(new URL('play.html', root))}`);
