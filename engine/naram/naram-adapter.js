/* Adaptador experimental de NARAM para MESOBUILDER. */
(function () {
  'use strict';

  const SAVE_KEY = 'meso.naram.memory.v1';
  const ARCHETYPE_MAP = {
    farmer: 'farmer',
    farmer_south: 'farmer',
    farmer_north: 'farmer',
    merchant: 'merchant',
    guard: 'guard',
    gate_guard: 'guard',
    commissar: 'guard',
    scribe: 'scribe',
    priestess: 'priestess',
    drunk: 'drunk',
    villager: 'villager',
    shepherd: 'shepherd',
    elder: 'elder',
    storyteller: 'storyteller',
    survivor: 'survivor',
    oficial_estraperlo: 'oficial_estraperlo',
    fisher: 'fisher',
    child: 'child'
  };

  function readFlag() {
    try {
      const params = new URLSearchParams(location.search);
      if (params.has('naram')) return params.get('naram') === '1';
      const stored = localStorage.getItem('meso.naram.enabled');
      if (stored !== null) return stored === '1';
      if (window.__mesoPreload && typeof window.__mesoPreload.enableNaramExperimental === 'boolean') {
        return window.__mesoPreload.enableNaramExperimental;
      }
    } catch (e) {}
    return true;
  }

  let enabled = readFlag();

  function restore() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw || !window.MesoDialogue || typeof window.MesoDialogue.importState !== 'function') return false;
      const state = JSON.parse(raw);
      if (!state || state.schemaVersion !== 3) return false;
      window.MesoDialogue.importState(state);
      return true;
    } catch (e) {
      console.warn('[NARAM] No se pudo restaurar la memoria experimental.', e);
      return false;
    }
  }

  let _persistTimer = 0;
  function persist() {
    try {
      if (!window.MesoDialogue || typeof window.MesoDialogue.exportState !== 'function') return false;
      const state = window.MesoDialogue.exportState();
      if (!state || state.schemaVersion !== 3) return false;
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.warn('[NARAM] No se pudo guardar la memoria experimental.', e);
      return false;
    }
  }
  function persistDebounced() {
    if (_persistTimer) clearTimeout(_persistTimer);
    _persistTimer = setTimeout(() => { _persistTimer = 0; persist(); }, 400);
  }
  function currentEra() {
    return ['mesopotamia', 'medieval', 'urss'].includes(window._currentEpoch)
      ? window._currentEpoch
      : 'mesopotamia';
  }
  function buildLiveContext(playerName) {
    let timeLabel = '', dateLabel = '', weatherLabel = '';
    try {
      if (typeof window.dayHour === 'number' && Number.isFinite(window.dayHour)) {
        const hh = Math.floor(window.dayHour) % 24;
        const mm = Math.floor((window.dayHour - Math.floor(window.dayHour)) * 60);
        timeLabel = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
      }
      if (typeof window.dayCount === 'number' && Number.isFinite(window.dayCount)) {
        dateLabel = 'Día ' + window.dayCount;
      }
      const wState = (window.MESO_CLIMA && window.MESO_CLIMA.estado && window.MESO_CLIMA.estado().atmosfera) || window._weatherState;
      if (wState && wState.label) weatherLabel = String(wState.label);
    } catch (e) {}
    return {
      playerName: playerName,
      timeLabel,
      dateLabel,
      weather: weatherLabel,
      locations: {},
      npcStatuses: {},
      availableQuests: []
    };
  }
  function playerIdOf(playerName) {
    return String(playerName || 'adapa').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'adapa';
  }

  function stableInstanceId(npc) {
    const id = String(npc && (npc.id || npc.name) || 'unknown-npc');
    return id.replace(/\W+/g, '_').replace(/^_+|_+$/g, '').slice(0, 120) || 'unknown-npc';
  }

  function archetype(npc) {
    const raw = String(npc && (npc.npcType || npc.type) || 'villager').toLowerCase();
    return ARCHETYPE_MAP[raw] || 'villager';
  }

  function reply(npc, text) {
    if (!enabled || !window.MesoDialogue || typeof window.MesoDialogue.reply !== 'function') return null;
    const cleanText = String(text || '').trim();
    if (!cleanText) return null;
    const npcId = archetype(npc);
    const era = currentEra();
    const playerName = typeof window.nombreDelJugador === 'function' ? window.nombreDelJugador() : 'Adapa';
    const playerId = playerIdOf(playerName);
    const instanceId = stableInstanceId(npc);
    const context = buildLiveContext(playerName);
    try {
      const result = window.MesoDialogue.reply({
        npcId,
        instanceId,
        playerId,
        era,
        text: cleanText,
        context
      });
      persistDebounced();
      return result && typeof result.text === 'string' ? result : null;
    } catch (e) {
      console.warn('[NARAM] Respuesta descartada por una petición inválida.', e);
      return null;
    }
  }

  function recordEvent(npc, eventName, details) {
    if (!enabled || !window.MesoDialogue || typeof window.MesoDialogue.recordEvent !== 'function') return false;
    try {
      const playerName = typeof window.nombreDelJugador === 'function' ? window.nombreDelJugador() : 'Adapa';
      window.MesoDialogue.recordEvent(archetype(npc), currentEra(), eventName, Object.assign({
        instanceId: stableInstanceId(npc),
        playerId: playerIdOf(playerName)
      }, details || {}));
      persistDebounced();
      return true;
    } catch (e) {
      console.warn('[NARAM] No se pudo registrar el evento.', e);
      return false;
    }
  }

  window.MesoNaram = {
    enabled: () => enabled,
    setEnabled: (value) => {
      enabled = !!value;
      try { localStorage.setItem('meso.naram.enabled', enabled ? '1' : '0'); } catch (e) {}
      return enabled;
    },
    reply,
    recordEvent,
    exportState: () => {
      try { return window.MesoDialogue ? window.MesoDialogue.exportState() : null; } catch (e) { return null; }
    },
    inspect: (npc) => {
      try {
        if (!window.MesoDialogue || typeof window.MesoDialogue.inspect !== 'function') return null;
        return window.MesoDialogue.inspect(archetype(npc), window._currentEpoch || 'mesopotamia', {
          instanceId: stableInstanceId(npc),
          playerId: 'adapa'
        });
      } catch (e) { return null; }
    }
  };

  restore();

  try {
    const canvas = document.getElementById('naram-memory-map');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      const points = [[110,38],[54,79],[167,72],[42,145],[103,126],[178,151],[109,188],[74,180]];
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = 'rgba(104,190,180,0.38)';
      ctx.lineWidth = 1;
      [[0,1],[0,2],[1,4],[2,4],[1,3],[3,5],[4,5],[4,7],[5,6],[7,6]].forEach(([a,b]) => {
        ctx.beginPath();
        ctx.moveTo(points[a][0], points[a][1]);
        ctx.lineTo(points[b][0], points[b][1]);
        ctx.stroke();
      });
      points.forEach((point, index) => {
        ctx.beginPath();
        ctx.fillStyle = index % 3 === 0 ? 'rgba(202,167,95,0.82)' : 'rgba(151,210,202,0.78)';
        ctx.arc(point[0], point[1], index % 3 === 0 ? 3.6 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } catch (e) {}

  window.MESO_NARAM = window.MesoNaram;
})();
