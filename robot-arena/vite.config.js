import { defineConfig } from 'vite';

// Разрешаем открывать игру через песочницу-превью (*.e2b.app) и по локальной сети.
const server = { host: '0.0.0.0', allowedHosts: ['.e2b.app'] };

export default defineConfig({
  base: './',
  server: { ...server, port: 5173 },
  preview: { ...server, port: 4173 },
  build: { chunkSizeWarningLimit: 900 },
});
