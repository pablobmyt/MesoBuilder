const { spawn } = require('child_process');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const launchArgs = process.argv.slice(2);

const env = Object.assign({}, process.env, {
  MESOBUILDER_EXTERNAL_PATH: projectRoot
});

if (launchArgs.includes('-p') || launchArgs.includes('--pixi')) {
  env.MESOBUILDER_USE_PIXI = '1';
}

if (launchArgs.includes('-e') || launchArgs.includes('--naram') || launchArgs.includes('--dialog-engine')) {
  env.MESOBUILDER_USE_NARAM = '1';
}

const electronPath = require('electron');
const child = spawn(electronPath, [
  '--js-flags=--max-old-space-size=4096',
  projectRoot,
  ...launchArgs
], {
  cwd: projectRoot,
  env,
  stdio: 'inherit'
});

child.on('error', (error) => {
  console.error('No se pudo iniciar Electron:', error.message);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.exitCode = 1;
  } else {
    process.exitCode = code || 0;
  }
});
