import { defineConfig } from 'vite';

/**
 * Складывает всю игру в один файл dist/index.html.
 * Его можно открыть двойным щелчком, отправить другу или выложить на любой хостинг.
 */
function singleFile() {
  return {
    name: 'single-file',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = bundle['index.html'];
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
    rolldownOptions: { output: { codeSplitting: false } },
  },
  plugins: [singleFile()],
});
