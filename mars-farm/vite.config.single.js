import { defineConfig } from 'vite';

// Сборка для одного файла: vite собирает в dist/, затем scripts/inline-single.mjs
// встраивает JS и CSS прямо в HTML. Итоговый index.html открывается двойным
// кликом — без сервера, установки и интернета.

export default defineConfig({
  build: {
    outDir: 'dist',
    assetsInlineLimit: 100000000, // шрифты — в base64 внутрь CSS
    cssCodeSplit: false,
    rollupOptions: { input: 'dev.html' },
  },
});
