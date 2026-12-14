// ── Caballo mesopotámico en 8 direcciones (lienzo uniforme 34×28) ───────────
// Diseñado a juego con Kidu, los personajes, el cocodrilo y la fauna silvestre:
// contorno marrón oscuro (#24160E), sombreado cálido en 3 tonos, crin/cola sueltas,
// pelajes configurables (`variant`), silla opcional (`mounted`) y 8 fases fluidas.

export const HORSE_DIR8_LIST = ['e', 'ne', 'n', 'nw', 'w', 'sw', 's', 'se'];

const COAT_PALS = {
  bay:      { L: '#A86B3E', M: '#7E4B28', D: '#543018', H: '#2B1B12', C: '#C79264' },
  brown:    { L: '#9C6238', M: '#734424', D: '#4B2A15', H: '#281810', C: '#BE895D' },
  chestnut: { L: '#C87842', M: '#9E5428', D: '#6E3618', H: '#542B16', C: '#E0A16A' },
  black:    { L: '#4D4744', M: '#332F2D', D: '#1F1C1B', H: '#171413', C: '#68605B' },
  white:    { L: '#F2ECE0', M: '#D8CFC0', D: '#B2A898', H: '#E6DFD2', C: '#FAF6EE' },
  cream:    { L: '#E8D5B5', M: '#C8B08C', D: '#9E8564', H: '#7C6446', C: '#F4E6CE' },
  palomino: { L: '#DFB66C', M: '#BC8E45', D: '#8C652D', H: '#F2E5C4', C: '#F0CE88' },
  grey:     { L: '#B5B0A8', M: '#8C867E', D: '#645F59', H: '#48443F', C: '#CECAC2' },
};

const BASE_PAL = {
  O: '#24160E', // contorno marrón oscuro (a juego con Kidu y personajes)
  K: '#261C16', // cascos
  E: '#150F0B', // ojo
  G: '#F5EFE0', // brillo del ojo
  N: '#34241C', // hocico / ollar
  S: '#8E2E26', // manta / silla mesopotámica carmesí
  Y: '#DAA520', // ribete y hebilla dorada
  B: '#5B351B', // riendas y cuero
};

const HORSE_W = 34;
const HORSE_H = 28;
const CACHE = new Map();
const MAX_CACHE = 512;

export function vectorToHorseDir8(dx, dy) {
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
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    buf.set(x, y, ch);
    if (thick >= 2) {
      buf.set(x, y + 0.85, ch);
      buf.set(x + 0.6, y + 0.35, ch);
    }
    if (thick >= 3) {
      buf.set(x, y - 0.85, ch);
      buf.set(x - 0.6, y - 0.35, ch);
    }
  }
}

function ellipse(buf, cx, cy, rx, ry, colorFn) {
  const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
  const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry;
      if (nx * nx + ny * ny <= 1.0) buf.set(x, y, colorFn(nx, ny, x, y));
    }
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

function resolveDir8(opts) {
  if (opts && opts.dir8 && HORSE_DIR8_LIST.includes(opts.dir8)) return opts.dir8;
  const d = opts && opts.dir;
  if (d === 'up') return 'n';
  if (d === 'down') return 's';
  if (d === 'left') return 'w';
  if (d === 'right') return 'e';
  if (opts && opts.back) return 'n';
  if (opts && opts.flip) return 'w';
  return 'e';
}

function dirMeta(dir8) {
  if (dir8 === 'w') return { base: 'e', flip: true };
  if (dir8 === 'sw') return { base: 'se', flip: true };
  if (dir8 === 'nw') return { base: 'ne', flip: true };
  return { base: dir8, flip: false };
}

