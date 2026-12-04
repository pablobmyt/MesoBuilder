// electron/preload.js
// Reads JSON data files from disk and exposes them to the renderer process.
// This works around the fact that fetch() fails for file:// URLs in Electron/Chromium.
const { contextBridge, ipcRenderer } = require('electron');
const fs = require('fs');
const path = require('path');

/**
 * Resolve the project root directory.
 * In dev mode (MESOBUILDER_EXTERNAL_PATH), use the external project folder.
 * In packaged mode, files are relative to the app root.
 */
function getProjectRoot() {
  const envPath = process.env.MESOBUILDER_EXTERNAL_PATH;
  if (envPath) return envPath;
  // Packaged: __dirname is electron/, go up one level
  return path.join(__dirname, '..');
}

/**
 * Safely read and parse a JSON file, returning null on any error.
 */
function readJsonFile(relativePath, silent) {
  try {
    const fullPath = path.join(getProjectRoot(), relativePath);
    if (!fs.existsSync(fullPath)) {
      if (!silent) console.warn('[preload] File not found:', fullPath);
      return null;
    }
    const raw = fs.readFileSync(fullPath, 'utf-8');
    return JSON.parse(raw);
  } catch (e) {
    if (!silent) console.warn('[preload] Error reading', relativePath, e.message);
    return null;
  }
}

// Read all JSON data files
console.log('[preload] Project root:', getProjectRoot());
console.log('[preload] MESOBUILDER_EXTERNAL_PATH:', process.env.MESOBUILDER_EXTERNAL_PATH || '(not set)');

const entityPixels = readJsonFile('data/entity-pixels.json');
const entityDefs = readJsonFile('data/entities-defs.json');
const npcDialogues = readJsonFile('data/npc-dialogues.json');
console.log('[preload] entity-pixels.json loaded:', !!entityPixels, entityPixels ? Object.keys(entityPixels.icons || entityPixels).length + ' icons' : 'MISSING');
console.log('[preload] entities-defs.json loaded:', !!entityDefs, entityDefs ? Object.keys(entityDefs.buildings || {}).length + ' buildings, ' + (entityDefs.trees || []).length + ' trees' : 'MISSING');
console.log('[preload] npc-dialogues.json loaded:', !!npcDialogues, npcDialogues ? Object.keys(npcDialogues).length + ' dialogue sets' : 'MISSING');

// Preload all interior JSON files so enterInterior() works without fetch()
const interiors = {};
try {
  const interiorsDir = path.join(getProjectRoot(), 'data', 'interiors');
  if (fs.existsSync(interiorsDir)) {
    const files = fs.readdirSync(interiorsDir).filter(f => f.endsWith('.json'));
    for (const file of files) {
      const id = file.replace(/\.json$/, '');
      interiors[id] = readJsonFile('data/interiors/' + file);
    }
  }
} catch (e) {
  console.warn('[preload] Could not preload interiors:', e.message);
}

// Ajustes visuales de sprites/edificios generados con el MODO DEBUG (F9).
// Es opcional: si el archivo no existe, el motor usa los valores por defecto.
const spriteAdjustments = readJsonFile('data/sprite-adjustments.json', true);
if (spriteAdjustments) {
  console.log('[preload] sprite-adjustments.json cargado:',
    Object.keys(spriteAdjustments.sprites || {}).length + ' sprites,',
    Object.keys(spriteAdjustments.buildings || {}).length + ' edificios');
}

// Vistas de entidad: el «arte nuevo» recortado de los PNG de data/sheets/.
// Es IMPRESCINDIBLE tenerlo en el preload: la ventana se carga con loadFile(),
// así que la página vive en un origen `file://` y Chromium BLOQUEA cualquier
// fetch a file:// (CORS). Sin esta vía, el motor no leía data/entity-views.json
// en Electron, no registraba ni una vista y seguía dibujando los sprites
// clásicos aunque las hojas estuviesen en el proyecto (en el navegador, servido
// por http, sí se veía). El motor lo prefiere por `meso-local://` y usa esto
// como respaldo.
const entityViews = readJsonFile('data/entity-views.json', true);
if (entityViews) {
  const ent = entityViews.entidades || {};
  const nuevas = Object.keys(ent).filter((k) => ent[k] && ent[k].sistema === 'nuevo').length;
  console.log('[preload] entity-views.json cargado:',
    Object.keys(ent).length + ' entidades (' + nuevas + ' con arte recortado de PNG)');
} else {
  console.log('[preload] entity-views.json: no encontrado (se usan los sprites clásicos)');
}

// Estructuras (conjuntos de edificios) definidas por el usuario. Opcional.
const structures = readJsonFile('data/structures.json', true);
if (structures) {
  console.log('[preload] structures.json cargado:',
    Object.keys(structures.structures || structures).length + ' estructuras');
}

// Expose to the renderer via contextBridge
contextBridge.exposeInMainWorld('__mesoPreload', {
  entityPixels,
  entityDefs,
  entityViews,
  npcDialogues,
  interiors,
  spriteAdjustments,
  structures,
  saveSpriteAdjustments: (jsonText) => ipcRenderer.invoke('mesobuilder-save-sprite-adjustments', jsonText),
  // Flag so the engine knows it's running in Electron with preloaded data
  isElectron: true,
  developerToolsEnabled: !process.argv.includes('--mesobuilder-packaged'),
  // Dev mode: clear all localStorage caches on startup
  clearCache: !!(process.env.MESOBUILDER_CLEAR_CACHE)
});
