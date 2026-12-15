import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Point this at your NestJS API
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: true } },
  },
});
