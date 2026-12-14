// ── Fauna silvestre mesopotámica en 8 direcciones (lienzo uniforme) ─────────
// Especies históricamente presentes en el Éufrates y las llanuras de Sumeria:
//   · gazelle   — Gacela de arena (manadas rápidas en las llanuras secas)
//   · turtle    — Tortuga del Éufrates (tomando el sol / nadando junto al río)
//   · dragonfly — Libélula azul-turquesa (revoloteando sobre la orilla)
//   · locust    — Langosta del desierto (enjambres en 8 direcciones)

export const WILDLIFE_DIR8_LIST = ['e', 'ne', 'n', 'nw', 'w', 'sw', 's', 'se'];
export const WILDLIFE_SPECIES = ['gazelle', 'turtle', 'dragonfly', 'locust'];

const CFG = {
  gazelle: {
    w: 22,
    h: 20,
    pal: {
      O: '#261A10', // contorno marrón oscuro
      L: '#DFB782', // dorso arena iluminado
      M: '#C1905A', // pelaje leonado medio
      D: '#8D5F34', // franja lateral / sombra
      W: '#F4ECDC', // vientre, grupa y pecho crema
      H: '#4D3B2B', // cuernos anillados oscuros
      K: '#382518', // pezuñas / morro
      E: '#16100A', // ojo
    },
  },
  turtle: {
    w: 18,
    h: 16,
    pal: {
      O: '#1D2216', // contorno verde-oliva oscuro
      L: '#7B8A56', // caparazón iluminado
      M: '#566439', // caparazón oliva medio
      D: '#3B4526', // borde / patrón del caparazón
      C: '#C8B98B', // plastrón / cuello crema-ocre
      S: '#6A7A4C', // piel de patas y cabeza
      E: '#15120D', // ojo oscuro
    },
  },
  dragonfly: {
    w: 14,
    h: 12,
    pal: {
      O: '#142428', // contorno
      T: '#39B8BE', // tórax / abdomen turquesa del Éufrates
      B: '#267E8A', // segmentos azul-verdoso
      G: '#D4A84A', // reflejo bronce
      W: '#E4F4F6', // alas translúcidas
    },
  },
  locust: {
    w: 14,
    h: 12,
    pal: {
      O: '#2A1D0E', // contorno marrón oscuro
      Y: '#DFB653', // cuerpo ámbar-dorado de langosta gregaria
      M: '#B88432', // franjas ocre-marrón
      D: '#6E4C22', // patas saltadoras / antenas / ojo
      W: '#F0E4C4', // alas translúcidas crema-ámbar
      A: '#C9A86A', // borde de alas
    },
  },
};

const CACHE = new Map();
const MAX_CACHE = 512;

export function vectorToWildlifeDir8(dx, dy) {
  if (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001) return 'e';
  const oct = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  const m = { '0': 'e', '1': 'se', '2': 's', '3': 'sw', '4': 'w', '-4': 'w', '-3': 'nw', '-2': 'n', '-1': 'ne' };
  return m[String(oct)] || 'e';
}

function makeBuf(w, h) {
  const grid = Array.from({ length: h }, () => new Array(w).fill(null));
  const set = (x, y, ch) => {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix >= 0 && ix < w && iy >= 0 && iy < h && ch) grid[iy][ix] = ch;
  };
  return { w, h, grid, set };
}

function seg(buf, x0, y0, x1, y1, ch, thick = 1) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.6));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    buf.set(x, y, ch);
    if (thick > 1) buf.set(x, y + 0.85, ch);
  }
}

function outline(buf, ch) {
  const { w, h, grid } = buf;
  const pts = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x]) continue;
      if (
        (x > 0 && grid[y][x - 1]) ||
        (x < w - 1 && grid[y][x + 1]) ||
        (y > 0 && grid[y - 1][x]) ||
        (y < h - 1 && grid[y + 1][x])
      ) pts.push([x, y]);
    }
  }
  for (const [x, y] of pts) grid[y][x] = ch;
}

function dirMeta(dir8) {
  if (dir8 === 'w') return { base: 'e', flip: true };
  if (dir8 === 'sw') return { base: 'se', flip: true };
  if (dir8 === 'nw') return { base: 'ne', flip: true };
  return { base: dir8, flip: false };
}

