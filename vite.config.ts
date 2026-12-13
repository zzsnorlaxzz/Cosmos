import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
export default defineConfig(({ mode }) => ({
  base: mode === 'pages' ? '/Cosmos/' : '/',
  plugins: [react()], server: { host: '127.0.0.1' }, preview: { host: '127.0.0.1' },
  build: { outDir: mode === 'pages' ? 'dist-pages' : 'dist', assetsDir: 'site/assets', chunkSizeWarningLimit: 1700,
    rolldownOptions: { input: fileURLToPath(new URL('./app.html', import.meta.url)) } },
}));
