// Extraido automaticamente: revisar antes de integrar.
export function musicaActiva() { return window.MESO_MUSICA_ACTIVA === true; }

export function enforceAbilityBarHorizontal() {
  try {
    const bar = document.getElementById('ability-bar');
    if (!bar) return;
    bar.style.display = 'flex';
    bar.style.flexDirection = 'row';
    bar.style.flexWrap = 'nowrap';
    bar.style.alignItems = 'center';
    bar.style.justifyContent = 'center';
    bar.style.gap = '10px';
    bar.style.width = 'auto';
  } catch (e) {}
}

export function withAlpha(hexColor, alpha) {
  try {
    const hex = String(hexColor || '').trim();
    if (!hex.startsWith('#')) return hexColor;
    const normalized = hex.length === 4
      ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
      : hex;
    const value = normalized.slice(1);
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } catch (e) {
    return hexColor;
  }
}

export function sfxUiElemento(el) {
  try {
    if (!el || el.disabled) return null;
    const id = String(el.id || '').toLowerCase();
    const cls = String(el.className || '').toLowerCase();
    const txt = String(el.textContent || '').trim().toLowerCase().slice(0, 40);
    const pista = id + ' ' + cls + ' ' + txt;
    if (/cerrar|close|salir|cancelar|cancel|quitar|ocultar|cerrar\b/.test(pista)) return 'close';
    if (/abrir|open|inventario|inventory|craftear|craft|acciones|actions|ficha|info|diario|journal|mapa|menu|ajustes|opciones|panel|guia|guide/.test(pista)) return 'open';
    if (/siguiente turno|turno|continuar|aceptar|confirmar|si\b/.test(pista)) return 'toggle';
    if (/pestana|tab|solapa/.test(pista)) return 'tab';
    return 'click';
  } catch (e) { return 'click'; }
}

export function sheepfoldKey(info) {
  return `sheepfold-${info.baseCol}-${info.baseRow}`;
}

export function livestockDirection(ent) {
  const target = ent.moveTarget;
  if (!target) return ent._livestockDirection || 'right';
  const dx = target.x - ent.x;
  const dy = target.y - ent.y;
  ent._livestockDirection = Math.abs(dx) > Math.abs(dy)
    ? (dx < 0 ? 'left' : 'right')
    : (dy < 0 ? 'back' : 'front');
  return ent._livestockDirection;
}

export function largeWorldNaturalDensity(cols, rows) {
  const currentArea = Math.max(1, cols * rows);
  const referenceArea = 240 * 160;
  return Math.min(1, referenceArea / currentArea);
}

export function clearTransient(list, pool) {
  for (let i = 0; i < list.length; i++) pool.release(list[i]);
  list.length = 0;
}

export function isGroundPickupResourceSubtype(subtype) {
  const t = String(subtype || '').toLowerCase();
  return t !== 'mountain' && t !== 'campfire' && t !== 'furnace';
}

export function getEpochBuildPalette(epochId) {
  const key = epochId || window._currentEpoch || 'mesopotamia';
  if (key === 'urss') {
    return ['soviet_block', 'party_hq', 'collective_farm', 'factory', 'state_warehouse', 'soviet_superblock', 'soviet_superblock_b', 'steel_foundry', 'well', 'lamp_post', 'soviet_streetlight', 'soviet_monument', 'sheepfold'];
  }
  // El observatorio va al FINAL a propósito: los ocho primeros puestos están
  // casados uno a uno con los botones de construir y con los atajos H/V/F/Y/K/G/Z.
  // Su botón se marca con `data-fijo` (ver remapBuildButtonsForEpoch). Igual que
  // el muro (dique de la crecida), que también va con `data-fijo`.
  return ['house', 'mesopotamian_villa_detailed', 'farm', 'temple', 'market', 'granary', 'ziggurat', 'road', 'well', 'fountain', 'lamp_post', 'reed_hut', 'pottery', 'sheepfold', 'dock', 'watchtower', 'observatory', 'wall_segment'];
}

export function stripTransientDebugFields(ent) {
  try {
    if (!ent || typeof ent !== 'object') return ent;
    const copy = { ...ent };
    delete copy._dbgRect;
    delete copy._dbgRectAt;
    // La RUTA trazada del perro tampoco se guarda: es una orden puntual, no
    // estado del mundo (si se guardara, al cargar la partida el perro seguiría
    // yendo a un sitio que ya no interesa).
    delete copy._ruta;
    delete copy._rutaIdx;
    delete copy._rutaAt;
    return copy;
  } catch (e) { return ent; }
}

export async function leerTextoDelProyecto(ruta) {
  const rel = String(ruta || '').replace(/^\/+/, '');
  if (!rel) return null;
  const esElectron = !!(window.__mesoPreload && window.__mesoPreload.isElectron);
  const urls = [rel + (rel.indexOf('?') < 0 ? '?v=' + Date.now() : '')];
  // En Electron la página vive en `file://` y un fetch relativo no vale: el
  // esquema propio sirve el fichero con cabeceras CORS (ver electron/main.js).
  if (esElectron) urls.unshift('meso-local://' + rel);
  for (const u of urls) {
    try {
      const res = await fetch(u, { cache: 'no-store' });
      if (res && res.ok) return await res.text();
    } catch (e) {}
  }
  return null;
}

