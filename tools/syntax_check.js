const { execFileSync } = require('child_process');
const path = require('path');
const file = path.join(__dirname, '..', 'engine', 'game-engine.js');
try {
  execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  console.log('Syntax OK');
} catch (e) {
  console.error('Syntax error:', e.stderr ? e.stderr.toString().trim() : e.message);
  process.exitCode = 1;
}
