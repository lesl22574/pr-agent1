import { defineConfig } from 'vite';

export default defineConfig({
  // Относительные пути: сборку из dist/ можно выложить в любую папку сайта.
  base: './',
  // Сервер виден в локальной сети (удобно проверять игру с телефона)
  // и в онлайн-превью на *.e2b.app.
  server: { host: true, allowedHosts: ['.e2b.app'] },
  preview: { host: true, allowedHosts: ['.e2b.app'] },
  // play.html — уже собранная игра, при разработке её сканировать не нужно
  optimizeDeps: { entries: ['index.html'] },
  build: {
    chunkSizeWarningLimit: 900,
  },
});