export function gateContrabandSummary(items) {
  return (items || []).map(it => `${it.q} ${it.label}`).join(', ');
}

export function worldResizeTypedMap(map, dc, dr, oldCols, newCols, newRows) {
  if (!Array.isArray(map)) return;
  if (dr > 0) { for (let i = 0; i < dr; i++) map.unshift(new Uint8Array(newCols)); }
  while (map.length < newRows) map.push(new Uint8Array(newCols));
  if (dc <= 0 && map.every(r => r && r.length === newCols)) return;
  for (let r = 0; r < map.length; r++) {
    const old = map[r];
    if (old && old.length === newCols) continue;
    const nr = new Uint8Array(newCols);
    if (old) {
      if (dc > 0) nr.set(old.subarray(0, Math.min(oldCols, old.length)), dc);
      else nr.set(old.subarray(0, Math.min(newCols, old.length)), 0);
    }
    map[r] = nr;
  }
}

export function fisherRoll(row, river) {
  let h = (Math.imul(row | 0, 73856093) ^ Math.imul((river | 0) + 1, 19349663) ^ Math.imul((window._TERRAIN_SEED | 0) || 1, 83492791)) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177) | 0;
  return (((h ^ (h >>> 16)) >>> 0) % 1000) / 1000;
}

export function cropKeyOf(c, r) { return c + ',' + r; }

export function cropSeedItem(type) {
  if (type === 'maize') return 'seed_maize';
  if (type === 'carrot') return 'seed_carrot';
  if (type === 'potato') return 'seed_potato';
  return 'seed';
}

export function cederHilo() {
  return new Promise(res => {
    try {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => { try { ch.port1.close(); } catch (e) {} res(); };
      ch.port2.postMessage(0);
    } catch (e) { setTimeout(res, 0); }
  });
}

export function windStrength() {
  try {
    const t = Date.now() * 0.001;
    return Math.max(0.25, 0.55 + 0.40 * (0.5 + 0.5 * Math.sin(t * 0.37)) + 0.22 * Math.sin(t * 1.7));
  } catch (e) { return 1; }
}

export function swayPhaseOf(ent) {
  try {
    if (!ent) return 0;
    const s = String(ent.id || ent.variant || ent.subtype || 'x');
    let h = 7;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) & 0xffff;
    return (h % 628) / 100;
  } catch (e) { return 0; }
}

export function posicionDeTumba(ent) {
  if (!ent) return { col: 0, row: 0 };
  if (Number.isFinite(ent._graveCol) && ent._graveCol >= 0 &&
      Number.isFinite(ent._graveRow) && ent._graveRow >= 0) {
    return { col: Math.floor(ent._graveCol), row: Math.floor(ent._graveRow) };
  }
  if (Number.isFinite(ent._prevCol) && ent._prevCol >= 0 &&
      Number.isFinite(ent._prevRow) && ent._prevRow >= 0) {
    return { col: Math.floor(ent._prevCol), row: Math.floor(ent._prevRow) };
  }
  const col = typeof ent.col === 'number' && ent.col >= 0 ? Math.floor(ent.col)
    : typeof ent.x === 'number' && ent.x >= 0 ? Math.floor(ent.x) : 0;
  const row = typeof ent.row === 'number' && ent.row >= 0 ? Math.floor(ent.row)
    : typeof ent.y === 'number' && ent.y >= 0 ? Math.floor(ent.y) : 0;
  return { col, row };
}

export function isNPCWeaponized(npc) {
  try {
    if (!npc) return false;
    const t = String(npc.npcType || '').toLowerCase();
    if (npc._armed || npc.weapon || npc.equipped) return true;
    return [
      'guard', 'commander', 'commissar', 'officer', 'commissariat', 'soldier', 'militia',
      'merchant', 'shopkeeper', 'innkeeper', 'survivor', 'hunter', 'farmer', 'priest',
      'noble', 'landowner', 'chieftain', 'elder', 'sage', 'militia_leader', 'bandit',
      'brigand', 'bouncer', 'bodyguard', 'protector', 'defender'
    ].includes(t);
  } catch (e) {
    return false;
  }
}

export function resolveCreatureLootProfile(ent) {
  try {
    if (!ent) return null;
    const id = String(ent.id || '');
    if (id.startsWith('rabbit-')) {
      return [
        { type: 'meat', amount: 1, chance: 1.0 },
        { type: 'food', amount: 1, chance: 0.32 }
      ];
    }
    if (id.startsWith('fox-')) {
      return [
        { type: 'meat', amount: 2, chance: 1.0 },
        { type: 'food', amount: 1, chance: 0.58 }
      ];
    }
    return null;
  } catch (e) {
    return null;
  }
}

export function perfilDeBotinDeCadaver(ent) {
  try {
    const t = String((ent && (ent.npcType || ent.type || ent.kind || ent.name)) || '').toLowerCase();
    if (/offic|oficial|comis|commiss|command|comandante|capitán|captain/.test(t)) return 'oficial';
    if (/guard|guardia|soldier|soldado|militia|milicia|patrol|patrulla|watchman|vigilante|gate_guard|bodyguard/.test(t)) return 'armado';
    if (/bandit|bandido|brigand|mercenar|mercenary|thug|maton|matón|bouncer|enforcer|gangster|mafioso|hunter|cazador|raider|saqueador/.test(t)) return 'bandido';
    if (/farmer|farm|campesin|campesino|peasant|laborer|jornal|shepherd|pastor|slave|esclav|worker|obrero|herder/.test(t)) return 'campesino';
    return 'comun';
  } catch (e) { return 'comun'; }
}

