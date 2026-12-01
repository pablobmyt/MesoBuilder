// engine/entities.js — entities and NPCs
export const entities = [];
export const rabbits = [];
export const foxes = [];
export const graves = [];

// Exponer las colecciones en `window`: el SceneManager (índice espacial),
// las utilidades de selección RTS y el HUD de debug leen `window.entities`,
// `window.rabbits`, etc. Sin esta asignación esas rutas siempre veían listas
// vacías (la selección por caja y "enviar a recolectar" no funcionaban).
try {
  window.entities = entities;
  window.rabbits = rabbits;
  window.foxes = foxes;
  window.graves = graves;
} catch (e) {}

// NPC dialogue configuration (type -> { phrases: [], mood?: string })
window.NPC_DIALOGUES = window.NPC_DIALOGUES || {};
window.loadNpcDialogues = function(obj) { try { Object.assign(window.NPC_DIALOGUES, obj || {}); console.debug('NPC dialogues loaded', Object.keys(window.NPC_DIALOGUES)); } catch(e) {} };

export function placeResource(col, row, type, options = {}) {
  const created = {
    id: 'res-' + Date.now() + '-' + Math.random().toString(36).slice(2,6),
    kind: 'resource',
    subtype: type,
    col,
    row,
    _born: Date.now(),
    _dropSeed: Math.random(),
    _pickupAnimated: !!(options && options.pickupAnimated)
  };
  entities.push(created);
  return created;
}

export function placeStone(col, row) {
  // convenience wrapper for stone resources
  try {
    placeResource(col, row, 'stone');
  } catch (err) { /* ignore */ }
}
export function placeTree(col, row, variant) {
  try {
    if (typeof col !== 'number' || typeof row !== 'number') return;
    if (col < 0 || row < 0 || col >= COLS || row >= ROWS) return;
    if ((typeof isRiver === 'function' && isRiver(col, row)) || (tileBiome[row] && tileBiome[row][col] === 'water')) return;
  } catch (e) { return; }
  // Mesopotamian flora types (primary) + template trees + legacy types for backward compat
  const types = [
    'birch','willow','aspen','pine','fir',
    'steppe_shrub','hay','sedge','scrub','bush','shrub','winter_grass','weed',
    'tree0','tree1','tree2','tree3'
  ];
  const chosen = variant || types[Math.floor(Math.random() * types.length)];
  const id = 'tree-' + Date.now() + '-' + Math.random().toString(36).slice(2,6);
  // Render size hints (tile-relative)
  let size = 1.0;
  if (chosen === 'birch') size = 2.2;
  else if (chosen === 'willow') size = 1.6;
  else if (chosen === 'aspen') size = 1.9;
  else if (chosen === 'pine') size = 1.8;
  else if (chosen === 'fir') size = 2.4;
  else if (chosen === 'steppe_shrub') size = 1.1;
  else if (chosen === 'hay') size = 0.9;
  else if (chosen === 'sedge') size = 1.3;
  else if (chosen === 'winter_grass') size = 0.6;
  else if (chosen === 'weed') size = 0.95;
  else if (chosen === 'shrub') size = 1.4;
  else if (chosen === 'bush') size = 1.6;
  else if (chosen === 'tree0' || chosen === 'tree1' || chosen === 'tree2' || chosen === 'tree3') size = 1.45;
  entities.push({ id, kind: 'tree', col, row, variant: chosen, hp: 10, size });
}

export function placeRabbit(col, row) {
  const now = Date.now();
  // give rabbits HP and small attributes for richer behaviour
  rabbits.push({
    id: 'rabbit-' + Date.now() + '-' + Math.random().toString(36).slice(2,4),
    col, row,
    x: col, y: row,
    t: now,
    nextMove: now + 1000 + Math.floor(Math.random()*3500),
    hp: 6,
    maxHp: 6,
    speed: 1.0,
    // smaller default size (tiles) so rabbits look less huge on the map
    size: 0.45
  });
}

