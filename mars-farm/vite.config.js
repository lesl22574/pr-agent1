import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: { input: 'dev.html' },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
  },
});