export function enteroEntre(a, b) {
  const min = Math.floor(Math.min(a, b)), max = Math.floor(Math.max(a, b));
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function clonePixelLibrary(src) {
  const out = {};
  try {
    const keys = Object.keys(src || {});
    for (const k of keys) {
      const def = src[k] || {};
      out[k] = {
        grid: def.grid,
        // Rejilla real del arte (puede no ser cuadrada: casa comunal 5×2, arco 2×1,
        // pozo o atalaya 1×1 que sobresalen). Si se perdían, el sprite se dibujaba
        // con la proporción equivocada.
        gridW: def.gridW,
        gridH: def.gridH,
        // Los sprites con volumen isométrico llevan tejado encima y son más altos
        // que su solar a propósito (ver `freeHeight` en drawEntitySpriteAt).
        freeHeight: def.freeHeight,
        pixels: Array.isArray(def.pixels) ? def.pixels.map(p => (Array.isArray(p) ? p.slice() : p)) : []
      };
    }
  } catch (e) { console.warn('clonePixelLibrary failed', e); }
  return out;
}

export function augmentSovietBlockVariants(lib) {
  try {
    if (!lib || !lib.soviet_block || !Array.isArray(lib.soviet_block.pixels)) return;
    const base = lib.soviet_block;
    const clone = () => ({
      grid: base.grid || 27,
      gridW: base.gridW,
      gridH: base.gridH,
      pixels: (base.pixels || []).map(p => [p[0], p[1], p[2]])
    });

    if (!lib.soviet_block_warm) {
      const warm = clone();
      warm.pixels = warm.pixels.map(([x, y, c]) => {
        if (c === '#3A3F47') return [x, y, '#2E333A'];
        if (c === '#C8CFD8') return [x, y, '#D7DDE5'];
        if (c === '#FFD97A') return [x, y, '#FFC95A'];
        return [x, y, c];
      });
      for (let y = 3; y <= 25; y += 4) {
        for (let x = 15; x <= 21; x += 2) warm.pixels.push([x, y, '#FFB347']);
      }
      lib.soviet_block_warm = warm;
    }

    if (!lib.soviet_block_dark) {
      const dark = clone();
      dark.pixels = dark.pixels.map(([x, y, c]) => {
        if (c === '#A7ADB5') return [x, y, '#8E949D'];
        if (c === '#A0A6AF') return [x, y, '#868D97'];
        if (c === '#959CA6') return [x, y, '#7A818C'];
        if (c === '#BFC6CF') return [x, y, '#AEB6C0'];
        if (c === '#C8CFD8') return [x, y, '#B8C0CA'];
        if (c === '#FFD97A') return [x, y, '#E0BC64'];
        return [x, y, c];
      });
      dark.pixels.push([14, 2, '#C63B45'], [22, 2, '#C63B45'], [14, 14, '#C63B45'], [22, 14, '#C63B45']);
      lib.soviet_block_dark = dark;
    }

    if (!lib.soviet_block_retrofit) {
      const retrofit = clone();
      retrofit.pixels = retrofit.pixels.map(([x, y, c]) => {
        if (c === '#C8CFD8' && (y % 6 === 1 || y % 6 === 3)) return [x, y, '#A9D0FF'];
        return [x, y, c];
      });
      for (let y = 2; y <= 24; y += 6) {
        retrofit.pixels.push([13, y, '#6E7680'], [23, y, '#6E7680']);
      }
      retrofit.pixels.push([18, 0, '#D9DDE3'], [18, 1, '#E6EBF1'], [17, 0, '#7A818B'], [19, 0, '#7A818B']);
      lib.soviet_block_retrofit = retrofit;
    }
  } catch (e) { console.warn('augmentSovietBlockVariants err', e); }
}

export function pickSovietBlockVariant(col, row) {
  const variants = ['soviet_block', 'soviet_block_warm', 'soviet_block_dark', 'soviet_block_retrofit'];
  const seed = ((((col || 0) * 73856093) ^ ((row || 0) * 19349663)) >>> 0);
  return variants[seed % variants.length];
}

export function rollWoundPart(attackerKind) {
  const r = Math.random();
  if (attackerKind === 'animal') {
    return r < 0.45 ? 'lLeg' : (r < 0.8 ? 'rLeg' : (r < 0.92 ? 'lArm' : 'rArm'));
  }
  if (r < 0.34) return 'torso';
  if (r < 0.54) return 'lArm';
  if (r < 0.74) return 'rArm';
  if (r < 0.86) return 'head';
  return r < 0.94 ? 'lLeg' : 'rLeg';
}

export function horseList() {
  try { return (window.entities || []).filter(e => e && e.kind === 'horse'); } catch (e) { return []; }
}

export function horseActPhase(ent, now) {
  try {
    const a = ent && ent._act;
    if (!a) return null;
    const t = (now - a.from) / Math.max(1, a.until - a.from);
    return Math.max(0, Math.min(1, t));
  } catch (e) { return null; }
}

export function tileNoise(a,b,subx,suby) {
  const v = (a*73856093 ^ b*19349663 ^ (subx+1)*83492791 ^ (suby+1)*2654435761) >>> 0;
  return (Math.abs(Math.sin(v) * 10000) % 1);
}

export function lerp(a,b,t){return a+(b-a)*t}

export function isShelterBuildingType(type) {
  try {
    const t = String(type || '').toLowerCase();
    return t.includes('house') || t.includes('villa') || t === 'longhouse' || t === 'hut' || t === 'mesopotamian_baths';
  } catch (e) {
    return false;
  }
}

export function generateVillageName() {
  const pre = ['Ki','Ur','Eri','La','Um','Dur','Bad','En','Ish','Lagash','Umma','Kish'];
  const suf = ['du','inna','lam','nun','gal','zal','ana','kug','idu','luga','dara','nu'];
  return pre[Math.floor(Math.random()*pre.length)] + suf[Math.floor(Math.random()*suf.length)];
}

export function assignSovietVillagerProfile(npc) {
  try {
    if (!npc || (window._currentEpoch || 'mesopotamia') !== 'urss') return;
    if (npc.isStoryNPC) return;
    const type = String(npc.npcType || 'villager');
    if (!['villager', 'farmer', 'shepherd'].includes(type)) return;

    const firstNames = ['Mikhail', 'Yuri', 'Nikolai', 'Alexei', 'Dmitri', 'Sergei', 'Ivan', 'Anya', 'Olga', 'Tatiana', 'Nina', 'Zoya'];
    const lastNames = ['Petrov', 'Sokolov', 'Kuznetsov', 'Smirnov', 'Volkov', 'Morozov', 'Orlov', 'Vasiliev', 'Fedorov', 'Lebedev'];
    const districts = ['Novozarya', 'Volnaya', 'Kirovsk', 'Belorechensk', 'Zimny Bor'];
    const specialties = {
      villager: ['mantenimiento de calderas', 'racionamiento', 'brigada nocturna', 'transporte local'],
      farmer: ['koljós de grano', 'invernaderos comunales', 'almacén estatal de semillas', 'brigada de cosecha'],
      shepherd: ['rebaños del distrito', 'patrulla de estepa', 'ruta de forraje', 'puesto de invierno']
    };
    const roleLabel = {
      villager: 'trabajador civil',
      farmer: 'campesino del koljós',
      shepherd: 'pastor de frontera'
    };

    const hasGenericName = !npc.name || ['Aldeano', 'Ciudadano', 'Habitante', 'DevNPC'].includes(String(npc.name));
    if (hasGenericName) {
      const fn = firstNames[Math.floor(Math.random() * firstNames.length)];
      const ln = lastNames[Math.floor(Math.random() * lastNames.length)];
      npc.name = `${fn} ${ln}`;
    }

    if (!npc.backstory) {
      const district = districts[Math.floor(Math.random() * districts.length)];
      const specialtyList = specialties[type] || specialties.villager;
      const specialty = specialtyList[Math.floor(Math.random() * specialtyList.length)];
      npc.backstory = `Nacido en ${district}, ${roleLabel[type] || 'trabajador del distrito'}. Actualmente coordina ${specialty} para sostener Novozarya durante el invierno.`;
    }
  } catch (e) {}
}

export function settlementOverlapsExisting(plan, margen) {
  try {
    const ex = plan.extent || {};
    const pad = Number.isFinite(margen) ? margen : 3;
    const list = window._VILLAGES || [];
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      if (!v || typeof v.minC !== 'number' || typeof v.minR !== 'number') continue;
      const separado = (ex.maxC + pad < v.minC) || (ex.minC - pad > v.maxC) ||
        (ex.maxR + pad < v.minR) || (ex.minR - pad > v.maxR);
      if (!separado) return true;
    }
    return false;
  } catch (e) { return false; }
}

