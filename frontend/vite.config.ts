import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: false,
      },
      '/oauth2': {
        target: 'http://localhost:8080',
        changeOrigin: false,
      },
      '/login': {
        target: 'http://localhost:8080',
        changeOrigin: false,
        bypass(req) {
          if (req.url === '/login' || req.url?.startsWith('/login?')) {
            return '/index.html';
          }
        },
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          query: ['@tanstack/react-query'],
          motion: ['motion', 'lenis'],
          charts: ['recharts'],
        },
      },
    },
  },
});
