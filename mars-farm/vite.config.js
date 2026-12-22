import { defineConfig } from 'vite';

export default defineConfig({
  // Относительные пути: сборку из dist/ можно выложить в любую папку сайта.
  base: './',
  // Сервер виден в локальной сети (удобно проверять игру с телефона)
  // и в онлайн-превью на *.e2b.app.
  server: { host: true, allowedHosts: ['.e2b.app'] },
  preview: { host: true, allowedHosts: ['.e2b.app'] },
  build: {
    chunkSizeWarningLimit: 900,
  },
});