export function isBridgeCell(c, r) {
  try {
    const m = window._BRIDGE_MAP;
    return !!(m && m[r] && m[r][c]);
  } catch (e) { return false; }
}

export function bridgeAxisAt(c, r) {
  try {
    const m = window._BRIDGE_MAP;
    const v = (m && m[r] && m[r][c]) || 0;
    return v === 2 ? 'v' : (v === 1 ? 'h' : null);
  } catch (e) { return null; }
}

export function entidadBloqueaVista(ent) {
  if (!ent) return false;
  if (ent.kind === 'resource') {
    const sub = String(ent.subtype || ent.variant || '').toLowerCase();
    return /^(boulder|rock_big|menhir|boulder_big)$/.test(sub);
  }
  if (ent.kind === 'horse') return false;      // se puede pasar entre caballos
  if (ent.kind === 'pet') return !!ent.solid;
  if (ent.kind === 'tree') return true;
  if (ent.kind === 'ambient') {
    if (ent.passable) return false;
    return String(ent.subtype || '') !== 'soviet_fighter_jet';
  }
  return false;
}

export function cartSceneLines() {
  const epoch = window._currentEpoch || 'mesopotamia';
  const quien = (window.player && window.player.name) ? window.player.name : 'El colono';
  if (epoch === 'urss') {
    return [
      'Novozarya, otoño de 1926.',
      `${quien} vuelve a casa en el carro de su padre.`,
      'El río Don sigue dando de comer a quien lo trabaja.',
      'Ya se ve el humo de la chimenea…'
    ];
  }
  if (epoch === 'medieval') {
    return [
      'Reino del Norte, año 1187.',
      `${quien} vuelve a casa en el carro de su padre.`,
      'El río sigue dando de comer a quien lo trabaja.',
      'Ya se ve el humo de la chimenea…'
    ];
  }
  return [
    'Kidu-Lam, año 2 de la siembra.',
    `${quien} vuelve a casa en el carro de su padre.`,
    'El Éufrates sigue dando de comer a quien lo trabaja.',
    'Ya se ve el humo de la cocina…'
  ];
}