function buildHorseFrame(dir8, state, coatKey, mounted, f) {
  const ck = COAT_PALS[coatKey] ? coatKey : 'bay';
  const key = `${dir8}|${state}|${ck}|${mounted ? 1 : 0}|${f}`;
  const hit = CACHE.get(key);
  if (hit) return hit;

  const { base, flip } = dirMeta(dir8);
  const pal = Object.assign({}, BASE_PAL, COAT_PALS[ck]);
  const buf = makeBuf(HORSE_W, HORSE_H);
  const ph = (f / 8) * Math.PI * 2;

  const isGallop = state === 'gallop';
  const isTrot = state === 'trot';
  const isWalk = state === 'walk';
  const isMoving = isGallop || isTrot || isWalk;
  const isGraze = state === 'graze' || state === 'drink';
  const isRear = state === 'rear';
  const isNeigh = state === 'neigh';
  const isLie = state === 'lie';
  const isJump = state === 'jump';

  const cx = 16;
  const amp = isGallop ? 1.5 : (isTrot ? 1.0 : (isWalk ? 0.65 : 0));
  const bob = isJump ? -2.2 : (isMoving ? -Math.abs(Math.sin(ph)) * amp : (Math.sin(ph) > 0.4 ? 0.35 : 0));
  const by = (isLie ? 19.5 : 14.2) + bob;

  if (base === 's' || base === 'n') {
    const isFront = base === 's';
    const hipY = by + 2.5;
    const legH = isLie ? 2.5 : 7.8;

    // 4 patas (2 delanteras, 2 traseras) con zancada alternada
    const pL = isMoving ? Math.sin(ph) : 0;
    const pR = isMoving ? Math.sin(ph + Math.PI) : 0;
    if (!isLie) {
      for (const [lx, pw, tone] of [[-2.6, pL, 'D'], [2.6, pR, 'D'], [-1.8, pR, 'M'], [1.8, pL, 'M']]) {
        const lift = isMoving ? Math.max(0, pw) * (isGallop ? 2.8 : 1.7) : 0;
        const footY = Math.min(HORSE_H - 2, hipY + legH - lift);
        seg(buf, cx + lx, hipY, cx + lx, footY, tone, 2);
        buf.set(cx + lx, footY + 0.5, 'K');
        buf.set(cx + lx + 0.5, footY + 0.5, 'K');
      }
    }

    // Cola (vista trasera)
    if (!isFront) {
      const sway = Math.sin(ph + 0.6) * (isMoving ? 1.8 : 0.9);
      seg(buf, cx, by - 0.5, cx + sway, by + 6.5, 'H', 2);
    }

    // Cuerpo ancho y musculoso
    ellipse(buf, cx, by + 0.5, 4.9, 4.1, (nx, ny) => {
      if (ny < -0.45) return 'L';
      if (ny > 0.55) return 'D';
      return Math.abs(nx) > 0.72 ? 'D' : 'M';
    });

    // Silla / manta mesopotámica
    if (mounted) {
      ellipse(buf, cx, by - 1.8, 3.6, 1.8, (nx, ny) => (ny > 0.45 ? 'Y' : 'S'));
    }

    if (isFront) {
      // Pecho marcado
      ellipse(buf, cx, by + 1.0, 3.6, 2.2, (nx, ny) => (ny < 0 ? 'C' : 'M'));
      // Cuello + cabeza
      const hLift = isRear ? -3.0 : (isNeigh ? -1.4 : (isGraze ? 4.2 : 0));
      const hy = by - 5.2 + hLift;
      seg(buf, cx, by - 1.5, cx, hy + 1.5, 'M', 3);
      // Crin
      seg(buf, cx - 1.5, hy - 1.0, cx - 1.8, by - 1.2, 'H', 1);
      // Cabeza frontal
      ellipse(buf, cx, hy, 2.6, 3.1, (nx, ny) => (ny < -0.3 ? 'L' : (ny > 0.65 ? 'N' : 'M')));
      // Estrellita / lucero frontal
      buf.set(cx, hy - 0.8, 'C');
      buf.set(cx - 1.5, hy - 0.2, 'E');
      buf.set(cx + 1.5, hy - 0.2, 'E');
      // Orejas
      seg(buf, cx - 1.6, hy - 2.6, cx - 2.2, hy - 4.4, 'M', 1);
      seg(buf, cx + 1.6, hy - 2.6, cx + 2.2, hy - 4.4, 'M', 1);
      // Brida dorada si está montado
      if (mounted) {
        seg(buf, cx - 1.9, hy + 1.2, cx + 1.9, hy + 1.2, 'B', 1);
        buf.set(cx - 2.0, hy + 1.2, 'Y');
        buf.set(cx + 2.0, hy + 1.2, 'Y');
      }
    } else {
      // Grupa + crin/orejas asomando arriba
      const hy = by - 5.2;
      seg(buf, cx, by - 2.0, cx, hy + 1.2, 'M', 3);
      ellipse(buf, cx, hy, 2.2, 2.2, () => 'M');
      seg(buf, cx, hy - 1.5, cx, by - 0.5, 'H', 2);
      seg(buf, cx - 1.4, hy - 1.8, cx - 2.0, hy - 3.6, 'D', 1);
      seg(buf, cx + 1.4, hy - 1.8, cx + 2.0, hy - 3.6, 'D', 1);
    }
  } else {
    // ── Perfil lateral (E) y diagonales (SE, NE) ─────────────────────────────
    const isSE = base === 'se';
    const isNE = base === 'ne';
    const bodyRx = (isSE || isNE) ? 6.4 : 7.4;
    const bodyRy = (isSE || isNE) ? 3.8 : 3.5;
    const rearShift = isRear ? -0.35 : 0;

    // 4 patas articuladas (delanteras vs traseras, lejanas en sombra)
    if (!isLie) {
      const strideAmp = isGallop ? 4.4 : (isTrot ? 3.1 : (isWalk ? 2.1 : 0));
      const liftAmp = isGallop ? 3.0 : (isTrot ? 2.0 : (isWalk ? 1.2 : 0));
      const legDef = [
        // [offsetX, fase, color, esDelantera]
        [-bodyRx * 0.72, ph + Math.PI * 0.85, 'D', false],
        [ bodyRx * 0.58, ph + Math.PI * 0.15, 'D', true],
        [-bodyRx * 0.56, ph,                   'M', false],
        [ bodyRx * 0.70, ph + Math.PI,         'M', true],
      ];
      for (const [ox, lph, tone, isFrontLeg] of legDef) {
        const sw = isMoving ? Math.sin(lph) * strideAmp : 0;
        const lift = isMoving ? Math.max(0, Math.cos(lph)) * liftAmp : 0;
        const hx = cx + ox;
        const hy = by + 1.8;
        const rearUp = (isRear && isFrontLeg) ? 4.5 : 0;
        let kneeX, kneeY, footX, footY;
        if (isJump) {
          if (isFrontLeg) {
            // Patas delanteras recogidas al frente y arriba
            kneeX = hx + 3.4;
            kneeY = hy + 1.2;
            footX = hx + 1.8;
            footY = hy + 4.4;
          } else {
            // Patas traseras impulsándose estiradas hacia atrás
            kneeX = hx - 2.6;
            kneeY = hy + 2.8;
            footX = hx - 5.2;
            footY = hy + 6.4;
          }
        } else {
          kneeX = hx + (isFrontLeg ? sw * 0.55 + (rearUp ? 2.2 : 0) : sw * 0.45 - 0.8);
          kneeY = hy + 3.8 - lift * 0.65 - rearUp;
          footX = hx + sw + (rearUp ? 3.5 : 0);
          footY = Math.min(HORSE_H - 2, hy + 8.6 - lift - rearUp * 1.1);
        }
        seg(buf, hx, hy, kneeX, kneeY, tone, 2);
        seg(buf, kneeX, kneeY, footX, footY, tone, 1);
        buf.set(footX, footY + 0.6, 'K');
        buf.set(footX + 0.8, footY + 0.6, 'K');
      }
    }

    // Cola larga ondeando
    const tailWag = Math.sin(ph * (isGallop ? 1.6 : 1) + 0.4) * (isMoving ? 2.4 : 0.9);
    const tx0 = cx - bodyRx * 0.9;
    const ty0 = by - 0.8 + rearShift * 2;
    seg(buf, tx0, ty0, tx0 - 3.6, ty0 + 3.2 - tailWag * 0.4, 'H', 2);
    seg(buf, tx0 - 3.4, ty0 + 3.0 - tailWag * 0.4, tx0 - 4.8 - (isGallop ? 1.4 : 0), ty0 + 7.2 - tailWag * 0.6, 'H', 2);

    // Torso musculoso (pecho y grupa redondeados, lomo cálido)
    ellipse(buf, cx, by + 0.2, bodyRx, bodyRy, (nx, ny) => {
      if (ny < -0.52) return 'L';
      if (ny > 0.58) return 'D';
      if (nx > 0.55 && ny < 0.2) return 'C';
      return 'M';
    });

    // Silla / manta real mesopotámica cuando está montado
    if (mounted) {
      ellipse(buf, cx - 0.3, by - 1.6, 3.6, 2.0, (nx, ny) => (ny > 0.45 ? 'Y' : 'S'));
      seg(buf, cx - 0.3, by + 0.4, cx - 0.3, by + 2.8, 'B', 1);
    }

    // Cuello arqueado elegante + crin espesa
    const nx0 = cx + bodyRx * 0.62;
    const ny0 = by - 0.6;
    const headLift = isRear ? -3.6 : (isNeigh ? -1.8 : (isGraze ? 5.6 : 0));
    const headFwd = isGraze ? 3.2 : (isRear ? -1.8 : (isSE ? 0.6 : 1.0));
    const hx = nx0 + 3.4 + headFwd;
    const hy = ny0 - 6.8 + headLift;
    seg(buf, nx0, ny0, hx - 0.8, hy + 1.4, 'M', 3);
    seg(buf, nx0 + 0.4, ny0 - 0.6, hx - 1.4, hy + 0.8, 'L', 1);
    // Crin ondeando
    const maneWave = isMoving ? Math.sin(ph * 1.4) * 0.9 : 0;
    seg(buf, hx - 2.0, hy - 0.2, nx0 - 1.8 - maneWave, ny0 - 1.5, 'H', 2);

    // Cabeza equina definida (frente + hocico)
    seg(buf, hx - 0.4, hy + 0.4, hx + 2.8, hy + (isGraze ? 3.2 : 2.1), 'M', 2);
    ellipse(buf, hx + 0.2, hy + 0.2, 2.2, 1.9, (nx, ny) => (ny < -0.25 ? 'L' : 'M'));
    // Hocico oscuro + ollar
    buf.set(hx + 3.0, hy + (isGraze ? 3.5 : 2.3), 'N');
    buf.set(hx + 3.6, hy + (isGraze ? 3.2 : 2.0), 'N');
    // Ojo cálido con brillo (oculto en NE)
    if (!isNE) {
      buf.set(hx + 0.8, hy - 0.1, 'E');
      buf.set(hx + 0.6, hy - 0.4, 'G');
    }
    // Orejas alertas
    seg(buf, hx - 1.0, hy - 1.4, hx - 1.6, hy - 3.6, 'M', 1);
    seg(buf, hx + 0.2, hy - 1.6, hx - 0.2, hy - 3.8, 'L', 1);

    // Brida y riendas si está montado
    if (mounted) {
      seg(buf, hx + 2.0, hy + 1.8, hx - 0.4, hy + 0.4, 'B', 1);
      seg(buf, hx + 1.8, hy + 2.2, cx + 1.8, by - 1.0, 'B', 1);
      buf.set(hx + 2.2, hy + 2.0, 'Y');
    }
  }

  outline(buf, 'O');

  const cv = document.createElement('canvas');
  cv.width = HORSE_W;
  cv.height = HORSE_H;
  const ctx = cv.getContext('2d');
  for (let y = 0; y < HORSE_H; y++) {
    for (let x = 0; x < HORSE_W; x++) {
      const ch = buf.grid[y][x];
      if (!ch || !pal[ch]) continue;
      const dx = flip ? (HORSE_W - 1 - x) : x;
      ctx.fillStyle = pal[ch];
      ctx.fillRect(dx, y, 1, 1);
    }
  }
  const bmp = { canvas: cv, w: HORSE_W, h: HORSE_H, noFlip: true };
  if (CACHE.size >= MAX_CACHE) {
    const first = CACHE.keys().next();
    if (!first.done) CACHE.delete(first.value);
  }
  CACHE.set(key, bmp);
  return bmp;
}

/**
 * Proveedor compatible con `setAnimalArtProvider` de `animal-art.js`.
 */
export function mesoHorseProvider(kind, state, bucket, back, opts) {
  if (kind !== 'horse') return null;
  const dir8 = resolveDir8(Object.assign({ back }, opts || {}));
  const coat = (opts && opts.variant) ? String(opts.variant).toLowerCase() : 'bay';
  const mounted = !!(opts && opts.mounted);
  return buildHorseFrame(dir8, state || 'idle', coat, mounted, ((bucket || 0) % 8 + 8) % 8);
}
