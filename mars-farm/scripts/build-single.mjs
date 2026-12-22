/**
 * Собирает всю игру в один файл play.html. Его можно открыть двойным щелчком —
 * без Node.js и локального сервера. Запуск: npm run build:single
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));

/** В один файл вшиваем только нужные начертания шрифтов: латиницу и кириллицу. */
const onlyUsedFonts = {
  name: 'mars-farm:only-used-fonts',
  enforce: 'pre',
  transform(code, id) {
    if (!id.includes('@fontsource') || !id.split('?')[0].endsWith('.css')) return null;
    return code.replace(/@font-face\s*{[^}]*}/g, (rule) =>
      /-(cyrillic|latin)-wght-normal\.woff2/.test(rule) ? rule : '',
    );
  },
};

const { output } = await build({
  root,
  logLevel: 'warn',
  plugins: [onlyUsedFonts],
  build: {
    write: false,
    assetsInlineLimit: () => true, // шрифты — внутрь CSS
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 2000,
  },
});

const script = output.find((file) => file.type === 'chunk' && file.isEntry).code;
const style = output.find((file) => file.fileName.endsWith('.css')).source;
const favicon = await readFile(new URL('../public/favicon.svg', import.meta.url), 'base64');

// Функции вместо строк замены: в коде встречаются «$&», которые String.replace понял бы по-своему
const html = output
  .find((file) => file.fileName === 'index.html')
  .source.replace(/\s*<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${style.replace(/<\/style/gi, '<\\/style')}</style>`)
  .replace('href="./favicon.svg"', () => `href="data:image/svg+xml;base64,${favicon}"`)
  .replace('</body>', () => `<script type="module">${script.replace(/<\/script/gi, '<\\/script')}</script>\n  </body>`);

await writeFile(new URL('../play.html', import.meta.url), html);
console.log(`play.html готов: ${Math.round(Buffer.byteLength(html) / 1024)} КБ`);
