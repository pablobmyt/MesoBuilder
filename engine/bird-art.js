// ── Arte pixel-art de aves mesopotámicas en 8 direcciones ───────────────────
// Tres especies pensadas para el mundo del Éufrates:
//   · dove   — Paloma / tórtola (bandadas compactas y ágiles)
//   · heron  — Garza del Éufrates (formaciones en V lentas junto al río)
//   · falcon — Halcón del desierto (vuelo solitario planeando en círculos)
//
// Cada especie usa un LIENZO UNIFORME en las 8 direcciones y todos los estados
// (fly, glide, perched) para que el tamaño del píxel jamás cambie al girar.

export const BIRD_DIR8_LIST = ['e', 'ne', 'n', 'nw', 'w', 'sw', 's', 'se'];
export const BIRD_SPECIES = ['dove', 'heron', 'falcon'];

const SPECIES_CFG = {
  dove: {
    w: 16,
    h: 14,
    pal: {
      O: '#2A2018', // contorno oscuro cálido
      W: '#F2EADE', // plumaje marfil / pecho
      L: '#D9CBB8', // gris-arena claro
      M: '#B8A896', // taupe medio
      D: '#7D7165', // puntas de ala pizarra
      B: '#D4826A', // pico / patas coral suave
      E: '#1A130D', // ojo oscuro
      G: '#FFF8EC', // brillo del ojo
    },
    wingSpan: 5,
    bodyLen: 7,
    tailLen: 3,
  },
  heron: {
    w: 22,
    h: 18,
    pal: {
      O: '#212830', // contorno azul-pizarra oscuro
      W: '#F4F1E8', // cuello y pecho crema-blanco
      L: '#CAD4DC', // azul-gris pálido
      M: '#9AA8B5', // gris río
      D: '#5E6E7D', // rémiges oscuras
      B: '#D9A13B', // pico largo ocre-dorado
      F: '#B88438', // patas largas ámbar
      K: '#303A44', // cresta oscura
      E: '#17130E',
      G: '#FFF9E8',
    },
    wingSpan: 7,
    bodyLen: 9,
    tailLen: 4,
  },
  falcon: {
    w: 18,
    h: 16,
    pal: {
      O: '#241810', // contorno marrón muy oscuro
      W: '#EFE1C6', // pecho crema moteado
      L: '#CC9354', // dorso ocre-canela
      M: '#9C6232', // ala rojiza-bronce
      D: '#5D361A', // puntas de ala y banda de cola
      B: '#E2A83B', // pico ganchudo y cera dorada
      E: '#16100A',
      G: '#FFF2C8',
    },
    wingSpan: 6,
    bodyLen: 8,
    tailLen: 4,
  },
};

export function vectorToBirdDir8(dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax < 0.0001 && ay < 0.0001) return 'e';
  const ang = Math.atan2(dy, dx); // rad, 0 = E, +pi/2 = S
  const oct = Math.round(ang / (Math.PI / 4));
  const map = {
    '0': 'e',
    '1': 'se',
    '2': 's',
    '3': 'sw',
    '4': 'w',
    '-4': 'w',
    '-3': 'nw',
    '-2': 'n',
    '-1': 'ne',
  };
  return map[String(oct)] || 'e';
}

const BIRD_CACHE = new Map();
const MAX_CACHE = 512;

function makeBuffer(w, h) {
  const grid = Array.from({ length: h }, () => new Array(w).fill(null));
  const set = (x, y, ch) => {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix >= 0 && ix < w && iy >= 0 && iy < h && ch) grid[iy][ix] = ch;
  };
  const get = (x, y) => {
    const ix = Math.round(x), iy = Math.round(y);
    return (ix >= 0 && ix < w && iy >= 0 && iy < h) ? grid[iy][ix] : null;
  };
  return { w, h, grid, set, get };
}

