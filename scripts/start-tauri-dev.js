// scripts/start-tauri-dev.js
// Lanza MesoBuilder en Tauri v2 (WebView2) aceptando -p / --pixi, -e / --naram y -f / --fullscreen.
const { spawn } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const params = new URLSearchParams();
const fullscreen = args.includes('-f') || args.includes('--fullscreen');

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

const env = { ...process.env };
if (fullscreen) env.MESO_FULLSCREEN = '1';

const tauriJs = path.join(ROOT, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
const child = spawn(process.execPath, [tauriJs, 'dev', '--config', configOverride], {
  cwd: ROOT,
  stdio: 'inherit',
  env
});

child.on('exit', (code) => {
  process.exitCode = code || 0;
});
