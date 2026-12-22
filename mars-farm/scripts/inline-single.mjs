// Встраивает собранные JS и CSS в один index.html в корне проекта.
// Игра после этого запускается просто открытием файла.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const htmlName = readdirSync('dist').find((f) => f.endsWith('.html'));
const assets = readdirSync('dist/assets');
const jsName = assets.find((f) => f.endsWith('.js'));
const cssName = assets.find((f) => f.endsWith('.css'));
if (!htmlName || !jsName || !cssName) throw new Error('Сборка не нашла HTML/JS/CSS в dist/');

let html = readFileSync(`dist/${htmlName}`, 'utf8');
const js = readFileSync(`dist/assets/${jsName}`, 'utf8');
const css = readFileSync(`dist/assets/${cssName}`, 'utf8');

html = html.replace(
  /<script[^>]*src="[^"]*"[^>]*><\/script>/,
  () => `<script type="module">${js.replace(/<\/script/g, '<\\/script')}</script>`
);
html = html.replace(/<link[^>]*rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`);

writeFileSync('index.html', html);
const kb = Math.round(html.length / 1024);
console.log(`Готово: index.html (${kb} КБ) — вся игра в одном файле, открывается двойным кликом.`);
