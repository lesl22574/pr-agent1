import { copyFileSync, rmSync } from 'node:fs';
import { defineConfig } from 'vite';

/**
 * Складывает всю игру в один файл.
 * Исходная страница app.html собирается в dist/index.html и копируется в корень проекта как index.html:
 * его можно открыть двойным щелчком, загрузить на любой хостинг или на Яндекс Игры как есть.
 */
function singleFile() {
  return {
    name: 'single-file',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = bundle['app.html'];
      for (const [name, file] of Object.entries(bundle)) {
        if (name.endsWith('.js')) {
          const code = file.code.replaceAll('</script', '<\\/script');
          html.source = html.source
            .replace(new RegExp(`\\s*<script[^>]*src="[^"]*${file.fileName}"[^>]*></script>`), '')
            .replace('</body>', () => `<script type="module">${code}</script>\n  </body>`);
          delete bundle[name];
        } else if (name.endsWith('.css')) {
          html.source = html.source.replace(
            new RegExp(`<link[^>]*href="[^"]*${file.fileName}"[^>]*>`),
            () => `<style>${file.source}</style>`,
          );
          delete bundle[name];
        }
      }
    },
    closeBundle() {
      // Rolldown не даёт переименовывать файлы в bundle, поэтому переносим результат здесь
      const built = new URL('./dist/app.html', import.meta.url);
      copyFileSync(built, new URL('./dist/index.html', import.meta.url));
      copyFileSync(built, new URL('./index.html', import.meta.url));
      rmSync(built);
    },
  };
}

export default defineConfig({
  base: './',
  // host: true и allowedHosts: true — чтобы игру можно было открыть с телефона или через прокси-предпросмотр
  server: { host: true, port: 5173, allowedHosts: true },
  preview: { host: true, port: 4173, allowedHosts: true },
  build: {
    target: 'es2022',
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    chunkSizeWarningLimit: 2000,
    modulePreload: false,
    rolldownOptions: {
      input: 'app.html',
      output: { codeSplitting: false },
    },
  },
  plugins: [singleFile()],
});
