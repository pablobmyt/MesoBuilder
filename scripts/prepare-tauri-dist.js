// scripts/prepare-tauri-dist.js
// Prepara la carpeta dist-tauri/ con los archivos del juego para tauri build.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist-tauri');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

const rootFiles = [
  'index.html',
  'game.js',
  'styles.css',
  'ui-kit.css',
  'version.properties'
];

for (const file of rootFiles) {
  const src = path.join(ROOT, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(DIST, file));
  }
}

const dirs = ['engine', 'data', 'docs', 'miniJuegos'];
for (const dir of dirs) {
  const src = path.join(ROOT, dir);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(DIST, dir), {
      recursive: true,
      filter: (p) => !/\.(exe|zip|7z)$/i.test(p)
    });
  }
}

const pixiFiles = [
  'node_modules/pixi.js/dist/pixi.min.js',
  'node_modules/pixi.js/dist/packages/unsafe-eval.min.js',
  'node_modules/tweedle.js/dist/tweedle.umd.min.js',
  'node_modules/@pixi/ui/dist/pixi-ui.js'
];
for (const rel of pixiFiles) {
  const src = path.join(ROOT, rel);
  if (fs.existsSync(src)) {
    const dest = path.join(DIST, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

console.log('[prepare-tauri-dist] dist-tauri/ listo.');
