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

const dirs = ['engine', 'data', 'docs', 'miniJuegos', 'config'];
for (const dir of dirs) {
  const src = path.join(ROOT, dir);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(DIST, dir), {
      recursive: true,
      filter: (p) => !/\.(exe|zip|7z)$/i.test(p)
    });
  }
}

// Favicon para el dist-tauri (Tauri prohíbe una carpeta `src-tauri/` dentro de frontendDist)
const favSrc = path.join(ROOT, 'src-tauri', 'icons', '32x32.png');
if (fs.existsSync(favSrc)) {
  fs.copyFileSync(favSrc, path.join(DIST, 'favicon.png'));
}
const distHtml = path.join(DIST, 'index.html');
if (fs.existsSync(distHtml)) {
  const html = fs.readFileSync(distHtml, 'utf8').replace('src-tauri/icons/32x32.png', 'favicon.png');
  fs.writeFileSync(distHtml, html, 'utf8');
}

// Tauri prohíbe tener una carpeta `node_modules/` dentro de frontendDist,
// así que copiamos las 4 libs de Pixi en `vendor/` y reescribimos sus rutas sólo en dist-tauri.
const pixiFiles = [
  'pixi.js/dist/pixi.min.js',
  'pixi.js/dist/packages/unsafe-eval.min.js',
  'tweedle.js/dist/tweedle.umd.min.js',
  '@pixi/ui/dist/pixi-ui.js'
];
for (const rel of pixiFiles) {
  const src = path.join(ROOT, 'node_modules', rel);
  if (fs.existsSync(src)) {
    const dest = path.join(DIST, 'vendor', rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

for (const jsRel of ['engine/pixi-hud.js', 'engine/pixi-terrain-renderer.js']) {
  const target = path.join(DIST, jsRel);
  if (fs.existsSync(target)) {
    const content = fs.readFileSync(target, 'utf8').replace(/node_modules\//g, 'vendor/');
    fs.writeFileSync(target, content, 'utf8');
  }
}

console.log('[prepare-tauri-dist] dist-tauri/ listo (sin node_modules).');
