const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const dataRoot = path.join(root, 'data');

const extensions = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.wav', '.mp3', '.mid', '.midi', '.json'
]);
const sourceExtensions = new Set([
  '.js', '.mjs', '.html', '.css', '.json', '.md'
]);

function walk(directory, result = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(fullPath, result);
    else result.push(fullPath);
  }
  return result;
}

function pngDimensions(buffer) {
  if (buffer.length < 24 || buffer.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function relative(file) {
  return path.relative(root, file).replaceAll(path.sep, '/');
}

const assets = walk(dataRoot).filter(file => extensions.has(path.extname(file).toLowerCase()));
const sourceFiles = walk(root).filter(file => {
  const rel = relative(file);
  return sourceExtensions.has(path.extname(file).toLowerCase()) &&
    !rel.startsWith('node_modules/') &&
    !rel.startsWith('dist/');
});

const sourceText = sourceFiles.map(file => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}).join('\n');

let totalBytes = 0;
let decodedBytes = 0;
const hashes = new Map();
const rows = [];

for (const file of assets) {
  const buffer = fs.readFileSync(file);
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');
  const rel = relative(file);
  const dimensions = pngDimensions(buffer);
  const bytes = dimensions ? dimensions.width * dimensions.height * 4 : 0;
  totalBytes += buffer.length;
  decodedBytes += bytes;

  const duplicates = hashes.get(hash) || [];
  duplicates.push(rel);
  hashes.set(hash, duplicates);

  rows.push({
    file: rel,
    fileBytes: buffer.length,
    decodedBytes: bytes,
    dimensions,
    referenced: sourceText.includes(rel) || sourceText.includes(`/${rel}`)
  });
}

const duplicateGroups = [...hashes.values()]
  .filter(group => group.length > 1)
  .sort((a, b) => b.length - a.length);
const unreferencedImages = rows
  .filter(row => !row.referenced && /\.(png|jpg|jpeg|webp)$/i.test(row.file))
  .sort((a, b) => b.fileBytes - a.fileBytes);
const largestDecoded = rows
  .filter(row => row.decodedBytes > 0)
  .sort((a, b) => b.decodedBytes - a.decodedBytes)
  .slice(0, 20);

const mb = bytes => +(bytes / 1048576).toFixed(2);

console.log(`Assets: ${rows.length}`);
console.log(`Archivo total: ${mb(totalBytes)} MB`);
console.log(`RGBA máximo estimado para PNG: ${mb(decodedBytes)} MB`);
console.log(`Duplicados por hash: ${duplicateGroups.length}`);
for (const group of duplicateGroups) console.log(`  ${group.join(' <=> ')}`);
console.log(`PNG/JPG/WebP sin referencia textual: ${unreferencedImages.length}`);
for (const row of unreferencedImages.slice(0, 50)) {
  console.log(`  ${row.file.padEnd(72)} ${mb(row.fileBytes)} MB`);
}
console.log('Mayores PNG decodificados:');
for (const row of largestDecoded) {
  console.log(`  ${row.file.padEnd(62)} ${row.dimensions.width}x${row.dimensions.height} = ${mb(row.decodedBytes)} MB`);
}
