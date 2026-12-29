import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Ścieżki względne: ten sam build działa w podkatalogu GitHub Pages i na własnej domenie.
  base: './',
  plugins: [react()],
  build: {
    // Sam silnik Three.js przekracza domyślny próg ostrzeżenia, dlatego ma osobny plik.
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
