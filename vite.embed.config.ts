import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { toShadowCss } from './src/engine/shadowCss';

const OUT_DIR = 'dist-embed';
const SAMPLES = ['yard-1-before.jpg', 'yard-2-before.jpg'];

/** Podmienia style strony na wersję do Shadow DOM, zanim Vite je zminimalizuje. */
const shadowStyles: Plugin = {
  name: 'garazstudio-shadow-styles',
  enforce: 'pre',
  transform: (code, id) => (/\/src\/styles\.css(\?|$)/.test(id) ? toShadowCss(code) : null),
};

/** Kładzie przykładowe zdjęcia działek obok skryptu, bo stamtąd pobiera je widget. */
const copySamples: Plugin = {
  name: 'garazstudio-copy-samples',
  closeBundle: () => {
    mkdirSync(resolve(OUT_DIR, 'samples'), { recursive: true });
    for (const file of SAMPLES) copyFileSync(resolve('public/samples', file), resolve(OUT_DIR, 'samples', file));
  },
};

/** Jeden plik do wklejenia na dowolną stronę: React, Three.js, style i fonty w środku. */
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [shadowStyles, react(), copySamples],
  // Polskie znaki zapisane jako \uXXXX działają także na serwerze, który podaje złe kodowanie pliku.
  esbuild: { charset: 'ascii' },
  build: {
    outDir: OUT_DIR,
    emptyOutDir: true,
    modulePreload: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      input: 'src/embed.tsx',
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'garazstudio-embed.js',
      },
    },
  },
});
