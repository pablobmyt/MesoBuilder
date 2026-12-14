/* Cargador ligero de configuración YAML para MesoBuilder (sin dependencias). */
(function () {
  'use strict';

  const STORAGE_KEY = 'meso.config.overrides.v1';
  const YAML_URL = 'config/game-settings.yaml';

  const DEFAULTS = {
    rendering: {
      unbounded_zoom: false,
      lod_enabled: false,
      pixi_terrain: true,
      pixi_hud: true,
      static_overview_atlas: false,
      weather_overlay: true,
      cloud_overlay: true,
      fog_of_war: true,
      cull_pad: 48,
      offscreen_margin_px: 140
    },
    gameplay: {
      throw_aim_timescale: 0.14,
      naram_enabled: true,
      ambient_birds: true,
      meso_wildlife: true,
      river_crocodiles: true,
      free_mode_events: true,
      npc_rain_reactions: true,
      npc_thrown_critter_reactions: true
    },
    debug: {
      enabled: false
    }
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function parseScalar(raw) {
    const v = String(raw || '').trim();
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (v === 'null' || v === '~') return null;
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      return v.slice(1, -1);
    }
    return v;
  }

  // Parser YAML simple de secciones + pares clave: valor (con comentarios #)
  function parseSimpleYaml(text) {
    const out = {};
    let section = null;
    const lines = String(text || '').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const cleaned = lines[i].replace(/\s+#.*$/, '').replace(/^\s*#.*$/, '').replace(/\s+$/, '');
      if (!cleaned.trim()) continue;
      const indent = cleaned.match(/^ */)[0].length;
      const m = cleaned.trim().match(/^([a-zA-Z0-9_.-]+):(.*)$/);
      if (!m) continue;
      const key = m[1];
      const rest = m[2].trim();
      if (indent === 0 && rest === '') {
        section = key;
        if (!out[section] || typeof out[section] !== 'object') out[section] = {};
      } else if (section && indent > 0) {
        out[section][key] = parseScalar(rest);
      } else {
        out[key] = parseScalar(rest);
      }
    }
    return out;
  }

  function deepMerge(base, patch) {
    if (!patch || typeof patch !== 'object') return base;
    for (const k of Object.keys(patch)) {
      const pv = patch[k];
      if (pv && typeof pv === 'object' && !Array.isArray(pv)) {
        if (!base[k] || typeof base[k] !== 'object') base[k] = {};
        deepMerge(base[k], pv);
      } else if (pv !== undefined) {
        base[k] = pv;
      }
    }
    return base;
  }

  let data = clone(DEFAULTS);
  try {
    const rawOv = localStorage.getItem(STORAGE_KEY);
    if (rawOv) deepMerge(data, JSON.parse(rawOv));
  } catch (e) {}

  function get(path, fallback) {
    const parts = String(path || '').split('.');
    let cur = data;
    for (const p of parts) {
      if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
      else return fallback;
    }
    return cur;
  }

  function set(path, value, persist = true) {
    const parts = String(path || '').split('.');
    let cur = data;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts[i];
      if (!cur[p] || typeof cur[p] !== 'object') cur[p] = {};
      cur = cur[p];
    }
    cur[parts[parts.length - 1]] = value;
    if (persist) {
      try {
        const ov = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        let c = ov;
        for (let i = 0; i < parts.length - 1; i++) {
          if (!c[parts[i]] || typeof c[parts[i]] !== 'object') c[parts[i]] = {};
          c = c[parts[i]];
        }
        c[parts[parts.length - 1]] = value;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ov));
      } catch (e) {}
    }
    return value;
  }

  async function reload() {
    try {
      const res = await fetch(YAML_URL + '?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return false;
      const yamlText = await res.text();
      const parsed = parseSimpleYaml(yamlText);
      const next = clone(DEFAULTS);
      deepMerge(next, parsed);
      try {
        const rawOv = localStorage.getItem(STORAGE_KEY);
        if (rawOv) deepMerge(next, JSON.parse(rawOv));
      } catch (e) {}
      data = next;
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearOverrides() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    return reload();
  }

  window.MESO_CONFIG = {
    get,
    set,
    all: () => clone(data),
    reload,
    clearOverrides,
    isLodEnabled: () => !!get('rendering.lod_enabled', false),
    setLod: (enabled) => set('rendering.lod_enabled', !!enabled),
    isPixiTerrainEnabled: () => !!get('rendering.pixi_terrain', true),
    isPixiHudEnabled: () => !!get('rendering.pixi_hud', true)
  };

  void reload();
})();
