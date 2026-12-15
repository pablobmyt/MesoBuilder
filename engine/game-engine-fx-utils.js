// engine/game-engine-fx-utils.js
// ─────────────────────────────────────────────────────────────────────────────
// PARTÍCULAS Y SACUDIDAS (feedback visual inmediato)
//
// Antes no había ninguna reacción al golpear o talar: el árbol desaparecía y
// aparecía el recurso, sin más. Aquí se generan partículas en coordenadas de
// MUNDO (se proyectan al dibujar, así que siguen a la cámara y al zoom) para:
//
//   * golpes con arma .......... chispas + polvo, y el objetivo se sacude
//   * talar un árbol ........... virutas de madera + hojas que caen
//   * romper un hierbajo ....... briznas verdes + alguna semilla
//   * recoger un recurso ....... destello corto
//   * caminar .................. pequeñas nubes de polvo del color del terreno
//
// El módulo es independiente del motor: recibe deps mínimas y no toca el mundo.
// ─────────────────────────────────────────────────────────────────────────────

import { ObjectPool, removeSwap } from './performance-runtime-utils.js';

const MAX_PARTICLES = 420;
const MAX_GROUND_MARKS = 240;
const GRAVITY_DEFAULT = 0.055;
const BLOODY_FOOTSTEPS_MS = 3000;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Colores por tipo de material
const PALETTE = {
  wood: ['#8B5A2B', '#A9743C', '#6B4226', '#C89B6A'],
  leaf: ['#4A7C3F', '#6FA84E', '#8DC96A', '#3C6B33'],
  grass: ['#6FA84E', '#8DC96A', '#C9D98A', '#4A7C3F'],
  seed: ['#E8D5A3', '#DAA520', '#FFF6E0'],
  stone: ['#9A9EA3', '#BEC4CB', '#6E7075', '#D5D7DA'],
  dust: ['#C2B184', '#A89468', '#D8C9A0'],
  water: ['#5FB6E8', '#2A6FA3', '#BEE6FF'],
  spark: ['#FFD24A', '#FFF0B0', '#FF9F40'],
  blood: ['#B03A3A', '#8A2626', '#D46A6A']
};

