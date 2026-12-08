const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const viewsFile = path.join(root, 'data', 'entity-views.json');
const pixelsFile = path.join(root, 'data', 'entity-pixels.json');
const viewsRoot = JSON.parse(fs.readFileSync(viewsFile, 'utf8'));
const pixels = JSON.parse(fs.readFileSync(pixelsFile, 'utf8'));
const views = viewsRoot.entidades || viewsRoot;
const library = pixels.icons || pixels;

const expectedCustom = {
  soviet_block: 'data/sheets/Soviet_Block.png',
  soviet_superblock: 'data/sheets/Superblock.png',
  soviet_superblock_b: 'data/sheets/Superblock.png',
  checkpoint_gate: 'data/sheets/SpriteGeneral.png',
  guard_booth: 'data/sheets/SpriteGeneral.png',
  crate_stack: 'data/sheets/SpriteGeneral.png',
  soviet_monument: 'data/sheets/SpriteGeneral.png',
  soviet_streetlight: 'data/sheets/SpriteGeneral.png',
  ussr_flag: 'data/sheets/SpriteGeneral.png'
};

const fallbackKeys = [
  'party_hq', 'collective_farm', 'factory', 'state_warehouse',
  'state_clinic', 'steel_foundry', 'commissar', 'concrete_road'
];

function pngSize(file) {
  const buffer = fs.readFileSync(file);
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20)
  };
}

let failures = 0;
for (const [key, expectedSheet] of Object.entries(expectedCustom)) {
  const entry = views[key];
  const labels = [];
  if (!entry) {
    failures++;
    console.log(`[FALTA] ${key}: no existe en entity-views.json`);
    continue;
  }
  if (entry.sistema !== 'nuevo') labels.push('sistema antiguo');
  const sheet = entry.hoja || entry.vistas?.sup?.hoja || entry.vistas?.iso?.hoja;
  if (sheet !== expectedSheet) labels.push(`hoja ${sheet || '(ninguna)'}`);
  for (const view of ['sup', 'iso']) {
    if (!entry.vistas?.[view]) labels.push(`sin ${view}`);
  }
  const sheetFile = path.join(root, expectedSheet);
  if (!fs.existsSync(sheetFile)) {
    labels.push('PNG ausente');
  } else {
    const size = pngSize(sheetFile);
    for (const [view, rect] of Object.entries(entry.vistas || {})) {
      if (!rect || rect.x < 0 || rect.y < 0 || rect.w <= 0 || rect.h <= 0 ||
          rect.x + rect.w > size.width || rect.y + rect.h > size.height) {
        labels.push(`recorte ${view} fuera del PNG`);
      }
    }
  }
  if (key === 'soviet_fighter_jet' &&
      Object.keys(entry.animaciones || {}).length !== 24) {
    labels.push('faltan clips direccionales');
  }
  if (labels.length) {
    failures++;
    console.log(`[ERROR] ${key}: ${labels.join('; ')}`);
  } else {
    console.log(`[OK]    ${key}: vistas sup/iso${key === 'soviet_fighter_jet' ? ' + 24 animaciones' : ''}`);
  }
}

for (const key of fallbackKeys) {
  const fallback = library[key];
  if (!fallback || !(fallback.pixels || []).length) {
    failures++;
    console.log(`[FALTA] ${key}: tampoco tiene sprite de respaldo`);
  } else {
    console.log(`[BASE]  ${key}: sprite clásico disponible`);
  }
}

const engineSource = fs.readFileSync(path.join(root, 'engine', 'game-engine.js'), 'utf8');
if (!engineSource.includes('buildSovietFighterJetViewDefinition') ||
    !engineSource.includes('data/sheets/soviet_fighter_jet.png')) {
  failures++;
  console.log('[FALTA] soviet_fighter_jet: falta el registro canónico de la hoja');
} else if (!fs.existsSync(path.join(root, 'data', 'sheets', 'soviet_fighter_jet.png'))) {
  failures++;
  console.log('[FALTA] soviet_fighter_jet: PNG ausente');
} else {
  console.log('[OK]    soviet_fighter_jet: 24 animaciones protegidas en tiempo de carga');
}

if (failures) {
  console.log(`Auditoría URSS: ${failures} problema(s).`);
  process.exitCode = 1;
} else {
  console.log('Auditoría URSS: sprites y recortes conectados correctamente.');
}
