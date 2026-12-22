import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  // Относительные пути — сборку можно выложить в любую папку (например, GitHub Pages).
  base: './',
  server: { host: '0.0.0.0', port: 5173, allowedHosts: ['.e2b.app'] },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: ['.e2b.app'] },
  build:
    mode === 'single'
      ? // Для play.html: всё, включая шрифты, в одном файле (см. scripts/single-file.js).
        { outDir: 'dist-single', assetsInlineLimit: () => true, modulePreload: false, chunkSizeWarningLimit: 2000 }
      : { chunkSizeWarningLimit: 900 },
}));