export function envolverTexto(ctx, texto, maxW, opts) {
  try {
    const o = opts || {};
    const partirPalabras = o.partirPalabras !== false;
    const maxFilas = Math.max(0, o.maxFilas || 0);
    const palabras = String(texto || '').split(/\s+/).filter(Boolean);
    const filas = [];
    let cur = '';
    const cerrar = () => { if (cur) { filas.push(cur); cur = ''; } };
    for (const palabra of palabras) {
      // Palabra que no cabe ni sola en una línea: se trocea por caracteres.
      let trozos = [palabra];
      if (partirPalabras && ctx.measureText(palabra).width > maxW) {
        trozos = [];
        let parte = '';
        for (const ch of palabra) {
          if (parte && ctx.measureText(parte + ch).width > maxW) { trozos.push(parte); parte = ''; }
          parte += ch;
        }
        if (parte) trozos.push(parte);
      }
      for (let i = 0; i < trozos.length; i++) {
        const prueba = cur ? (cur + (i === 0 ? ' ' : '') + trozos[i]) : trozos[i];
        if (ctx.measureText(prueba).width > maxW && cur) { cerrar(); cur = trozos[i]; }
        else cur = prueba;
      }
    }
    cerrar();
    if (maxFilas > 0 && filas.length > maxFilas) {
      // Se junta lo que sobra en la última línea y se recorta con puntos
      // suspensivos hasta que quepa de verdad (no basta con cortar la cadena).
      let ultima = filas.splice(maxFilas - 1).join(' ');
      while (ultima.length > 1 && ctx.measureText(ultima + '…').width > maxW) ultima = ultima.slice(0, -1);
      filas.push(ultima + '…');
    }
    return filas.length ? filas : [''];
  } catch (e) { return [String(texto || '')]; }
}

export function getDraggedInventoryItem(ev) {
  try {
    return (ev.dataTransfer && (ev.dataTransfer.getData('application/x-meso-item') || ev.dataTransfer.getData('text/plain'))) || '';
  } catch (e) {
    return '';
  }
}

export function applyCraftRecipeFilter(itemId) {
  const list = document.getElementById('craft-recipe-list');
  const badge = document.getElementById('craft-filter-info');
  if (!list) return;
  const filter = String(itemId || '').trim().toLowerCase();
  list.querySelectorAll('[data-recipe-id]').forEach(row => {
    const requires = String(row.dataset.requires || '').toLowerCase().split(',').filter(Boolean);
    row.style.display = (!filter || requires.includes(filter)) ? 'flex' : 'none';
  });
  if (badge) badge.textContent = filter ? `Filtro: ${filter}` : 'Filtro: ninguno';
}

export function addLog(msg) {
  const log = document.getElementById('log');
  const p = document.createElement('p');
  p.className = 'new';
  p.textContent = '▶ ' + msg;
  log.appendChild(p);
  log.scrollTop = log.scrollHeight;
  // Dim old entries
  setTimeout(() => p.classList.remove('new'), 2000);
}

export function objectiveKeyOf(o) { return String((o && (o.id || o.title)) || ''); }

export function clearActiveObjective() {
  try {
    window._activeObjective = null;
    const hud = document.getElementById('quest-hud');
    if (hud) hud.classList.remove('active');
  } catch (e) {}
}

export function showGraveEpitaph(grave) {
  const panel = document.getElementById('entity-info');
  const body = document.getElementById('entity-info-body');
  const title = document.getElementById('entity-info-title');
  if (!panel || !body || !title) return;
  
  title.textContent = grave.name || 'Tumba';
  const epitaphLines = (grave.epitaph || '').split('\\n');
  const epitaphHtml = epitaphLines.map(line => `<div style="margin:4px 0;line-height:1.4">${line}</div>`).join('');
  
  body.innerHTML = `
    <div style="padding:12px;border-left:3px solid #888;background:rgba(64,64,64,0.5)">
      <div style="font-size:14px;color:#D4AF8F;font-family:serif;font-style:italic;margin-bottom:8px">
        ${epitaphHtml}
      </div>
      <div style="margin-top:12px;font-size:12px;color:#999">
        Descansa en paz
      </div>
    </div>
  `;
  
  panel.style.display = 'block';
}