export function placeFox(col, row) {
  const now = Date.now();
  // small wild fox — a bit faster and slightly larger than rabbits
  foxes.push({
    id: 'fox-' + Date.now() + '-' + Math.random().toString(36).slice(2,4),
    col, row,
    x: col, y: row,
    t: now,
    nextMove: now + 800 + Math.floor(Math.random()*3000),
    hp: 10,
    maxHp: 10,
    speed: 1.4,
    // slightly reduced size for foxes
    size: 0.7
  });
}

export function tickEntities(now) {
  // NPC roaming inside villages and periodic chatter
  try {
    if (!window._VILLAGES || window._VILLAGES.length === 0) return;
    for (let i = entities.length - 1; i >= 0; i--) {
      const en = entities[i];
      if (!en || en.kind !== 'player' || !en.id || en.id.indexOf('npc-') !== 0) continue;
      // Un CADÁVER no anda: mientras el cuerpo se descompone se queda donde cayó
      // (si no, se levantaba y se iba a pasear dejando un rastro).
      if (en._deadUntil && now < en._deadUntil) continue;
      if (en._deadAt) continue;
      // Puesto fijo (guardias de puerta): no se les echa a andar por el pueblo,
      // siguen su ronda de control desde el bucle principal.
      if (en._keepPost) continue;
      // ensure NPC movement timersd
      if (!en.nextMove) en.nextMove = now + 1000 + Math.floor(Math.random() * 4000);
      if (now >= en.nextMove) {
        en.nextMove = now + 1500 + Math.floor(Math.random() * 5000);
        // pick a small random step but keep inside village bounds if assigned
        let minC = 0, maxC = COLS-1, minR = 0, maxR = ROWS-1;
        if (en.villageId && window._VILLAGES) {
          const v = window._VILLAGES.find(x => x.id === en.villageId);
          if (v) { minC = v.minC; maxC = v.maxC; minR = v.minR; maxR = v.maxR; }
        }
        // try a few random steps
        for (let t = 0; t < 6; t++) {
          const dcol = Math.floor(Math.random() * 3) - 1;
          const drow = Math.floor(Math.random() * 3) - 1;
          const nc = en.col + dcol;
          const nr = en.row + drow;
          if (nc >= minC && nc <= maxC && nr >= minR && nr <= maxR && nc >= 0 && nr >= 0 && nc < COLS && nr < ROWS && !grid[nr][nc] && !isRiver(nc)) {
            // set a smooth move target instead of teleporting
            try { en.moveTarget = { x: nc + 0.5, y: nr + 0.5 }; } catch (e) { en.col = nc; en.row = nr; }
            break;
          }
        }
        // occasional speech
        if (Math.random() < 0.12) {
          try {
            const dlgType = en.npcType || 'villager';
            // Frase POR ÉPOCA cuando el motor expone el ayudante (el fichero de
            // diálogos trae frases de la URSS y juegos propios para Mesopotamia y
            // medieval); si no, se usa el respaldo de siempre.
            let ph = '';
            if (typeof window.fraseAleatoriaDeNpc === 'function') {
              ph = window.fraseAleatoriaDeNpc(dlgType) || '';
            } else {
              const cfg = window.NPC_DIALOGUES[dlgType] || null;
              if (cfg && Array.isArray(cfg.phrases) && cfg.phrases.length > 0) {
                ph = cfg.phrases[Math.floor(Math.random() * cfg.phrases.length)];
              }
            }
            if (ph) {
              // floating text near NPC
              if (window.spawnFloatingText) window.spawnFloatingText(en.col + 0.5, en.row - 0.1, ph, '#FFF');
              else if (window.floatingTexts) window.floatingTexts.push({ born: now, life: 2600, x: 0, y: 0, yv: -0.3, color: '#FFF', text: ph, col: en.col, row: en.row });
            }
          } catch (e) {}
        }
      }
    }
  } catch (e) {}
}

