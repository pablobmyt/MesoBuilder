const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL, fileURLToPath } = require('node:url');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'engine', 'pixi-terrain-renderer.js'), 'utf8');
const declarations = source.slice(0, source.indexOf('const ENABLED_QUERY')).replace(/^import .*;\r?\n/gm, '');
const urls = vm.runInNewContext(declarations + '\n[PIXI_MODULE_URL, PIXI_UNSAFE_EVAL_URL]');
const page = pathToFileURL(path.join(root, 'index.html'));

for (const url of urls) {
  const resolved = fileURLToPath(new URL(url, page));
  assert.ok(resolved.startsWith(path.join(root, 'node_modules') + path.sep),
    `Pixi debe cargarse desde el proyecto: ${resolved}`);
  assert.ok(fs.existsSync(resolved), `Falta el recurso Pixi: ${resolved}`);
}

console.log('Las rutas de Pixi resuelven desde index.html en Electron.');