export function _escaparHtml(txt) {
  return String(txt == null ? '' : txt)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function _posDeEntidad(ent) {
  if (!ent) return { x: 0, y: 0 };
  try {
    if (ent.kind === 'building') {
      const w = (ent.size && ent.size.w) || 1;
      const h = (ent.size && ent.size.h) || 1;
      return { x: (ent.baseCol || 0) + w / 2, y: (ent.baseRow || 0) + h / 2 };
    }
    const x = (typeof ent.x === 'number') ? ent.x : (ent.col || 0);
    const y = (typeof ent.y === 'number') ? ent.y : (ent.row || 0);
    // Los personajes se dibujan con los pies en el borde inferior de su tile.
    return { x: x + 0.5, y: y + 0.4 };
  } catch (e) { return { x: 0, y: 0 }; }
}

export function _asegurarCssDeFoco() {
  if (document.getElementById('entity-focus-style')) return;
  const st = document.createElement('style');
  st.id = 'entity-focus-style';
  st.textContent = [
    // El HUD está repartido en tres sitios: hijos del <body>, hijos de #app
    // (menos #main) y dentro de #main (menos el propio lienzo). Se apagan los tres.
    'body.meso-foco-hud > *:not(#app):not(#entity-focus-panel):not(#entity-focus-detail),',
    'body.meso-foco-hud #app > *:not(#main),',
    'body.meso-foco-hud #main > *:not(canvas) { transition: opacity 300ms ease; }',
    'body.meso-foco-entidad > *:not(#app):not(#entity-focus-panel):not(#entity-focus-detail),',
    'body.meso-foco-entidad #app > *:not(#main),',
    'body.meso-foco-entidad #main > *:not(canvas) { opacity: 0 !important; pointer-events: none !important; }'
  ].join('\n');
  document.head.appendChild(st);
}

export function showCreditsSplash(ms, cb) {
  try {
    const overlay = document.createElement('div'); overlay.id = 'credits-splash';
    overlay.style.position = 'fixed'; overlay.style.left = 0; overlay.style.top = 0; overlay.style.right = 0; overlay.style.bottom = 0;
    overlay.style.display = 'flex'; overlay.style.alignItems = 'center'; overlay.style.justifyContent = 'center';
    overlay.style.background = 'rgba(0,0,0,0.7)'; overlay.style.zIndex = 200000; overlay.style.color = '#FFD27A';
    const box = document.createElement('div'); box.style.padding = '18px'; box.style.borderRadius = '8px'; box.style.fontFamily = 'sans-serif'; box.style.fontWeight = '700'; box.style.fontSize = '18px';
    box.textContent = 'MesoBuilder by VSoftware';
    overlay.appendChild(box); document.body.appendChild(overlay);
    setTimeout(() => { try { overlay.remove(); } catch (e) {} if (typeof cb === 'function') cb(); }, ms || 900);
  } catch (e) { if (typeof cb === 'function') cb(); }
}

export function spawnEnemyAt(col, row) {
  try {
    const id = 'enemy-' + Date.now() + '-' + Math.random().toString(36).slice(2,4);
    const en = { id, kind: 'enemy', col, row, x: col, y: row, hp: 20, maxHp: 20, speed: 1.2 };
    window.enemies.push(en);
    return en;
  } catch (e) { return null; }
}

export function showBuildTutorial() {
  try {
    if (document.getElementById('build-tutorial')) return;
    const t = document.createElement('div'); t.id = 'build-tutorial';
    t.style.position = 'fixed'; t.style.right = '12px'; t.style.bottom = '12px'; t.style.zIndex = 19000; t.style.width = '320px';
    t.style.background = 'rgba(24,24,24,0.98)'; t.style.border = '1px solid #333'; t.style.padding = '12px'; t.style.borderRadius = '6px'; t.style.color = '#fff';
    t.innerHTML = `
      <div style="font-weight:700;margin-bottom:6px">Tutorial: Construir</div>
      <ol style="padding-left:18px;margin:0 0 8px 0">
        <li>Selecciona una construcción desde el panel derecho.</li>
        <li>Haz clic en el mapa para colocarla (resaltado en verde si es válido).</li>
        <li>Usa el botón demolición para quitar edificios.</li>
      </ol>
      <button id="btn-tut-next" style="margin-right:8px">Entendido</button>
      <button id="btn-tut-dont" style="background:#333;color:#ccc">No mostrar</button>
    `;
    document.body.appendChild(t);
    document.getElementById('btn-tut-next').addEventListener('click', () => { try { t.remove(); } catch (e) {} });
    document.getElementById('btn-tut-dont').addEventListener('click', () => { try { localStorage.setItem('meso.noBuildTut','1'); t.remove(); } catch (e) {} });
    // visually highlight build panel briefly
    const panel = document.getElementById('panel'); if (panel) {
      const old = panel.style.boxShadow; panel.style.boxShadow = '0 0 0 3px rgba(200,168,75,0.18)'; setTimeout(() => { panel.style.boxShadow = old; }, 3000);
    }
  } catch (e) { console.error('showBuildTutorial err', e); }
}

export function enhanceTopBarIcons() {
  const ids = ['icon-wheat','icon-brick','icon-pop','icon-house','icon-farm','icon-temple','icon-market','icon-granary','icon-ziggurat'];
  ids.forEach(id => {
    try {
      const c = document.getElementById(id);
      if (!c || !c.getContext) return;
      const cx = c.getContext('2d');
      // draw an outline frame
      cx.strokeStyle = 'rgba(0,0,0,0.6)'; cx.lineWidth = 2;
      cx.strokeRect(0.5,0.5,c.width-1,c.height-1);
      // small colored badge top-right
      cx.beginPath(); cx.fillStyle = '#DAA520'; cx.arc(c.width-6,6,4,0,Math.PI*2); cx.fill(); cx.strokeStyle='rgba(0,0,0,0.4)'; cx.stroke();
    } catch (err) { /* ignore */ }
  });
}

export function getStoryChapterTitles(epochId) {
  if (epochId === 'urss') return ['', 'Acto I — El Telegrama', 'Acto II — La Tormenta', 'Epílogo — Novozarya Resiste'];
  if (epochId === 'medieval') return ['', 'Acto I — El Aviso', 'Acto II — El Rito', 'Epílogo — La Tormenta Cede'];
  return ['', 'Acto I — La Advertencia', 'Acto II — El Ritual', 'Epílogo — El Diluvio Se Aleja'];
}

export function isPrologueMovementLocked() {
  try {
    const prologue = window._homePrologue;
    return !!(prologue && prologue.active && prologue.lockMovementForIntro && window._activeDialogue);
  } catch (e) {
    return false;
  }
}

export function mesoUiCssExtra() {
  try {
    if (document.getElementById('meso-ui-extra')) return;
    const st = document.createElement('style');
    st.id = 'meso-ui-extra';
    st.textContent = `
#res-float{position:fixed;top:64px;right:12px;z-index:19000;display:flex;flex-direction:column;gap:3px;
  padding:7px 12px 9px;background:rgba(12,8,3,.84);border:1px solid rgba(200,160,60,.5);border-radius:12px;
  box-shadow:0 6px 18px rgba(0,0,0,.45);backdrop-filter:blur(3px);user-select:none}
#res-float .res-float-handle{font:600 10px/1.2 sans-serif;color:#FFD27A;opacity:.7;cursor:grab;letter-spacing:.5px}
#res-float .res-float-handle:active{cursor:grabbing}
#res-float .res-group{display:flex;gap:12px;margin:0;padding:0;background:none;border:0}
#res-float .res-item{display:flex;align-items:center;gap:4px;font-size:13px}
#pause-menu{position:fixed;inset:0;z-index:24000;display:none;align-items:center;justify-content:center;
  background:rgba(4,3,1,.72);backdrop-filter:blur(3px)}
#pause-menu.visible{display:flex}
#pause-menu .pm-box{min-width:300px;max-width:92vw;padding:18px 20px;border-radius:16px;
  background:rgba(18,12,4,.96);border:1px solid rgba(200,160,60,.55);box-shadow:0 18px 50px rgba(0,0,0,.6)}
#pause-menu h2{margin:0 0 4px;font:700 20px Georgia,serif;color:#FFD27A;text-align:center}
#pause-menu .pm-sub{font:12px sans-serif;color:#c9b58a;text-align:center;margin-bottom:12px}
#pause-menu button{display:block;width:100%;margin:6px 0;padding:10px 12px;border:0;border-radius:10px;
  background:#2A2114;color:#F7EEDC;font:600 14px sans-serif;cursor:pointer;text-align:left}
#pause-menu button:hover{background:#3A2C18}
#pause-menu .pm-row{display:flex;gap:8px}
#pause-menu .pm-row button{text-align:center;justify-content:center}
#pause-menu .pm-list{margin:8px 0 4px;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.35);
  font:12px sans-serif;color:#E8DCC0;max-height:150px;overflow:auto}
#pause-menu .pm-list b{color:#FFD27A}
`;
    document.head.appendChild(st);
  } catch (e) {}
}

export function makeDraggable(el, handle) {
  if (!el || !handle) return;
  handle.style.cursor = 'grab';
  handle.title = 'Arrastrar';
  handle.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const rect = el.getBoundingClientRect();
    // Convert to fixed positioning preserving current position
    el.style.position = 'fixed';
    el.style.left = rect.left + 'px';
    el.style.top = rect.top + 'px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.margin = '0';
    el.style.zIndex = '20000';
    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = rect.left;
    const startTop = rect.top;
    handle.style.cursor = 'grabbing';
    function onMove(e) {
      el.style.left = Math.max(0, Math.min(window.innerWidth - 60, startLeft + e.clientX - startX)) + 'px';
      el.style.top  = Math.max(0, Math.min(window.innerHeight - 40, startTop  + e.clientY - startY)) + 'px';
    }
    function onUp() {
      handle.style.cursor = 'grab';
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    e.preventDefault();
  });
}