function addOutline(buf, outlineCh) {
  const { w, h, grid } = buf;
  const toAdd = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x]) continue;
      if (
        (x > 0 && grid[y][x - 1]) ||
        (x < w - 1 && grid[y][x + 1]) ||
        (y > 0 && grid[y - 1][x]) ||
        (y < h - 1 && grid[y + 1][x])
      ) {
        toAdd.push([x, y]);
      }
    }
  }
  for (const [x, y] of toAdd) grid[y][x] = outlineCh;
}

function drawSeg(buf, x0, y0, x1, y1, ch, thick = 1) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    buf.set(px, py, ch);
    if (thick > 1) {
      buf.set(px, py + 0.85, ch);
    }
  }
}

// Ángulo canónico para dibujar 5 direcciones base (e, se, s, ne, n) y voltear w/sw/nw
function baseDirMeta(dir8) {
  switch (dir8) {
    case 'w':  return { base: 'e',  flip: true };
    case 'sw': return { base: 'se', flip: true };
    case 'nw': return { base: 'ne', flip: true };
    default:   return { base: dir8, flip: false };
  }
}

// Construye un fotograma del ave centrada en su lienzo uniforme
function buildBirdBitmap(species, dir8, state, frameIdx) {
  const cfg = SPECIES_CFG[species] || SPECIES_CFG.dove;
  const { w, h, pal } = cfg;
  const { base, flip } = baseDirMeta(dir8);
  const key = `${species}|${dir8}|${state}|${frameIdx}`;
  const cached = BIRD_CACHE.get(key);
  if (cached) return cached;

  const buf = makeBuffer(w, h);
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;

  const isFly = state === 'fly';
  const isGlide = state === 'glide';
  const ph = (frameIdx / 6) * Math.PI * 2;
  const flap = isFly ? Math.sin(ph) : (isGlide ? 0.28 + Math.sin(ph) * 0.08 : 0);
  const bodyBob = isFly ? -Math.sin(ph) * 0.75 : (isGlide ? Math.sin(ph) * 0.35 : (Math.sin(ph) > 0.5 ? 0.45 : 0));

  if (state === 'perched') {
    // Pose posada (perfil, diagonal o frente/espalda)
    const dirVec = base === 'n' ? -1 : 1;
    const isFront = base === 's';
    const isBack = base === 'n';
    const by = cy + 1.2 + bodyBob * 0.4;

    if (isFront || isBack) {
      // Cuerpo redondeado
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx * dx * 0.9 + dy * dy <= 5.2) {
            const ch = dy >= 1 ? (isFront ? 'W' : 'M') : (Math.abs(dx) >= 2 ? 'D' : (isBack ? 'M' : 'L'));
            buf.set(cx + dx, by + dy, ch);
          }
        }
      }
      // Cabeza
      const hy = by - 2.6 + (frameIdx % 4 === 2 ? 0.5 : 0);
      buf.set(cx - 1, hy, isBack ? 'M' : 'L');
      buf.set(cx, hy, isBack ? 'M' : 'W');
      buf.set(cx + 1, hy, isBack ? 'M' : 'L');
      buf.set(cx, hy - 1, species === 'heron' ? 'K' : 'L');
      if (isFront) {
        buf.set(cx - 1, hy, 'E');
        buf.set(cx + 1, hy, 'E');
        buf.set(cx, hy + 0.8, 'B');
      } else {
        buf.set(cx, by + 2.6, 'D');
        buf.set(cx - 0.8, by + 2.8, 'D');
        buf.set(cx + 0.8, by + 2.8, 'D');
      }
      // Patas
      const fy = by + 3;
      const legCh = species === 'heron' ? 'F' : 'B';
      buf.set(cx - 1, fy, legCh);
      buf.set(cx + 1, fy, legCh);
      if (species === 'heron') {
        buf.set(cx - 1, fy + 1, legCh);
        buf.set(cx + 1, fy + 1, legCh);
      }
    } else {
      // Perfil / 3/4 mirando a la derecha
      const leanX = base === 'se' ? 0.8 : (base === 'ne' ? 0.5 : 1);
      // Cola
      drawSeg(buf, cx - 2, by + 0.5, cx - 4.5, by + 1.8, 'D', 1);
      // Cuerpo
      for (let dy = -1.5; dy <= 2; dy++) {
        for (let dx = -2.2; dx <= 2.2; dx++) {
          if ((dx * dx) / 5.4 + (dy * dy) / 3.8 <= 1) {
            const ch = dy >= 0.8 ? 'W' : (dx < -0.5 ? 'D' : (dy < -0.4 ? 'L' : 'M'));
            buf.set(cx + dx, by + dy, ch);
          }
        }
      }
      // Ala plegada
      drawSeg(buf, cx - 1, by - 0.2, cx + 1.3, by + 0.5, 'D', 1);
      // Cuello + cabeza
      const peck = (frameIdx === 3) ? 1.1 : 0;
      const hx = cx + 2.0 + peck * 0.4;
      const hy = by - (species === 'heron' ? 3.8 : 2.3) + peck;
      if (species === 'heron') {
        drawSeg(buf, cx + 1.2, by - 1, hx, hy + 0.5, 'W', 1);
        buf.set(hx - 1, hy - 0.8, 'K');
      }
      buf.set(hx, hy, 'L');
      buf.set(hx + 0.8, hy, 'W');
      buf.set(hx, hy - 0.8, 'L');
      buf.set(hx + 0.8, hy + 0.1, 'E');
      buf.set(hx + 1.8 * leanX, hy + 0.2, 'B');
      if (species === 'heron') buf.set(hx + 2.8, hy + 0.4, 'B');
      // Patas
      const legCh = species === 'heron' ? 'F' : 'B';
      buf.set(cx - 0.6, by + 2.4, legCh);
      buf.set(cx + 0.8, by + 2.4, legCh);
      if (species === 'heron') {
        buf.set(cx - 0.6, by + 3.4, legCh);
        buf.set(cx + 0.8, by + 3.4, legCh);
      }
    }
  } else {
    // ── VUELO / PLANEO en 5 direcciones base (e, se, s, ne, n) ───────────────
    const span = cfg.wingSpan;
    const bodyL = cfg.bodyLen;
    const tailL = cfg.tailLen;
    const by = cy + bodyBob;

    if (base === 'e') {
      // Perfil lateral limpio mirando a la derecha
      // Patas de garza trailing
      if (species === 'heron') {
        drawSeg(buf, cx - bodyL * 0.4, by + 0.8, cx - bodyL * 0.78, by + 1.6, 'F', 1);
      }
      // Cola
      drawSeg(buf, cx - 2.2, by + 0.2, cx - 2.2 - tailL, by + 0.5 - flap * 0.4, 'D', 1);
      drawSeg(buf, cx - 2.0, by - 0.2, cx - 1.8 - tailL * 0.85, by - 0.2, 'M', 1);
      // Ala trasera (sombra)
      const tipYBack = by - flap * (span * 0.95) - 1.0;
      const tipXBack = cx - 0.8 - Math.abs(flap) * 0.8;
      drawSeg(buf, cx + 0.2, by - 0.4, tipXBack, tipYBack, 'D', 1);
      drawSeg(buf, cx - 0.6, by - 0.2, tipXBack - 1.0, tipYBack + 0.8, 'M', 1);
      // Cuerpo aerodinámico
      for (let dx = -bodyL * 0.42; dx <= bodyL * 0.42; dx += 0.75) {
        const halfH = Math.max(0.5, 1.45 - Math.abs(dx) * 0.22);
        for (let dy = -halfH; dy <= halfH; dy += 0.8) {
          const ch = dy > 0.35 ? 'W' : (dx < -1.0 ? 'M' : 'L');
          buf.set(cx + dx, by + dy, ch);
        }
      }
      // Cabeza + pico
      const hx = cx + bodyL * 0.42;
      const hy = by - 0.6;
      if (species === 'heron') {
        drawSeg(buf, cx + 1.8, by - 0.5, hx + 0.5, hy - 0.2, 'W', 1);
        buf.set(hx - 0.2, hy - 1.1, 'K');
        buf.set(hx + 2.4, hy + 0.1, 'B');
      }
      buf.set(hx, hy, 'W');
      buf.set(hx + 0.6, hy - 0.5, 'L');
      buf.set(hx + 0.7, hy, 'E');
      buf.set(hx + 1.6, hy + 0.1, 'B');
      // Ala delantera (iluminada y más grande)
      const tipYFront = by - flap * (span * 1.12);
      const tipXFront = cx - 0.4 - flap * 0.6;
      drawSeg(buf, cx + 0.5, by, tipXFront, tipYFront, 'L', 1);
      drawSeg(buf, cx - 0.8, by, tipXFront - 1.4, tipYFront + 0.7, 'M', 1);
      buf.set(tipXFront, tipYFront, 'D');
      buf.set(tipXFront - 0.8, tipYFront + 0.4, 'D');
    } else if (base === 's' || base === 'n') {
      // Vista frontal (S) o trasera (N) con alas extendidas en V/arco
      const isSouth = base === 's';
      const wLift = -flap * (span * 0.58);
      const wTipX = span * (1.0 - Math.abs(flap) * 0.22);
      // Alas simétricas izquierda y derecha
      for (const s of [-1, 1]) {
        const elbowX = cx + s * (wTipX * 0.52);
        const elbowY = by + wLift * 0.65 - 0.4;
        const tipX = cx + s * wTipX;
        const tipY = by + wLift + (isSouth ? 0.5 : -0.3);
        drawSeg(buf, cx + s * 0.8, by, elbowX, elbowY, isSouth ? 'L' : 'M', 2);
        drawSeg(buf, elbowX, elbowY, tipX, tipY, 'M', 1);
        buf.set(tipX, tipY, 'D');
        buf.set(tipX - s * 0.8, tipY + 0.5, 'D');
        if (species === 'falcon') {
          drawSeg(buf, elbowX, elbowY + 0.8, tipX - s * 1.2, tipY + 0.8, 'D', 1);
        }
      }
      // Cuerpo central
      for (let dy = -1.6; dy <= 1.8; dy += 0.8) {
        for (let dx = -1.2; dx <= 1.2; dx += 0.8) {
          if (dx * dx + dy * dy * 0.7 <= 2.3) {
            buf.set(cx + dx, by + dy, isSouth ? (dy > 0 ? 'W' : 'L') : 'M');
          }
        }
      }
      if (isSouth) {
        // Cabeza de frente + pico
        buf.set(cx, by - 1.2, 'W');
        buf.set(cx - 0.7, by - 1.0, 'E');
        buf.set(cx + 0.7, by - 1.0, 'E');
        buf.set(cx, by - 0.2, 'B');
        if (species === 'heron') buf.set(cx, by + 0.6, 'B');
        // Cola asomando abajo
        buf.set(cx - 0.7, by + 2.2, 'D');
        buf.set(cx + 0.7, by + 2.2, 'D');
      } else {
        // Cola en abanico hacia abajo + cabeza arriba
        buf.set(cx, by - 1.8, species === 'heron' ? 'K' : 'L');
        drawSeg(buf, cx - 1.0, by + 2.4, cx + 1.0, by + 2.4, 'D', 1);
        buf.set(cx, by + 1.8, 'M');
        if (species === 'heron') {
          buf.set(cx - 0.7, by + 3.4, 'F');
          buf.set(cx + 0.7, by + 3.4, 'F');
        }
      }
    } else {
      // Diagonales: SE (hacia cámara) y NE (alejándose)
      const isSE = base === 'se';
      const dirY = isSE ? 1 : -1;
      const wLift = -flap * (span * 0.72);
      // Cola opuesta a la dirección de vuelo
      drawSeg(buf, cx - 1.4, by - dirY * 1.1, cx - 1.4 - tailL * 0.65, by - dirY * (1.2 + tailL * 0.55), 'D', 1);
      if (species === 'heron') {
        drawSeg(buf, cx - 2.6, by - dirY * 2.1, cx - 4.4, by - dirY * 3.4, 'F', 1);
      }
      // Ala trasera (arriba-izquierda / opuesta)
      const bTipX = cx + (isSE ? 2.4 : -2.2) - flap * 0.5;
      const bTipY = by - (isSE ? 2.6 : 1.4) + wLift * 0.8;
      drawSeg(buf, cx + 0.4, by - 0.4, bTipX, bTipY, 'D', 1);
      drawSeg(buf, cx - 0.4, by, bTipX - 0.8, bTipY + 0.8, 'M', 1);
      // Cuerpo inclinado
      drawSeg(buf, cx - 1.6, by - dirY * 1.0, cx + 1.8, by + dirY * 1.1, isSE ? 'W' : 'M', 2);
      drawSeg(buf, cx - 1.2, by - dirY * 1.4, cx + 1.6, by + dirY * 0.5, 'L', 1);
      // Cabeza + pico en la punta diagonal
      const hx = cx + 2.3;
      const hy = by + dirY * 1.4;
      buf.set(hx, hy, isSE ? 'W' : 'L');
      if (isSE) buf.set(hx + 0.4, hy + 0.3, 'E');
      buf.set(hx + 1.2, hy + dirY * 0.7, 'B');
      if (species === 'heron') buf.set(hx + 2.1, hy + dirY * 1.2, 'B');
      // Ala delantera (grande, extendida)
      const fTipX = cx - 2.8 + (isSE ? -0.6 : 0.4) - flap * 0.4;
      const fTipY = by + (isSE ? 2.1 : 2.8) + wLift * 0.9;
      drawSeg(buf, cx - 0.2, by + 0.2, fTipX, fTipY, 'L', 2);
      drawSeg(buf, cx + 0.2, by + 0.4, fTipX + 0.9, fTipY - 0.5, 'M', 1);
      buf.set(fTipX, fTipY, 'D');
    }
  }

  addOutline(buf, 'O');

  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = buf.grid[y][x];
      if (!ch) continue;
      const col = pal[ch];
      if (!col) continue;
      const dx = flip ? (w - 1 - x) : x;
      ctx.fillStyle = col;
      ctx.fillRect(dx, y, 1, 1);
    }
  }

  const bmp = { canvas: cv, w, h };
  if (BIRD_CACHE.size >= MAX_CACHE) {
    const first = BIRD_CACHE.keys().next();
    if (!first.done) BIRD_CACHE.delete(first.value);
  }
  BIRD_CACHE.set(key, bmp);
  return bmp;
}

