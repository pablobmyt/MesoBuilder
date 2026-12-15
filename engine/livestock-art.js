// ── Ganado mesopotámico en 8 direcciones (lienzo uniforme por especie) ──────
// Especies: cow (vaca), pig (cerdo), sheep (oveja) y goat (cabra).
// Estilo unificado con Kidu, caballo, aves y fauna: contorno marrón oscuro
// (#24160E), sombreado cálido en 3 tonos y 6 fases fluidas en las 8 direcciones.

export const LIVESTOCK_DIR8_LIST = ['e', 'ne', 'n', 'nw', 'w', 'sw', 's', 'se'];
export const LIVESTOCK_SPECIES = ['cow', 'pig', 'sheep', 'goat'];

const CFG = {
  cow: {
    w: 28, h: 22,
    pal: {
      O: '#24160E', W: '#F2EBE0', L: '#DFD5C5', S: '#6E4226', D: '#4B2B17',
      P: '#E5A7A2', K: '#33251D', E: '#150F0B', H: '#D8C8A6',
    },
  },
  pig: {
    w: 20, h: 16,
    pal: {
      O: '#24160E', L: '#F2B8B0', M: '#DE968E', D: '#B67068',
      N: '#E88C88', K: '#5E3834', E: '#160F0D',
    },
  },
  sheep: {
    w: 22, h: 18,
    pal: {
      O: '#24160E', W: '#F4EFE4', L: '#DFD8C8', D: '#B8AF9E',
      F: '#4E3F35', K: '#30261F', E: '#140F0C',
    },
  },
  goat: {
    w: 22, h: 18,
    pal: {
      O: '#24160E', L: '#E6D6BE', M: '#BFA784', D: '#8C7454',
      W: '#F4EFE4', H: '#5E4B38', K: '#33261C', E: '#15100C',
    },
  },
};

const CACHE = new Map();
const MAX_CACHE = 512;

export function vectorToLivestockDir8(dx, dy) {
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
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.8));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    buf.set(x, y, ch);
    if (thick >= 2) { buf.set(x, y + 0.85, ch); buf.set(x + 0.5, y + 0.35, ch); }
  }
}

function ellipse(buf, cx, cy, rx, ry, fn) {
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry;
      if (nx * nx + ny * ny <= 1) buf.set(x, y, fn(nx, ny, x, y));
    }
  }
}