export function dibujarBriefingDelMundo(ctx, W, H, brief) {
  const s = Math.max(0.62, Math.min(1.3, H / 560));
  const filas = [];
  filas.push({ t: brief.titulo, bold: true, size: 20, color: '#FFD27A', gap: 8, serif: 'Georgia, serif' });
  brief.contexto.forEach((c) => filas.push({ t: c, size: 13, color: 'rgba(255,240,210,0.86)', gap: 3 }));
  filas.push({ t: '', size: 6, color: 'transparent', gap: 8 });
  brief.lugares.forEach((l) => {
    filas.push({ t: '• ' + l.n, bold: true, size: 14.5, color: '#e3c98c', gap: 1 });
    filas.push({ t: l.d, size: 12.5, color: 'rgba(255,235,200,0.8)', gap: 11 });
  });
  const total = filas.reduce((a, f) => a + (f.size + f.gap) * s, 0);
  let y = Math.max(16, H / 2 - total / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  filas.forEach((f) => {
    const size = Math.max(8, f.size * s);
    const alto = (f.size + f.gap) * s;
    if (f.t) {
      ctx.font = (f.bold ? 'bold ' : '') + size.toFixed(1) + 'px ' + (f.serif || 'serif');
      ctx.fillStyle = f.color;
      ctx.fillText(f.t, W / 2, y + alto / 2);
    }
    y += alto;
  });
  ctx.textBaseline = 'alphabetic';
}

export function isMapSceneAvailable(trigger) {
  try {
    if (!trigger) return false;
    if (trigger.oneShot === false) return true;
    return !window._storySceneFlags[String(trigger.id || '')];
  } catch (e) { return false; }
}

export function reputacionTitulo() {
  const value = Number(window._npcReputation) || 0;
  if (value >= 25) return 'ÍDOLO LOCAL';
  if (value >= 10) return 'BIEN QUERIDO';
  if (value <= -25) return 'Peligroso';
  if (value <= -10) return 'Mala fama';
  return 'Desconocido';
}

export function nombreDelJugador() {
  return 'Tú';
}

export function respuestasConversacionConfiguradas(tipo) {
  try {
    const cfg = window.NPC_DIALOGUES && window.NPC_DIALOGUES.conversation;
    if (!cfg || typeof cfg !== 'object') return [];
    const typed = cfg.types && Array.isArray(cfg.types[tipo]) ? cfg.types[tipo] : [];
    const universal = Array.isArray(cfg.universal) ? cfg.universal : [];
    return typed.concat(universal);
  } catch (e) {
    return [];
  }
}

export function cloudAssetUrl(path) {
  return window.__mesoPreload && window.__mesoPreload.isElectron
    ? 'meso-local://' + path
    : path;
}

export function longitudTrazo(t) {
  let l = 0;
  for (let i = 1; i < t.puntos.length; i++) l += Math.hypot(t.puntos[i].x - t.puntos[i - 1].x, t.puntos[i].y - t.puntos[i - 1].y);
  return l;
}

export function puntoEnPolilinea(puntos, t) {
  let total = 0;
  const tramos = [];
  for (let i = 1; i < puntos.length; i++) {
    const d = Math.hypot(puntos[i].x - puntos[i - 1].x, puntos[i].y - puntos[i - 1].y);
    tramos.push(d); total += d;
  }
  if (total <= 0) return { x: puntos[0].x, y: puntos[0].y, ang: 0 };
  let objetivo = total * Math.max(0, Math.min(1, t));
  for (let i = 0; i < tramos.length; i++) {
    if (objetivo <= tramos[i] || i === tramos.length - 1) {
      const k = tramos[i] > 0 ? (objetivo / tramos[i]) : 0;
      const a = puntos[i], b = puntos[i + 1];
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, ang: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    objetivo -= tramos[i];
  }
  const u = puntos[puntos.length - 1];
  return { x: u.x, y: u.y, ang: 0 };
}

export function setAdvStatsVisible(visible) {
  const card = document.getElementById('char-card');
  const btn = document.getElementById('btn-advstats');
  if (!card) return;
  card.classList.toggle('hidden', !visible);
  card.style.display = visible ? '' : 'none';
  if (btn) btn.classList.toggle('active', visible);
}

export function dispatchGamepadKey(action, type) {
  document.dispatchEvent(new KeyboardEvent(type, {
    key: action.key,
    code: action.code,
    bubbles: true,
    cancelable: true
  }));
}

export function readActiveGamepad() {
  if (!navigator.getGamepads) return null;
  const pads = navigator.getGamepads();
  for (let i = 0; pads && i < pads.length; i++) if (pads[i]) return pads[i];
  return null;
}

export function _suavizar(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

export function _opacidadCrecidaPorLluvia(profundidad, nivel) {
  const inicio = profundidad === 1 ? 0.18 : profundidad === 2 ? 0.42 : 0.67;
  return Math.max(0.12, Math.min(1, (nivel - inicio) / 0.28));
}

export function _centroDeVilla(v) {
  if (!v) return null;
  try {
    if (v.houses && v.houses.length) {
      let c = 0, r = 0;
      v.houses.forEach(h => { c += h.c; r += h.r; });
      return { col: c / v.houses.length + 0.5, row: r / v.houses.length + 0.5 };
    }
    return { col: (v.minC + v.maxC) / 2, row: (v.minR + v.maxR) / 2 };
  } catch (e) { return null; }
}

export function _focoDeEntidad(ent, label) {
  try {
    if (!ent) return null;
    const x = (typeof ent.x === 'number') ? ent.x : ent.col;
    const y = (typeof ent.y === 'number') ? ent.y : ent.row;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { col: x + 0.5, row: y + 0.4, label: label || ent.name || 'el personaje' };
  } catch (e) { return null; }
}