/**
 * Dibuja un ave mesopotámica en la posición dada (x, y centro).
 * @param {CanvasRenderingContext2D} ctx
 * @param {'dove'|'heron'|'falcon'} species
 * @param {number} x
 * @param {number} y
 * @param {number} width ancho deseado en px de pantalla (mantiene escala uniforme en 8 direcciones)
 * @param {object} [opts] { dir8, state, phase01, now }
 */
export function drawBird(ctx, species, x, y, width, opts = {}) {
  const sp = SPECIES_CFG[species] ? species : 'dove';
  const dir8 = (opts.dir8 && BIRD_DIR8_LIST.includes(opts.dir8)) ? opts.dir8 : 'e';
  const state = opts.state || 'fly';
  const now = opts.now || Date.now();
  const speed = state === 'fly' ? 0.0085 : (state === 'glide' ? 0.0022 : 0.0012);
  const phase01 = (typeof opts.phase01 === 'number') ? (((opts.phase01 % 1) + 1) % 1) : ((now * speed) % 1);
  const frameIdx = Math.floor(phase01 * 6) % 6;

  const bmp = buildBirdBitmap(sp, dir8, state, frameIdx);
  const w = Math.max(8, Math.round(width));
  const h = Math.max(8, Math.round(w * (bmp.h / bmp.w)));

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bmp.canvas, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  ctx.restore();

  return { w, h, dir8, state, frameIdx };
}
