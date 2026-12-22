import { defineConfig } from 'vite';

export default defineConfig({
  // Относительные пути: собранную игру можно положить в любую папку сайта.
  base: './',
  // Почти весь размер — three.js, делить его на части нет смысла.
  build: { chunkSizeWarningLimit: 900 },
  server: {
    host: true,
    allowedHosts: true,
  },
  preview: {
    host: true,
    allowedHosts: true,
  },
});