function outline(buf, ch) {
  const { w, h, grid } = buf;
  const pts = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x]) continue;
      if ((x > 0 && grid[y][x - 1]) || (x < w - 1 && grid[y][x + 1]) || (y > 0 && grid[y - 1][x]) || (y < h - 1 && grid[y + 1][x])) pts.push([x, y]);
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
  const cfg = CFG[species] || CFG.cow;
  const { w, h, pal } = cfg;
  const key = `${species}|${dir8}|${state}|${f}`;
  const hit = CACHE.get(key);
  if (hit) return hit;

  const { base, flip } = dirMeta(dir8);
  const buf = makeBuf(w, h);
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  const ph = (f / 6) * Math.PI * 2;
  const moving = state === 'walk' || state === 'run' || state === 'trot';
  const graze = state === 'graze' || state === 'eat';
  const bob = moving ? -Math.abs(Math.sin(ph)) * 0.9 : (Math.sin(ph) > 0.5 ? 0.3 : 0);
  const isFront = base === 's';
  const isBack = base === 'n';
  const isFB = isFront || isBack;
  const isNE = base === 'ne';

  if (species === 'cow') {
    const by = cy + 0.5 + bob;
    const rx = isFB ? 4.8 : 6.4;
    const ry = isFB ? 3.8 : 3.4;
    // Patas firmes
    const l1 = moving ? Math.sin(ph) * 1.4 : 0;
    const l2 = moving ? Math.sin(ph + Math.PI) * 1.4 : 0;
    if (isFB) {
      for (const [lx, lw, c] of [[-2.8, l1, 'L'], [2.8, l2, 'L'], [-1.8, l2, 'W'], [1.8, l1, 'W']]) {
        const fy = by + 6.2 - Math.max(0, lw);
        seg(buf, cx + lx, by + 2.0, cx + lx, fy, c, 2);
        buf.set(cx + lx, fy + 0.6, 'K');
      }
    } else {
      for (const [ox, sw, c] of [[-4.8, l2, 'D'], [4.2, l2, 'D'], [-3.4, l1, 'W'], [5.0, l1, 'W']]) {
        const fy = by + 6.2 - Math.max(0, Math.abs(sw) * 0.6);
        seg(buf, cx + ox, by + 2.0, cx + ox + sw, fy, c, 2);
        buf.set(cx + ox + sw, fy + 0.6, 'K');
      }
      // Ubre rosa suave
      buf.set(cx - 1.8, by + 3.4, 'P');
      buf.set(cx - 1.0, by + 3.4, 'P');
      // Cola
      const tw = Math.sin(ph) * 0.9;
      seg(buf, cx - rx + 0.3, by - 0.5, cx - rx - 1.8, by + 3.6 + tw, 'D', 1);
      buf.set(cx - rx - 1.9, by + 4.0 + tw, 'D');
    }
    // Torso con manchas cálidas de vaca mesopotámica
    ellipse(buf, cx, by, rx, ry, (nx, ny, x, y) => {
      const spot = ((Math.floor(x / 3) + Math.floor(y / 2)) % 3 === 0) && ny < 0.35;
      if (spot) return ny < -0.3 ? 'S' : 'D';
      return ny < -0.45 ? 'W' : (ny > 0.55 ? 'L' : 'W');
    });
    // Cabeza + morro rosa + cuernos cortos
    const hy = by - (isFB ? 1.2 : 1.8) + (graze ? 3.2 : 0);
    if (isFront) {
      ellipse(buf, cx, hy, 2.8, 2.5, (nx, ny) => (ny > 0.35 ? 'P' : (Math.abs(nx) > 0.55 ? 'S' : 'W')));
      buf.set(cx - 1.4, hy - 0.2, 'E'); buf.set(cx + 1.4, hy - 0.2, 'E');
      seg(buf, cx - 2.2, hy - 2.0, cx - 3.6, hy - 3.4, 'H', 1);
      seg(buf, cx + 2.2, hy - 2.0, cx + 3.6, hy - 3.4, 'H', 1);
    } else if (isBack) {
      seg(buf, cx, by - 1.2, cx + Math.sin(ph) * 1.1, by + 4.5, 'D', 1);
    } else {
      const hx = cx + rx * 0.85 + 1.4;
      ellipse(buf, hx, hy, 2.7, 2.2, (nx, ny) => (nx > 0.45 ? 'P' : (ny < -0.2 ? 'S' : 'W')));
      if (!isNE) buf.set(hx + 0.4, hy - 0.4, 'E');
      seg(buf, hx - 1.2, hy - 1.8, hx - 2.4, hy - 3.4, 'H', 1);
      buf.set(hx - 2.0, hy - 0.8, 'S');
    }
  } else if (species === 'pig') {
    const by = cy + 1.0 + bob;
    const rx = isFB ? 4.0 : 5.0;
    const ry = isFB ? 3.0 : 2.8;
    const l1 = moving ? Math.sin(ph) * 1.0 : 0;
    const l2 = moving ? Math.sin(ph + Math.PI) * 1.0 : 0;
    if (isFB) {
      for (const [lx, lw] of [[-2.0, l1], [2.0, l2]]) {
        const fy = by + 3.8 - Math.max(0, lw);
        seg(buf, cx + lx, by + 1.6, cx + lx, fy, 'M', 2);
        buf.set(cx + lx, fy + 0.5, 'K');
      }
    } else {
      for (const [ox, sw, c] of [[-3.2, l2, 'D'], [2.8, l2, 'D'], [-2.0, l1, 'M'], [3.6, l1, 'M']]) {
        const fy = by + 3.9 - Math.max(0, Math.abs(sw) * 0.5);
        seg(buf, cx + ox, by + 1.6, cx + ox + sw, fy, c, 2);
        buf.set(cx + ox + sw, fy + 0.5, 'K');
      }
      // Colita rizada
      buf.set(cx - rx - 0.6, by - 0.4, 'D');
      buf.set(cx - rx - 1.1, by - 1.1, 'M');
    }
    ellipse(buf, cx, by, rx, ry, (nx, ny) => (ny < -0.45 ? 'L' : (ny > 0.55 ? 'D' : 'M')));
    const hy = by - 0.5 + (graze ? 1.8 : 0);
    if (isFront) {
      ellipse(buf, cx, hy, 2.2, 1.9, (nx, ny) => (ny > 0.2 ? 'N' : 'L'));
      buf.set(cx - 1.1, hy - 0.5, 'E'); buf.set(cx + 1.1, hy - 0.5, 'E');
      buf.set(cx - 0.5, hy + 0.5, 'K'); buf.set(cx + 0.5, hy + 0.5, 'K');
      buf.set(cx - 2.0, hy - 1.6, 'D'); buf.set(cx + 2.0, hy - 1.6, 'D');
    } else if (!isBack) {
      const hx = cx + rx * 0.8 + 0.8;
      ellipse(buf, hx, hy, 2.0, 1.8, (nx) => (nx > 0.55 ? 'N' : 'L'));
      if (!isNE) buf.set(hx + 0.5, hy - 0.5, 'E');
      buf.set(hx - 1.0, hy - 1.6, 'D');
      buf.set(hx + 2.1, hy + 0.3, 'N');
    }
  } else if (species === 'sheep') {
    const by = cy + 0.8 + bob;
    const rx = isFB ? 4.2 : 5.0;
    const ry = 3.2;
    const l1 = moving ? Math.sin(ph) * 1.1 : 0;
    const l2 = moving ? Math.sin(ph + Math.PI) * 1.1 : 0;
    if (isFB) {
      for (const [lx, lw] of [[-2.0, l1], [2.0, l2]]) {
        seg(buf, cx + lx, by + 2.0, cx + lx, by + 4.8 - Math.max(0, lw), 'F', 2);
        buf.set(cx + lx, by + 5.0 - Math.max(0, lw), 'K');
      }
    } else {
      for (const [ox, sw] of [[-3.2, l2], [2.8, l2], [-2.0, l1], [3.6, l1]]) {
        seg(buf, cx + ox, by + 2.0, cx + ox + sw, by + 4.9 - Math.max(0, Math.abs(sw) * 0.5), 'F', 2);
      }
    }
    // Vellón esponjoso crema
    ellipse(buf, cx, by, rx, ry, (nx, ny, x, y) => {
      if (ny > 0.5) return 'D';
      return ((x + y) % 3 === 0) ? 'L' : 'W';
    });
    const hy = by - 0.8 + (graze ? 2.2 : 0);
    if (isFront) {
      ellipse(buf, cx, hy, 2.0, 2.0, () => 'F');
      buf.set(cx - 0.9, hy - 0.3, 'E'); buf.set(cx + 0.9, hy - 0.3, 'E');
      buf.set(cx, hy - 1.8, 'W');
    } else if (!isBack) {
      const hx = cx + rx * 0.8 + 0.8;
      ellipse(buf, hx, hy, 1.9, 1.6, () => 'F');
      if (!isNE) buf.set(hx + 0.6, hy - 0.3, 'E');
      buf.set(hx - 1.0, hy - 0.8, 'W');
    }
  } else {
    // goat (cabra mesopotámica con cuernos curvados y barbita)
    const by = cy + 0.8 + bob;
    const rx = isFB ? 3.8 : 4.6;
    const ry = 2.6;
    const l1 = moving ? Math.sin(ph) * 1.2 : 0;
    const l2 = moving ? Math.sin(ph + Math.PI) * 1.2 : 0;
    if (isFB) {
      for (const [lx, lw] of [[-1.8, l1], [1.8, l2]]) {
        seg(buf, cx + lx, by + 1.8, cx + lx, by + 5.0 - Math.max(0, lw), 'M', 1);
        buf.set(cx + lx, by + 5.2 - Math.max(0, lw), 'K');
      }
    } else {
      for (const [ox, sw, c] of [[-3.0, l2, 'D'], [2.6, l2, 'D'], [-2.0, l1, 'M'], [3.4, l1, 'M']]) {
        seg(buf, cx + ox, by + 1.8, cx + ox + sw, by + 5.0 - Math.max(0, Math.abs(sw) * 0.5), c, 1);
        buf.set(cx + ox + sw, by + 5.2 - Math.max(0, Math.abs(sw) * 0.5), 'K');
      }
      buf.set(cx - rx - 0.4, by - 1.2, 'W');
    }
    ellipse(buf, cx, by, rx, ry, (nx, ny) => (ny < -0.4 ? 'L' : (ny > 0.5 ? 'D' : 'M')));
    const hy = by - 2.0 + (graze ? 2.8 : 0);
    if (isFront) {
      ellipse(buf, cx, hy, 1.8, 1.8, () => 'L');
      buf.set(cx - 0.8, hy - 0.2, 'E'); buf.set(cx + 0.8, hy - 0.2, 'E');
      buf.set(cx, hy + 2.0, 'W');
      seg(buf, cx - 1.0, hy - 1.4, cx - 2.0, hy - 3.6, 'H', 1);
      seg(buf, cx + 1.0, hy - 1.4, cx + 2.0, hy - 3.6, 'H', 1);
    } else if (!isBack) {
      const hx = cx + rx * 0.78 + 1.2;
      seg(buf, cx + rx * 0.55, by - 0.8, hx, hy + 0.6, 'L', 2);
      ellipse(buf, hx, hy, 1.9, 1.5, () => 'L');
      if (!isNE) buf.set(hx + 0.6, hy - 0.2, 'E');
      buf.set(hx + 0.8, hy + 1.6, 'W'); // barbita
      seg(buf, hx - 0.6, hy - 1.2, hx - 2.4, hy - 3.2, 'H', 1);
    }
  }

  outline(buf, 'O');

  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = buf.grid[y][x];
      if (!ch || !pal[ch]) continue;
      ctx.fillStyle = pal[ch];
      ctx.fillRect(flip ? (w - 1 - x) : x, y, 1, 1);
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

export function drawLivestock(ctx, species, x, yBase, width, opts = {}) {
  const sp = CFG[species] ? species : 'cow';
  const dir8 = (opts.dir8 && LIVESTOCK_DIR8_LIST.includes(opts.dir8)) ? opts.dir8 : 'e';
  const state = opts.state || 'idle';
  const now = opts.now || Date.now();
  const spd = state === 'walk' || state === 'trot' ? 0.005 : 0.0014;
  const ph01 = (typeof opts.phase01 === 'number') ? (((opts.phase01 % 1) + 1) % 1) : ((now * spd) % 1);
  const f = Math.floor(ph01 * 6) % 6;
  const bmp = buildFrame(sp, dir8, state, f);
  const w = Math.max(8, Math.round(width));
  const h = Math.max(8, Math.round(w * (bmp.h / bmp.w)));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bmp.canvas, Math.round(x - w / 2), Math.round(yBase - h), w, h);
  ctx.restore();
  return { w, h };
}