// Color del polvo según el bioma que se pisa
const BIOME_DUST = {
  water: PALETTE.water, deep_water: PALETTE.water, riparian: ['#5E7A4A', '#7A9460', '#B9C79A'],
  alluvial: PALETTE.dust, sand: ['#D8C9A0', '#C2B184', '#E8DCB8'], steppe: ['#B8AC84', '#9A8F6A', '#D2C79E'],
  grass: ['#7FA85A', '#9AC070', '#C2D6A0'], hills: ['#A79C86', '#8E8574', '#C4BBA6'],
  saline: ['#D8D6CC', '#BFC0B8', '#EDEDE6'], marsh: ['#6A8A6A', '#84A284', '#AFC4AF'],
  forest: ['#4A6B3F', '#5E8A4C', '#8DB070'], road: ['#C2B184', '#A89468', '#D8C9A0'],
  concrete_road: ['#B9BDC4', '#9AA0A6', '#D5D9DE'], canal_road: ['#9FB4C0', '#7E97A6', '#C8D6DE']
};

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export function createFx(deps) {
  const worldToScreen = (deps && typeof deps.worldToScreen === 'function') ? deps.worldToScreen : (c, r) => ({ x: c, y: r });
  const getTileSize = (deps && typeof deps.getTileSize === 'function') ? deps.getTileSize : () => 24;
  const getBiomeAt = (deps && typeof deps.getBiomeAt === 'function') ? deps.getBiomeAt : () => null;
  const isWaterAt = (deps && typeof deps.isWaterAt === 'function') ? deps.isWaterAt : (c, r) => {
    const biome = getBiomeAt(c, r);
    return biome === 'water' || biome === 'deep_water';
  };
  const getPlayer = (deps && typeof deps.getPlayer === 'function') ? deps.getPlayer : () => null;

  const parts = [];
  const groundMarks = [];
  let bloodyFeetUntil = 0;
  const particlePool = new ObjectPool(
    () => ({}),
    (p) => {
      p.x = p.y = p.vx = p.vy = 0;
      p.g = p.drag = 0;
      p.life = p.born = 0;
      p.color = '';
      p.size = 0;
      p.kind = '';
      p.phase = p.wobble = 0;
      p.settled = false;
      p.settleY = p.groundLife = null;
    },
    MAX_PARTICLES
  );
  let lastNow = 0;
  // Contador acumulativo: sirve para comprobar en pruebas que un suceso genera
  // partículas aunque ya se hayan desvanecido cuando se lee el estado.
  let spawnedTotal = 0;
  let nextAmbientLeafAt = 0;

  // ── Partículas ────────────────────────────────────────────────────────────
  // x,y en coordenadas de mundo (mismo sistema que ent.x/ent.y).
  function spawn(x, y, opts) {
    const o = opts || {};
    if (parts.length >= MAX_PARTICLES) removeSwap(parts, 0, p => particlePool.release(p));
    spawnedTotal++;
    const p = particlePool.acquire();
    p.x = Number(x) || 0;
    p.y = Number(y) || 0;
    p.vx = Number(o.vx) || 0;
    p.vy = Number(o.vy) || 0;
    p.g = Number.isFinite(o.gravity) ? o.gravity : GRAVITY_DEFAULT;
    p.drag = Number.isFinite(o.drag) ? o.drag : 0.985;
    p.life = Math.max(60, Number(o.life) || 520);
    p.born = Date.now();
    p.color = o.color || '#ffffff';
    p.size = Math.max(1, Number(o.size) || 1.6);
    p.kind = o.kind || 'dust';
    p.phase = Math.random() * Math.PI * 2;
    p.wobble = Number.isFinite(o.wobble) ? o.wobble : 0;
    p.settled = false;
    p.settleY = Number.isFinite(o.settleY) ? o.settleY : null;
    p.groundLife = Number.isFinite(o.groundLife) ? o.groundLife : null;
    parts.push(p);
  }

  function burst(x, y, opts) {
    const o = opts || {};
    const n = Math.max(1, Math.round(Number(o.count) || 8));
    const colors = Array.isArray(o.colors) && o.colors.length ? o.colors : ['#ffffff'];
    const spread = Number.isFinite(o.spread) ? o.spread : Math.PI * 2;
    const dir = Number.isFinite(o.dir) ? o.dir : Math.random() * Math.PI * 2;
    const speed = Number.isFinite(o.speed) ? o.speed : 0.05;
    for (let i = 0; i < n; i++) {
      const ang = dir + (Math.random() - 0.5) * spread;
      const sp = speed * (0.45 + Math.random() * 0.85);
      spawn(x + (Math.random() - 0.5) * (o.jitter || 0.18), y + (Math.random() - 0.5) * (o.jitter || 0.18), {
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - (o.lift || 0),
        gravity: o.gravity,
        drag: o.drag,
        life: (Number(o.life) || 520) * (0.7 + Math.random() * 0.6),
        color: pick(colors),
        size: (Number(o.size) || 1.6) * (0.7 + Math.random() * 0.6),
        kind: o.kind || 'dust',
        wobble: o.wobble
      });
    }
  }

  // ── Presets por acción ───────────────────────────────────────────────────
  // Golpe con arma: chispas y polvo hacia atrás respecto al objetivo.
  function onWeaponHit(target, opts) {
    try {
      if (!target) return;
      const o = opts || {};
      const tx = (typeof target.x === 'number' ? target.x : target.col) + 0.5;
      const ty = (typeof target.y === 'number' ? target.y : target.row) + 0.5;
      const bucket = String(o.bucket || '');
      const colors = bucket === 'enemies' || bucket === 'player' ? PALETTE.blood
        : bucket === 'rabbits' || bucket === 'foxes' ? PALETTE.blood
        : (target.kind === 'resource' ? PALETTE.stone : PALETTE.dust);
      burst(tx, ty - 0.15, { count: 7, colors, speed: 0.055, lift: 0.05, spread: Math.PI * 0.9, life: 430, size: 1.7, jitter: 0.3 });
      burst(tx, ty - 0.1, { count: 3, colors: PALETTE.spark, speed: 0.07, lift: 0.06, life: 260, size: 1.2, jitter: 0.2 });
      shake(target, { amp: 2.4, ms: 260 });
    } catch (e) {}
  }

  // Empieza el tala: el árbol tiembla y suelta unas hojas.
  function onChopStart(ent) {
    try {
      if (!ent) return;
      const x = (typeof ent.x === 'number' ? ent.x : ent.col) + 0.5;
      const y = (typeof ent.y === 'number' ? ent.y : ent.row) + 0.5;
      const isWeed = String(ent.variant || '') === 'weed' || String(ent.variant || '') === 'tallgrass';
      burst(x, y - 0.35, isWeed
        ? { count: 4, colors: PALETTE.grass, speed: 0.035, life: 420, size: 1.4, jitter: 0.25 }
        : { count: 5, colors: PALETTE.leaf, speed: 0.03, life: 900, size: 1.6, gravity: 0.02, wobble: 1, jitter: 0.5 });
      shake(ent, { amp: isWeed ? 2.5 : 1.6, ms: 200 });
    } catch (e) {}
  }

  // Termina de talar / se rompe el hierbajo: el estallido grande.
  function onChopped(ent) {
    try {
      if (!ent) return;
      const x = (typeof ent.x === 'number' ? ent.x : ent.col) + 0.5;
      const y = (typeof ent.y === 'number' ? ent.y : ent.row) + 0.5;
      const variant = String(ent.variant || 'oak');
      const isWeed = variant === 'weed' || variant === 'tallgrass';
      const isBush = variant === 'bush' || variant === 'shrub';
      if (isWeed) {
        burst(x, y - 0.2, { count: 14, colors: PALETTE.grass, speed: 0.06, lift: 0.05, life: 520, size: 1.7, jitter: 0.3 });
        burst(x, y - 0.25, { count: 3, colors: PALETTE.seed, speed: 0.05, lift: 0.08, life: 900, size: 1.3, gravity: 0.07 });
      } else if (isBush) {
        burst(x, y - 0.3, { count: 12, colors: PALETTE.grass.concat(PALETTE.leaf), speed: 0.055, life: 700, size: 1.6, gravity: 0.03, wobble: 1, jitter: 0.4 });
      } else {
        // Árbol: virutas al tronco y hojas que caen desde la copa
        burst(x, y - 0.25, { count: 12, colors: PALETTE.wood, speed: 0.075, lift: 0.06, life: 620, size: 1.9, jitter: 0.22 });
        burst(x, y - 0.9, { count: 16, colors: PALETTE.leaf, speed: 0.05, life: 1100, size: 1.7, gravity: 0.03, wobble: 1.4, jitter: 0.7 });
      }
      // Nube de polvo en la base
      burst(x, y + 0.1, { count: 8, colors: PALETTE.dust, speed: 0.03, life: 700, size: 2.2, gravity: 0.012, jitter: 0.35 });
    } catch (e) {}
  }

  // Recoger un recurso del suelo.
  function onPickup(ent) {
    try {
      if (!ent) return;
      const x = (typeof ent.x === 'number' ? ent.x : ent.col) + 0.5;
      const y = (typeof ent.y === 'number' ? ent.y : ent.row) + 0.5;
      const sub = String(ent.subtype || '');
      const colors = sub === 'stone' ? PALETTE.stone : sub === 'wood' ? PALETTE.wood
        : sub === 'seed' || sub === 'wheat' || sub === 'food' ? PALETTE.seed : PALETTE.dust;
      burst(x, y - 0.15, { count: 5, colors, speed: 0.03, lift: 0.06, life: 380, size: 1.3, gravity: 0.02 });
    } catch (e) {}
  }

  // Pisada: nube de polvo del color del terreno.
  function onFootstep(col, row, opts) {
    try {
      const o = opts || {};
      const biome = o.biome || getBiomeAt(Math.floor(col), Math.floor(row));
      const water = o.water === true || isWaterAt(Math.floor(col), Math.floor(row));
      const now = Date.now();
      if (water) {
        addGroundMark({
          kind: 'ripple',
          x: col,
          y: row + 0.2,
          born: now,
          life: 760,
          strength: o.sprint ? 1.25 : 1,
          seed: Math.random() * 1000
        });
        burst(col, row + 0.18, {
          count: o.sprint ? 6 : 3,
          colors: PALETTE.water,
          speed: o.sprint ? 0.045 : 0.028,
          lift: 0.025,
          life: 420,
          size: 1.35,
          gravity: 0.035,
          jitter: 0.12
        });
        return;
      }

      for (let i = 0; i < groundMarks.length; i++) {
        const mark = groundMarks[i];
        if (mark.kind === 'blood_pool' && now - mark.born < mark.life &&
            Math.hypot(mark.x - col, mark.y - row) < (mark.radius || 0.55)) {
          bloodyFeetUntil = now + BLOODY_FOOTSTEPS_MS;
          break;
        }
      }
      const fpCfg = (typeof window !== 'undefined' && window._mesoDbgFootprints) ? window._mesoDbgFootprints : null;
      const fpOffX = fpCfg && Number.isFinite(fpCfg.offsetX) ? fpCfg.offsetX : 0;
      const fpOffY = fpCfg && Number.isFinite(fpCfg.offsetY) ? fpCfg.offsetY : 0;
      const fpSpread = fpCfg && Number.isFinite(fpCfg.spread) ? fpCfg.spread : null;
      const side = o.side || 1;
      const lateralX = (fpSpread !== null && Number.isFinite(o.side)) ? (side * fpSpread) : (o.offsetX || 0);
      const fpLife = fpCfg && Number.isFinite(fpCfg.life) && fpCfg.life > 0 ? fpCfg.life : 7000;
      const bloody = now < bloodyFeetUntil;
      addGroundMark({
        kind: bloody ? 'bloody_footprint' : 'footprint',
        x: col + lateralX + fpOffX,
        y: row + 0.16 + fpOffY,
        born: now,
        life: bloody ? Math.max(1000, Math.round(fpLife * 0.74)) : fpLife,
        dir: o.dir || (getPlayer() && getPlayer().dir) || 'down',
        side,
        seed: Math.random() * 1000,
        color: bloody ? '#702020' : footprintColor(biome),
        _preview: !!o.preview
      });
      const dustEnabled = !fpCfg || fpCfg.dustEnabled !== false;
      if (dustEnabled && !o.noDust) {
        const dustScale = fpCfg && Number.isFinite(fpCfg.dustScale) ? Math.max(0.2, Math.min(3, fpCfg.dustScale)) : 1;
        const colors = BIOME_DUST[biome] || PALETTE.dust;
        burst(col + lateralX + fpOffX, row + 0.28 + fpOffY, {
          count: o.sprint ? 4 : 2,
          colors,
          speed: o.sprint ? 0.03 : 0.018,
          life: o.sprint ? 460 : 380,
          size: (o.sprint ? 1.9 : 1.5) * dustScale,
          gravity: 0.008,
          jitter: 0.12
        });
      }
    } catch (e) {}
  }

  function onBloodSpill(ent, opts) {
    try {
      if (!ent) return;
      const o = opts || {};
      const now = Date.now();
      const x = Number.isFinite(ent.x) ? ent.x : Number(ent.col) + 0.5;
      const y = Number.isFinite(ent.y) ? ent.y : Number(ent.row) + 0.5;
      addGroundMark({
        kind: 'blood_pool',
        x,
        y: y + 0.1,
        born: now,
        life: Math.max(1000, Number(o.life) || 45000),
        radius: Math.max(0.32, Number(o.radius) || 0.58),
        seed: Math.random() * 1000
      });
      burst(x, y + 0.05, {
        count: o.large ? 18 : 12,
        colors: PALETTE.blood,
        speed: 0.045,
        lift: 0.025,
        life: 780,
        size: 1.8,
        gravity: 0.04,
        jitter: 0.45
      });
    } catch (e) {}
  }

  function footprintColor(biome) {
    if (biome === 'forest' || biome === 'grass' || biome === 'marsh' || biome === 'riparian') return '#35492b';
    if (biome === 'sand' || biome === 'alluvial' || biome === 'steppe') return '#735f3f';
    if (biome === 'road' || biome === 'concrete_road' || biome === 'canal_road') return '#5b554a';
    return '#625a4d';
  }

  function addGroundMark(mark) {
    if (groundMarks.length >= MAX_GROUND_MARKS) groundMarks.splice(0, groundMarks.length - MAX_GROUND_MARKS + 1);
    groundMarks.push(mark);
  }

  // Caída ambiental muy leve: se genera una sola hoja por intervalo global,
  // nunca una lluvia de hojas ni un barrido de todo el bosque por fotograma.
  function onAmbientTree(ent, now) {
    try {
      if (!ent || ent.kind !== 'tree') return;
      const variant = String(ent.variant || '').toLowerCase();
      if (variant === 'weed' || variant === 'tallgrass' || variant === 'hedge' ||
          variant === 'bush' || variant === 'shrub') return;
      const t = Number.isFinite(now) ? now : Date.now();
      if (t < nextAmbientLeafAt) return;
      if (ent._leafNextAt && t < ent._leafNextAt) return;
      ent._leafNextAt = t + 28000 + Math.floor(Math.random() * 42000);
      nextAmbientLeafAt = t + 900 + Math.floor(Math.random() * 1800);
      if (Math.random() > 0.12) return;

      const cx = (typeof ent.x === 'number' ? ent.x : ent.col) + (Math.random() - 0.5) * 0.8;
      const cy = (typeof ent.y === 'number' ? ent.y : ent.row) - 0.75 - Math.random() * 0.55;
      const groundY = (typeof ent.y === 'number' ? ent.y : ent.row) + 0.08;
      spawn(cx, cy, {
        vx: (Math.random() - 0.5) * 0.018,
        vy: 0.002 + Math.random() * 0.004,
        gravity: 0.006,
        drag: 0.995,
        life: 7000,
        color: pick(PALETTE.leaf),
        size: 1.25,
        kind: 'leaf',
        wobble: 1.2,
        settleY: groundY,
        groundLife: 90000
      });
    } catch (e) {}
  }

  // ── Sacudida de entidades ────────────────────────────────────────────────
  function shake(ent, opts) {
    try {
      if (!ent) return;
      const o = opts || {};
      const amp = Number.isFinite(o.amp) ? o.amp : 2;
      const ms = Math.max(60, Number(o.ms) || 220);
      ent._fxShake = { born: Date.now(), ms, amp };
    } catch (e) {}
  }

  // Desplazamiento (en píxeles de pantalla) de una entidad sacudida.
  function shakeOffset(ent, now) {
    try {
      const s = ent && ent._fxShake;
      if (!s) return null;
      const t = (now - s.born) / s.ms;
      if (t >= 1 || t < 0) { ent._fxShake = null; return null; }
      const decay = 1 - t;
      // vaivén rápido y amortiguado: lee como un golpe, no como un temblor
      const w = Math.sin(t * Math.PI * 6.5) * s.amp * decay * decay;
      return { x: Math.round(w), y: Math.round(-Math.abs(w) * 0.35) };
    } catch (e) { return null; }
  }

  // ── Bucle ────────────────────────────────────────────────────────────────
  function update(now) {
    const t = Number.isFinite(now) ? now : Date.now();
    const dt = lastNow ? clamp((t - lastNow) / 16.667, 0.25, 3) : 1;   // pasos de ~1 fotograma
    lastNow = t;
    const player = getPlayer();
    const px = player ? ((typeof player.x === 'number') ? player.x : player.col) : null;
    const py = player ? ((typeof player.y === 'number') ? player.y : player.row) : null;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (p.settleY !== null && p.y >= p.settleY && p.kind === 'leaf') {
        p.settled = true;
        p.y = p.settleY;
        p.vx = 0;
        p.vy = 0;
        p.g = 0;
        p.kind = 'leaf_ground';
        p.life = p.groundLife || 90000;
      }
      if (t - p.born >= p.life) {
        removeSwap(parts, i, expired => particlePool.release(expired));
        continue;
      }

      if (p.kind === 'leaf_ground' && px !== null && py !== null) {
        const dx = p.x - px;
        const dy = p.y - py;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.72 && dist > 0.02) {
          p.vx += (dx / dist) * 0.018 * dt;
          p.vy -= 0.004 * dt;
          p.phase += 0.35 * dt;
          p.vx += Math.sin(p.phase) * 0.004 * dt;
        }
      }
      p.vy += p.g * dt;
      p.vx *= Math.pow(p.drag, dt);
      p.vy *= Math.pow(p.drag, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.wobble) {
        p.phase += 0.22 * dt;
        p.x += Math.sin(p.phase) * 0.012 * p.wobble * dt;
      }
      if (p.kind === 'leaf_ground') {
        p.vx *= Math.pow(0.82, dt);
        p.vy *= Math.pow(0.82, dt);
        if (p.settleY !== null) p.y = p.settleY;
      }
    }
    for (let i = groundMarks.length - 1; i >= 0; i--) {
      if (t - groundMarks[i].born >= groundMarks[i].life) groundMarks.splice(i, 1);
    }
    if (t >= bloodyFeetUntil) bloodyFeetUntil = 0;
  }

  function drawGround(ctx, W, H) {
    if (!ctx || !groundMarks.length) return;
    const tile = getTileSize();
    const now = Date.now();
    ctx.save();
    for (let i = 0; i < groundMarks.length; i++) {
      const mark = groundMarks[i];
      const age = Math.max(0, (now - mark.born) / mark.life);
      if (age >= 1) continue;
      let sc;
      try { sc = worldToScreen(mark.x, mark.y); } catch (e) { continue; }
      if (!sc || sc.x < -48 || sc.x > W + 48 || sc.y < -48 || sc.y > H + 48) continue;

      if (mark.kind === 'ripple') {
        const progress = age;
        const radiusX = Math.max(3, tile * (0.12 + progress * 0.42) * (mark.strength || 1));
        const radiusY = Math.max(1.5, radiusX * 0.34);
        ctx.globalAlpha = Math.max(0, (1 - progress) * 0.72);
        ctx.strokeStyle = '#d8f1ff';
        ctx.lineWidth = Math.max(1, tile * 0.035);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, radiusX, radiusY, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (progress < 0.7) {
          ctx.globalAlpha = Math.max(0, (0.7 - progress) * 0.5);
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, radiusX * 0.68, radiusY * 0.68, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        continue;
      }

      if (mark.kind === 'blood_pool') {
        const radius = Math.max(4, tile * (mark.radius || 0.58));
        const fade = age < 0.72 ? 0.72 : 0.72 * (1 - (age - 0.72) / 0.28);
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#681b1b';
        const seed = mark.seed || 0;
        for (let j = 0; j < 9; j++) {
          const angle = j * 2.399 + seed;
          const spread = radius * (0.18 + ((j * 37 + seed) % 41) / 100);
          const dx = Math.cos(angle) * spread;
          const dy = Math.sin(angle) * spread * 0.45;
          const size = radius * (0.34 + ((j * 19) % 25) / 100);
          ctx.beginPath();
          ctx.ellipse(sc.x + dx, sc.y + dy, size, size * 0.42, angle * 0.13, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = fade * 0.55;
        ctx.fillStyle = '#9c3030';
        ctx.beginPath();
        ctx.ellipse(sc.x - radius * 0.08, sc.y - radius * 0.05, radius * 0.48, radius * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      const fpCfg = (typeof window !== 'undefined' && window._mesoDbgFootprints) ? window._mesoDbgFootprints : null;
      const fpScale = fpCfg && Number.isFinite(fpCfg.scale) ? clamp(fpCfg.scale, 0.2, 4) : 1;
      const fpLenScale = fpCfg && Number.isFinite(fpCfg.lengthScale) ? clamp(fpCfg.lengthScale, 0.3, 3) : 1;
      const fpWidScale = fpCfg && Number.isFinite(fpCfg.widthScale) ? clamp(fpCfg.widthScale, 0.3, 3) : 1;
      const fpAlpha = fpCfg && Number.isFinite(fpCfg.alpha) ? clamp(fpCfg.alpha, 0.05, 1) : 0.42;
      const bloody = mark.kind === 'bloody_footprint';
      const fade = mark._preview ? 1 : Math.max(0, 1 - age);
      ctx.globalAlpha = fade * (bloody ? Math.max(0.5, fpAlpha * 1.6) : fpAlpha);
      ctx.fillStyle = mark.color || '#625a4d';
      let angle = 0;
      const dir = String(mark.dir || 'down');
      if (dir === 'left' || dir === 'right' || dir === 'up' || dir === 'down') {
        const vectors = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
        const v = vectors[dir];
        let to = worldToScreen(mark.x + v[0], mark.y + v[1]);
        angle = Math.atan2(to.y - sc.y, to.x - sc.x) - Math.PI / 2;
      }
      // Pisada pixel-art de DOS pies (izquierdo y derecho ligeramente escalonados)
      const px = Math.max(1, Math.round(tile * 0.042 * fpScale));
      const sepX = Math.max(2, Math.round(px * 2.1 * fpWidScale));
      const offY = Math.max(1, Math.round(px * 1.4 * fpLenScale));
      const footCol = mark.color || (bloody ? '#681b1b' : '#625a4d');
      const rimCol = bloody ? '#3b0e0e' : 'rgba(36, 22, 14, 0.42)';
      const drawFoot = (fx, fy) => {
        const x0 = Math.round(fx - px);
        const y0 = Math.round(fy - px * 1.5);
        // Sutil borde oscuro pixel-art
        ctx.fillStyle = rimCol;
        ctx.fillRect(x0 - 1, y0, px * 2 + 2, px * 3);
        ctx.fillStyle = footCol;
        // Planta (2×2 px) + talón (1×1 px) + dedos
        ctx.fillRect(x0, y0, px * 2, Math.max(1, Math.round(px * 1.6)));
        ctx.fillRect(x0, y0 + Math.round(px * 2), Math.max(1, Math.round(px * 1.4)), Math.max(1, Math.round(px * 1.1)));
      };
      ctx.save();
      ctx.translate(Math.round(sc.x), Math.round(sc.y));
      ctx.rotate(angle);
      drawFoot(-sepX, -offY * 0.5);
      drawFoot(sepX, offY * 0.5);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function draw(ctx, W, H) {
    if (!ctx || !parts.length) return;
    const tile = getTileSize();
    const now = Date.now();
    ctx.save();
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const t = Math.min(1, (now - p.born) / p.life);
      let sc;
      try { sc = worldToScreen(p.x, p.y); } catch (e) { continue; }
      if (!sc) continue;
      if (sc.x < -32 || sc.x > (W + 32) || sc.y < -32 || sc.y > (H + 32)) continue;
      const alpha = Math.max(0, 1 - t * t);
      const size = Math.max(1, p.size * (1 - t * 0.45) * clamp(tile / 24, 0.6, 2.4));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.kind === 'dust') {
        ctx.beginPath();
        ctx.arc(Math.round(sc.x), Math.round(sc.y), Math.max(1, size * 0.9), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // virutas, hojas y briznas: rectángulos cortos que giran al caer
        const w = Math.max(1, Math.round(size));
        const h = Math.max(1, Math.round(size * (p.kind === 'leaf' ? 0.6 : 0.85)));
        ctx.fillRect(Math.round(sc.x - w / 2), Math.round(sc.y - h / 2), w, h);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function previewFootsteps(col, row, dir) {
    try {
      clearFootstepPreview();
      const d = dir || (getPlayer() && getPlayer().dir) || 'down';
      const stepVec = d === 'left' ? [1, 0] : d === 'right' ? [-1, 0] : d === 'up' ? [0, 1] : [0, -1];
      const fpCfg = (typeof window !== 'undefined' && window._mesoDbgFootprints) ? window._mesoDbgFootprints : null;
      const spread = fpCfg && Number.isFinite(fpCfg.spread) ? fpCfg.spread : 0.17;
      for (let i = 0; i < 4; i++) {
        const side = (i % 2 === 0) ? -1 : 1;
        onFootstep(col + stepVec[0] * (i * 0.55), row + stepVec[1] * (i * 0.55), {
          offsetX: side * spread,
          side,
          dir: d,
          water: false,
          noDust: true,
          preview: true
        });
      }
    } catch (e) {}
  }

  function clearFootstepPreview() {
    for (let i = groundMarks.length - 1; i >= 0; i--) {
      if (groundMarks[i] && groundMarks[i]._preview) groundMarks.splice(i, 1);
    }
  }

  function clear() {
    for (let i = 0; i < parts.length; i++) particlePool.release(parts[i]);
    parts.length = 0;
    groundMarks.length = 0;
    bloodyFeetUntil = 0;
  }

  return {
    spawn, burst, update, draw, drawGround, clear,
    shake, shakeOffset,
    onWeaponHit, onChopStart, onChopped, onPickup, onFootstep, onBloodSpill,
    previewFootsteps, clearFootstepPreview,
    onAmbientTree,
    get count() { return parts.length; },
    get groundCount() { return groundMarks.length; },
    get bloodyFeetRemaining() { return Math.max(0, bloodyFeetUntil - Date.now()); },
    get pooled() { return particlePool.size; },
    get spawnedTotal() { return spawnedTotal; },
    palette: PALETTE
  };
}