export function spawnNPC(name, col, row) {
  const npc = { id: 'npc-' + Date.now() + '-' + Math.random().toString(36).slice(2,4), kind: 'player', name: name || 'Habitante', col, row, hp: 40, maxHp: 40, npcType: 'villager' };
  // copy player-like appearance when possible
  try { npc.palette = (window.player && window.player.palette) ? window.player.palette : null; } catch (e) { npc.palette = null; }
  try { npc.presetId = (window.player && window.player.presetId) ? window.player.presetId : 'villager'; } catch (e) { npc.presetId = 'villager'; }
  // allow village assignment
  try { if (window._LAST_VILLAGE_ID) npc.villageId = window._LAST_VILLAGE_ID; } catch (e) {}
  // continuous position for smoother movement
  npc.x = col; npc.y = row;
  // give random appearance so villagers look different
  try { randomizeNpcAppearance(npc); } catch (e) {}
  entities.push(npc);
  return npc;
}

// helper to randomize NPC appearance (palettes/presets)
export function randomizeNpcAppearance(npc) {
  try {
    if (!npc) return;
    // simple set of palette tints for variety
    const palettes = [
      { skin:'#d3a57a', hair:'#2b170b', cloth:'#7a2e1c', trim:'#d4b76a' },
      { skin:'#f0d2b4', hair:'#4b2f1a', cloth:'#3a6f3a', trim:'#f0e3b2' },
      { skin:'#c69066', hair:'#1f1f1f', cloth:'#2b5f7a', trim:'#d9c48f' },
      { skin:'#e6c9a3', hair:'#6b3f1f', cloth:'#7a3a2a', trim:'#ffe6a3' }
    ];
    const presets = ['villager','villager2','merchant','guard'];
    const idx = Math.floor(Math.random() * palettes.length);
    npc.palette = palettes[idx];
    npc.presetId = presets[Math.floor(Math.random() * presets.length)];
  } catch (e) {}
}

export function createGrave(deadEntity, col, row) {
  // Las entidades que duermen o entran en una casa quedan temporalmente con
  // col/row = -999. La tumba debe usar su ultima posicion exterior, no -999.
  const colValida = Number.isFinite(Number(col)) && Number(col) >= 0 ? Math.floor(Number(col))
    : Number.isFinite(Number(deadEntity && deadEntity._graveCol)) && Number(deadEntity._graveCol) >= 0
      ? Math.floor(Number(deadEntity._graveCol))
      : 0;
  const rowValida = Number.isFinite(Number(row)) && Number(row) >= 0 ? Math.floor(Number(row))
    : Number.isFinite(Number(deadEntity && deadEntity._graveRow)) && Number(deadEntity._graveRow) >= 0
      ? Math.floor(Number(deadEntity._graveRow))
      : 0;
  const epitaph = generateEpitaph(deadEntity);
  const grave = {
    id: 'grave-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    kind: 'grave',
    col: colValida,
    row: rowValida,
    x: colValida + 0.5,
    y: rowValida + 0.5,
    name: deadEntity.name || 'Desconocido',
    epitaph: epitaph,
    deadEntityKind: deadEntity.kind || 'unknown',
    createdAt: Date.now()
  };
  graves.push(grave);
  return grave;
}

function generateEpitaph(entity) {
  const name = entity.name || 'Alguien';
  const kind = entity.kind || 'unknown';
  
  const epitaphs = {
    player: [
      `Aquí yace ${name}\nUn líder valiente que construyó civilizaciones.`,
      `${name}\nSiempre recordado por su coraje.`,
      `En memoria de ${name}\nQue descanse en paz.`
    ],
    pet: [
      `Aquí yace ${name}\nUn fiel compañero.\nFue un buen perro.`,
      `${name}\nNuestro mejor amigo.\nSiempre en nuestros corazones.`,
      `En memoria de ${name}\nUn perro leal y verdadero.`
    ],
    rabbit: [
      `Aquí yace un conejo\nRápido y pequeño.\nDescansa ahora.`,
      `Un conejo inocente\nVictima del destino.`
    ],
    fox: [
      `Aquí yace un zorro\nHermoso y salvaje.\nDescansa en paz.`,
      `Un zorro astuto\nQue ya no cazará más.`
    ],
    enemy: [
      `Aquí yace un enemigo\nDerrotado en batalla.`,
      `Un rival caído\nSu lucha terminó.`
    ]
  };
  
  const options = epitaphs[kind] || epitaphs.enemy;
  return options[Math.floor(Math.random() * options.length)];
}
