/** Składa instalowalną paczkę dist-embed/garazstudio-wp.zip. Najpierw uruchom `npm run build:embed`. */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN = 'garazstudio-wp';
const PLUGINS_DIR = join(ROOT, 'wordpress');
const ASSETS_DIR = join(PLUGINS_DIR, PLUGIN, 'assets');
const ZIP = join(ROOT, 'dist-embed', `${PLUGIN}.zip`);

const FILES = [
  ['dist-embed/garazstudio-embed.js', 'garazstudio-embed.js'],
  ['public/samples/yard-1-before.jpg', 'samples/yard-1-before.jpg'],
  ['public/samples/yard-2-before.jpg', 'samples/yard-2-before.jpg'],
];

for (const [source] of FILES) {
  if (!existsSync(join(ROOT, source))) {
    console.error(`Brak pliku ${source}. Uruchom najpierw: npm run build:embed`);
    process.exit(1);
  }
}

// Folder powstaje w całości z builda, więc stare pliki nie zostaną w paczce.
rmSync(ASSETS_DIR, { recursive: true, force: true });
mkdirSync(join(ASSETS_DIR, 'samples'), { recursive: true });
for (const [source, target] of FILES) copyFileSync(join(ROOT, source), join(ASSETS_DIR, target));

// `zip` dopisuje do istniejącego archiwum. Katalog główny w paczce musi się nazywać tak jak wtyczka.
rmSync(ZIP, { force: true });
execFileSync('zip', ['-r', '-q', '-X', ZIP, PLUGIN, '-x', '*.DS_Store', '*/.*'], { cwd: PLUGINS_DIR, stdio: 'inherit' });

console.log(`Gotowe: dist-embed/${PLUGIN}.zip (${Math.round(statSync(ZIP).size / 1024)} KB)`);
