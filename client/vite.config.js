import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev: клиент на :5173, API и фото проксируются на сервер :3000 -
// те же пути /api и /uploads, что в проде (неделя 2: vite build -> nginx).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/uploads': 'http://localhost:3000',
    },
  },
});