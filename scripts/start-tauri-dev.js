// scripts/start-tauri-dev.js
// Lanza MesoBuilder en Tauri v2 (WebView2) aceptando -p / --pixi y -e / --naram.
const { spawn } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const params = new URLSearchParams();

if (args.includes('-p') || args.includes('--pixi')) params.set('pixiTerrain', '1');
if (args.includes('-e') || args.includes('--naram') || args.includes('--dialog-engine')) params.set('naram', '1');
if (args.includes('--new-engine')) params.set('engine', 'new');
if (args.includes('--debug')) params.set('debug', '1');

const query = params.toString() ? `?${params.toString()}` : '?pixiTerrain=1';
const configOverride = JSON.stringify({
  build: {
    devUrl: `http://localhost:4321/${query}`
  }
});

const tauriJs = path.join(ROOT, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
const child = spawn(process.execPath, [tauriJs, 'dev', '--config', configOverride], {
  cwd: ROOT,
  stdio: 'inherit'
});

child.on('exit', (code) => {
  process.exitCode = code || 0;
});
