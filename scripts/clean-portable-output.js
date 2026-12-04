const fs = require('fs');
const path = require('path');

const outputDir = path.join(__dirname, '..', 'dist', 'portable');
for (const name of ['win-unpacked', 'builder-debug.yml']) {
  fs.rmSync(path.join(outputDir, name), { recursive: true, force: true });
}
