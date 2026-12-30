import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * В dev-режиме запросы /api/* проксируются на локальный сервер Netlify
 * Functions (functions/scripts/dev-server.mjs, порт 8888), чтобы cookie
 * сессии оставалась same-origin.
 *
 * Запуск бэкенда: npm --prefix functions run dev:api
 * Переопределить цель можно через VITE_DEV_API_PROXY_TARGET.
 */
const DEV_API_PROXY_TARGET = process.env.VITE_DEV_API_PROXY_TARGET || 'http://127.0.0.1:8888';

const apiProxy = {
  '/api': {
    target: DEV_API_PROXY_TARGET,
    changeOrigin: false,
    rewrite: (requestPath: string) => requestPath.replace(/^\/api/, ''),
  },
};

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@shared': path.resolve(__dirname, 'shared'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: apiProxy,
  },
  preview: {
    port: 4173,
    strictPort: true,
    proxy: apiProxy,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          // Firebase JS SDK используется только для чтения publicStats/season3.
          firebase: ['firebase/app', 'firebase/firestore'],
        },
      },
    },
  },
});