function buildFrame(species, dir8, state, f) {
  const cfg = CFG[species] || CFG.gazelle;
  const { w, h, pal } = cfg;
  const key = `${species}|${dir8}|${state}|${f}`;
  const hit = CACHE.get(key);
  if (hit) return hit;

  const { base, flip } = dirMeta(dir8);
  const buf = makeBuf(w, h);
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  const ph = (f / 6) * Math.PI * 2;
  const moving = state === 'run' || state === 'walk' || state === 'swim';

  if (species === 'gazelle') {
    const bob = moving ? -Math.abs(Math.sin(ph)) * 1.15 : (Math.sin(ph) > 0.5 ? 0.35 : 0);
    const graze = (!moving && state === 'graze') ? 2.2 : 0;
    const by = cy + 0.8 + bob;

    if (base === 's' || base === 'n') {
      const isFront = base === 's';
      // Patas (frente / atrás)
      const stride = moving ? Math.sin(ph) * 1.2 : 0;
      seg(buf, cx - 1.6, by + 1.5, cx - 1.6, by + 5.6 - Math.max(0, stride), 'M', 1);
      seg(buf, cx + 1.6, by + 1.5, cx + 1.6, by + 5.6 - Math.max(0, -stride), 'M', 1);
      buf.set(cx - 1.6, by + 5.8 - Math.max(0, stride), 'K');
      buf.set(cx + 1.6, by + 5.8 - Math.max(0, -stride), 'K');
      // Cuerpo esbelto
      for (let dy = -2.0; dy <= 2.2; dy += 0.8) {
        for (let dx = -2.4; dx <= 2.4; dx += 0.8) {
          if ((dx * dx) / 6.0 + (dy * dy) / 4.8 <= 1) {
            const c = dy > 1.0 ? 'W' : (Math.abs(dx) > 1.6 ? 'D' : (dy < -0.6 ? 'L' : 'M'));
            buf.set(cx + dx, by + dy, c);
          }
        }
      }
      // Cuello + cabeza + cuernos curvados
      const hy = by - 3.6 + graze;
      seg(buf, cx, by - 1.2, cx, hy + 0.6, isFront ? 'W' : 'L', 1);
      buf.set(cx - 1, hy, 'L'); buf.set(cx, hy, isFront ? 'W' : 'L'); buf.set(cx + 1, hy, 'L');
      buf.set(cx - 1.6, hy - 0.6, 'L'); buf.set(cx + 1.6, hy - 0.6, 'L');
      if (isFront) {
        buf.set(cx - 0.8, hy + 0.1, 'E');
        buf.set(cx + 0.8, hy + 0.1, 'E');
        buf.set(cx, hy + 0.8, 'K');
      } else {
        buf.set(cx, by + 1.8, 'W');
        buf.set(cx, by + 2.6, 'K');
      }
      // Cuernos lira
      seg(buf, cx - 0.8, hy - 1.0, cx - 1.8, hy - 3.5, 'H', 1);
      seg(buf, cx + 0.8, hy - 1.0, cx + 1.8, hy - 3.5, 'H', 1);
    } else {
      // Perfil E / diagonales SE, NE
      const isSE = base === 'se';
      const isNE = base === 'ne';
      const len = isSE || isNE ? 4.0 : 4.8;
      // Patas traseras + delanteras (con galope vivo!)
      const l1 = moving ? Math.sin(ph) * 2.2 : 0;
      const l2 = moving ? Math.sin(ph + Math.PI) * 2.2 : 0;
      const lift1 = moving ? Math.max(0, Math.cos(ph)) * 1.4 : 0;
      const lift2 = moving ? Math.max(0, -Math.cos(ph)) * 1.4 : 0;
      // Patas lejanas (sombra)
      seg(buf, cx - len * 0.65, by + 1.0, cx - len * 0.65 - l2 * 0.7, by + 5.6 - lift2, 'D', 1);
      seg(buf, cx + len * 0.55, by + 1.0, cx + len * 0.55 + l2 * 0.7, by + 5.6 - lift2, 'D', 1);
      // Patas cercanas
      seg(buf, cx - len * 0.52, by + 1.2, cx - len * 0.52 - l1, by + 5.8 - lift1, 'M', 1);
      seg(buf, cx + len * 0.68, by + 1.2, cx + len * 0.68 + l1, by + 5.8 - lift1, 'M', 1);
      buf.set(cx - len * 0.52 - l1, by + 6.0 - lift1, 'K');
      buf.set(cx + len * 0.68 + l1, by + 6.0 - lift1, 'K');
      // Cola corta crema + punta negra
      buf.set(cx - len * 0.95, by + 0.2, 'W');
      buf.set(cx - len * 1.15, by + 0.9, 'K');
      // Torso esbelto con franja oscura y vientre crema
      for (let dx = -len; dx <= len; dx += 0.75) {
        for (let dy = -1.7; dy <= 1.8; dy += 0.75) {
          if ((dx * dx) / (len * len * 1.05) + (dy * dy) / 3.4 <= 1) {
            let c = 'M';
            if (dy > 0.75) c = 'W';
            else if (dy > 0.15 && dy <= 0.75) c = 'D';
            else if (dy < -0.7) c = 'L';
            buf.set(cx + dx, by + dy, c);
          }
        }
      }
      // Cuello largo y grácil + cabeza + cuernos curvados hacia atrás
      const nx = cx + len * 0.78;
      const hx = nx + (graze > 0 ? 1.8 : 0.9);
      const hy = by - 3.9 + graze;
      seg(buf, nx, by - 0.5, hx, hy + 0.6, 'L', 2);
      buf.set(hx - 0.3, hy + 1.2, 'W');
      buf.set(hx, hy, 'L');
      buf.set(hx + 0.9, hy + 0.1, 'W');
      buf.set(hx + 1.7, hy + 0.4, 'K');
      if (!isNE) buf.set(hx + 0.6, hy - 0.1, 'E');
      // Oreja + cuerno curvado
      buf.set(hx - 1.0, hy - 0.8, 'L');
      seg(buf, hx - 0.3, hy - 0.8, hx - 2.3, hy - 3.0, 'H', 1);
      seg(buf, hx - 2.3, hy - 3.0, hx - 3.1, hy - 3.2, 'H', 1);
    }
    outline(buf, 'O');
  } else if (species === 'turtle') {
    const bob = moving ? Math.sin(ph) * 0.4 : 0;
    const by = cy + 0.6 + bob;
    const pad = moving ? Math.sin(ph) * 1.1 : 0;

    if (base === 's' || base === 'n') {
      const isFront = base === 's';
      // Patas remadoras
      seg(buf, cx - 3.2, by - 0.8, cx - 4.8, by - 1.0 + pad, 'S', 1);
      seg(buf, cx + 3.2, by - 0.8, cx + 4.8, by - 1.0 - pad, 'S', 1);
      seg(buf, cx - 2.8, by + 2.2, cx - 4.2, by + 2.8 - pad, 'S', 1);
      seg(buf, cx + 2.8, by + 2.2, cx + 4.2, by + 2.8 + pad, 'S', 1);
      // Cabeza / cola
      if (isFront) {
        seg(buf, cx, by + 2.2, cx, by + 4.4, 'S', 2);
        buf.set(cx - 0.7, by + 3.9, 'E');
        buf.set(cx + 0.7, by + 3.9, 'E');
      } else {
        seg(buf, cx, by - 2.2, cx, by - 4.2, 'S', 2);
        buf.set(cx, by + 3.6, 'S');
      }
    } else {
      // Perfil / diagonal
      const dxDir = base === 'se' ? 0.85 : (base === 'ne' ? 0.85 : 1);
      const dyDir = base === 'se' ? 0.35 : (base === 'ne' ? -0.35 : 0);
      // Cola
      buf.set(cx - 4.4 * dxDir, by + 1.0 - dyDir, 'S');
      // Patas
      seg(buf, cx - 2.2, by + 2.0, cx - 3.0 - pad, by + 3.2, 'S', 1);
      seg(buf, cx + 1.8, by + 2.0, cx + 2.8 + pad, by + 3.2, 'S', 1);
      // Cuello alargado (típico de la tortuga blanda del Éufrates)
      const hx = cx + 4.6 * dxDir;
      const hy = by + 0.2 + dyDir * 2.5 - (moving ? Math.sin(ph) * 0.3 : 0);
      seg(buf, cx + 2.6, by + 0.5, hx, hy, 'S', 2);
      buf.set(hx + 0.7 * dxDir, hy - 0.2, 'E');
    }
    // Caparazón abombado oliva con brillo y borde crema
    for (let dy = -2.8; dy <= 2.2; dy += 0.75) {
      for (let dx = -3.8; dx <= 3.8; dx += 0.75) {
        if ((dx * dx) / 14.5 + (dy * dy) / 7.5 <= 1) {
          let c = 'M';
          if (dy > 1.35) c = 'C';
          else if ((Math.abs(Math.round(dx)) + Math.abs(Math.round(dy))) % 3 === 0) c = 'D';
          else if (dy < -0.7 && dx > -1.8 && dx < 1.8) c = 'L';
          buf.set(cx + dx, by + dy, c);
        }
      }
    }
    outline(buf, 'O');
  } else if (species === 'locust') {
    // Langosta del desierto en vuelo: cuerpo segmentado ámbar, patas traseras dobladas y alas batiendo
    const flap = Math.sin(ph * 2) * 1.9;
    const isVert = base === 's' || base === 'n';
    const isSE = base === 'se';
    const isNE = base === 'ne';
    const dx = isVert ? 0 : 1;
    const dy = base === 's' ? 0.85 : (base === 'n' ? -0.85 : (isSE ? 0.5 : (isNE ? -0.5 : 0)));
    // Abdomen segmentado detrás
    seg(buf, cx, cy, cx - dx * 3.8, cy - dy * 3.4, 'Y', 1);
    buf.set(cx - dx * 1.8, cy - dy * 1.6, 'M');
    buf.set(cx - dx * 3.2, cy - dy * 2.8, 'M');
    // Tórax + cabeza + ojo
    buf.set(cx + dx * 0.8, cy + dy * 0.6, 'Y');
    buf.set(cx + dx * 1.9, cy + dy * 1.5, 'Y');
    buf.set(cx + dx * 2.3, cy + dy * 1.7 - 0.5, 'D');
    // Antenas finas
    buf.set(cx + dx * 3.2, cy + dy * 2.2 - 1.0, 'D');
    buf.set(cx + dx * 3.5, cy + dy * 2.5 - 0.3, 'D');
    // Patas traseras saltadoras
    buf.set(cx - dx * 0.9, cy - dy * 0.5 + 1.2, 'D');
    buf.set(cx - dx * 2.1, cy - dy * 1.3 + 2.0, 'D');
    // Alas translúcidas batiendo
    seg(buf, cx, cy - 0.3, cx - dx * 1.8 + 2.4, cy - 2.6 + flap, 'W', 1);
    seg(buf, cx - 0.4, cy - 0.1, cx - dx * 2.2 - 2.0, cy - 2.2 - flap * 0.8, 'W', 1);
    buf.set(cx - dx * 1.8 + 2.4, cy - 2.6 + flap, 'A');
    buf.set(cx - dx * 2.2 - 2.0, cy - 2.2 - flap * 0.8, 'A');
    outline(buf, 'O');
  } else {
    // dragonfly: cuerpo fino turquesa + 4 alas batiendo rápido
    const flap = Math.sin(ph * 2) * 1.6;
    const tx = base === 's' ? 0 : (base === 'n' ? 0 : -1);
    const ty = base === 's' ? -1 : (base === 'n' ? 1 : (base === 'se' ? -0.7 : (base === 'ne' ? 0.7 : 0)));
    // Cola/abdomen
    seg(buf, cx, cy, cx + tx * 4.2, cy + ty * 3.8, 'T', 1);
    buf.set(cx + tx * 2.0, cy + ty * 1.8, 'B');
    buf.set(cx + tx * 4.0, cy + ty * 3.5, 'G');
    // Cabeza + tórax
    buf.set(cx - tx * 1.2, cy - ty * 1.0, 'T');
    buf.set(cx - tx * 1.9, cy - ty * 1.5, 'O');
    // 4 alas translúcidas
    seg(buf, cx, cy, cx + 2.8, cy - 2.6 + flap, 'W', 1);
    seg(buf, cx, cy, cx - 2.6, cy - 2.2 - flap, 'W', 1);
    seg(buf, cx, cy, cx + 2.2, cy + 2.0 - flap * 0.7, 'W', 1);
    seg(buf, cx, cy, cx - 2.0, cy + 1.8 + flap * 0.7, 'W', 1);
  }

  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = buf.grid[y][x];
      if (!ch || !pal[ch]) continue;
      const dx = flip ? (w - 1 - x) : x;
      ctx.fillStyle = pal[ch];
      ctx.fillRect(dx, y, 1, 1);
    }
  }
  const bmp = { canvas: cv, w, h };
  if (CACHE.size >= MAX_CACHE) {
    const first = CACHE.keys().next();
    if (!first.done) CACHE.delete(first.value);
  }
  CACHE.set(key, bmp);
  return bmp;
}

export function drawWildlife(ctx, species, x, yBase, width, opts = {}) {
  const sp = CFG[species] ? species : 'gazelle';
  const dir8 = (opts.dir8 && WILDLIFE_DIR8_LIST.includes(opts.dir8)) ? opts.dir8 : 'e';
  const state = opts.state || 'idle';
  const now = opts.now || Date.now();
  const spd = (sp === 'dragonfly' || sp === 'locust') ? 0.018 : (state === 'run' || state === 'swim' ? 0.009 : 0.0022);
  const ph01 = (typeof opts.phase01 === 'number') ? (((opts.phase01 % 1) + 1) % 1) : ((now * spd) % 1);
  const f = Math.floor(ph01 * 6) % 6;
  const bmp = buildFrame(sp, dir8, state, f);
  const w = Math.max(8, Math.round(width));
  const h = Math.max(8, Math.round(w * (bmp.h / bmp.w)));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bmp.canvas, Math.round(x - w / 2), Math.round(yBase - ((sp === 'dragonfly' || sp === 'locust') ? h / 2 : h)), w, h);
  ctx.restore();
  return { w, h };
}
