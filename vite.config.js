import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative asset paths so the build works on GitHub Pages or any static host
  build: { chunkSizeWarningLimit: 1200 },
});
