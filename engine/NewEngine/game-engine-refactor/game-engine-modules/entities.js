// Extraido automaticamente: revisar antes de integrar.
export function worldShiftEntityLike(e, dc, dr) {
  if (!e || typeof e !== 'object') return;
  if (Number.isFinite(e.col)) e.col += dc;
  if (Number.isFinite(e.row)) e.row += dr;
  if (Number.isFinite(e.x)) e.x += dc;
  if (Number.isFinite(e.y)) e.y += dr;
  if (Number.isFinite(e.worldX)) e.worldX += dc;
  if (Number.isFinite(e.worldY)) e.worldY += dr;
  if (Number.isFinite(e.targetCol)) e.targetCol += dc;
  if (Number.isFinite(e.targetRow)) e.targetRow += dr;
  if (Number.isFinite(e.homeCol)) e.homeCol += dc;
  if (Number.isFinite(e.homeRow)) e.homeRow += dr;
  if (Number.isFinite(e.homeDoorCol)) e.homeDoorCol += dc;
  if (Number.isFinite(e.homeDoorRow)) e.homeDoorRow += dr;
  if (Array.isArray(e.patrolRoute)) {
    e.patrolRoute.forEach(p => { if (p) { if (Number.isFinite(p.c)) p.c += dc; if (Number.isFinite(p.r)) p.r += dr; } });
  }
  if (e.moveTarget && typeof e.moveTarget === 'object') {
    if (Number.isFinite(e.moveTarget.x)) e.moveTarget.x += dc;
    if (Number.isFinite(e.moveTarget.y)) e.moveTarget.y += dr;
  }
  ['target', '_from', 'buildingBase'].forEach(k => {
    const t = e[k];
    if (t && typeof t === 'object') {
      if (Number.isFinite(t.col)) t.col += dc;
      if (Number.isFinite(t.row)) t.row += dr;
      if (Number.isFinite(t.c)) t.c += dc;
      if (Number.isFinite(t.r)) t.r += dr;
    }
  });
  if (Array.isArray(e.houses)) e.houses.forEach(h => worldShiftEntityLike(h, dc, dr));
  if (Array.isArray(e.military)) e.military.forEach(m => worldShiftEntityLike(m, dc, dr));
}

export function triggerCharacterSwing(ent, power) {
  try {
    if (!ent) return;
    ent._animSwing = { born: Date.now(), ms: 300, power: power || 2 };
  } catch (e) {}
}

export function isDownedEntity(ent, now = Date.now()) {
  return !!(ent && ent._deadUntil && now < ent._deadUntil);
}

export function isPlayerDowned(now = Date.now()) {
  return !!(window._playerDownedUntil && now < window._playerDownedUntil);
}

export function shouldShowEntityHealthBar(entity, nowTs) {
  if (!entity) return false;
  const hp = Number(entity.hp || 0);
  const maxHp = Math.max(1, Number(entity.maxHp || 1));
  if (!Number.isFinite(hp) || !Number.isFinite(maxHp)) return false;
  if (entity._uiLastHp !== hp) {
    entity._uiLastHp = hp;
    entity._uiHealthUntil = nowTs + 2200;
  }
  return hp < maxHp || (entity._uiHealthUntil && nowTs < entity._uiHealthUntil);
}

export function esNpcGuardiaMeteorologico(en) {
  if (!en) return false;
  const tipo = String(en.npcType || '').toLowerCase();
  return en.isGateGuard || en._vigia || en._zonaSigiloId ||
    tipo === 'guard' || tipo === 'gate_guard' || tipo === 'commander';
}

export function npcOcultoEnRefugio(en) {
  return !!(en && (en._weatherSheltered ||
    en.col === -999 || en.row === -999 ||
    (en._holdUntil && Date.now() < en._holdUntil)));
}

export function shouldUpdateEntity(ent, opts = {}) {
  try {
    if (!ent) return false;
    // always update player and nearby selected units
    if (ent.kind === 'player') return true;
    const px = (window.player && typeof window.player.x === 'number') ? window.player.x : 0;
    const py = (window.player && typeof window.player.y === 'number') ? window.player.y : 0;
    const ex = (typeof ent.x === 'number') ? ent.x : (typeof ent.col === 'number' ? ent.col + 0.5 : 0);
    const ey = (typeof ent.y === 'number') ? ent.y : (typeof ent.row === 'number' ? ent.row + 0.5 : 0);
    const d = Math.hypot(ex - px, ey - py);
    // base thresholds
    const NEAR = opts.near || 6; // tiles
    const FAR = opts.far || 28; // tiles
    if (d <= NEAR) return true;
    if (d >= FAR) return false;
    // between near and far, throttle based on distance: less frequent updates
    const now = Date.now();
    const baseInterval = (opts.baseIntervalMs || 600); // default 600ms
    // scale interval from baseInterval to baseInterval*6 based on distance
    const t = (d - NEAR) / Math.max(1, (FAR - NEAR));
    const interval = Math.round(baseInterval * (1 + t * 5));
    const last = ent._lastLogicAt || 0;
    if (now - last < interval) return false;
    ent._lastLogicAt = now;
    return true;
  } catch (e) { return true; }
}

export function confianzaNpc(npc) {
  try {
    const id = npc && npc.id ? String(npc.id) : '';
    return id ? Number(window._npcTrust[id]) || 0 : 0;
  } catch (e) {
    return 0;
  }
}

export function recordarInteraccionNpc(npc, tone, text) {
  try {
    if (!npc || !npc.id) return;
    const id = String(npc.id);
    const memory = window._npcMemories[id] || { lastTone: '', history: [] };
    memory.lastTone = tone;
    memory.lastAt = Date.now();
    memory.history = Array.isArray(memory.history) ? memory.history.slice(-5) : [];
    if (text) memory.history.push(String(text).slice(0, 180));
    window._npcMemories[id] = memory;
  } catch (e) {}
}

export function hasActiveSideMissionFromNpc(npcId) {
  try {
    return !!((window._missions || []).find(m => m && m.isSide && !m.done && m.giverNpcId === npcId));
  } catch (e) {
    return false;
  }
}

export function frasesDeNpc(tipo, epoch) {
  try {
    const todos = window.NPC_DIALOGUES || {};
    const cfg = todos[tipo] || todos.villager || null;
    if (!cfg) return [];
    const ep = epoch || window._currentEpoch || 'mesopotamia';
    const porEpoca = cfg.phrasesPorEpoca;
    if (porEpoca && Array.isArray(porEpoca[ep]) && porEpoca[ep].length) return porEpoca[ep];
    return Array.isArray(cfg.phrases) ? cfg.phrases : [];
  } catch (e) { return []; }
}

export function getNpcMissionMarkerType(ent) {
  try {
    if (!ent) return null;
    const ch = window._storyChapter || 0;
    if (ent.isStoryNPC) {
      if (ch === 0 && ent.npcType === 'elder') return 'primary';
      if (ch === 1 && (ent.npcType === 'priestess' || ent.npcType === 'commissar')) return 'primary';
    }
    // OJO: las misiones secundarias ya NO se anuncian con un «!» encima del
    // vecino. El usuario pidió que el encargo PILLE por sorpresa al hablar; un
    // marcador previo convertiría el mundo en una lista de tareas.
    return null;
  } catch (e) {
    return null;
  }
}
