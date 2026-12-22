import { defineConfig } from 'vite';

export default defineConfig({
  // Относительные пути — сборку можно выложить в любую папку (например, GitHub Pages).
  base: './',
  server: { host: '0.0.0.0', port: 5173, allowedHosts: ['.e2b.app'] },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: ['.e2b.app'] },
  build: { chunkSizeWarningLimit: 900 },
});
