const DIRECTIONS = {
  N: [0, -1],
  NE: [1, -1],
  E: [1, 0],
  SE: [1, 1],
  S: [0, 1],
  SW: [-1, 1],
  W: [-1, 0],
  NW: [-1, -1]
};

const WATER_SHEET_URL = 'data/sheets/Water/combined.png';
const WATER_SHEET_TILE = 32;
const WATER_SHEET_FRAMES = 32;
const WATER_PART_ROWS = {
  straight_S: 0,
  straight_W: 1,
  straight_N: 2,
  straight_E: 3,
  inner_SE: 4,
  inner_SW: 5,
  inner_NW: 6,
  inner_NE: 7,
  outer_SE: 8,
  outer_SW: 9,
  outer_NW: 10,
  outer_NE: 11
};

let waterSheet = null;
let waterSheetPromise = null;

export function preloadWaterSheet(url = WATER_SHEET_URL) {
  if (waterSheet && (waterSheet.naturalWidth || waterSheet.width)) return Promise.resolve(true);
  if (waterSheetPromise) return waterSheetPromise;
  waterSheetPromise = loadImage(url, { critical: true })
    .then(image => {
      waterSheet = image;
      try { window.dispatchEvent(new Event('meso:water-sprite-ready')); } catch (e) {}
      return true;
    })
    .catch(error => {
      waterSheetPromise = null;
      throw new Error(`No se pudo cargar la hoja de agua: ${url}`, { cause: error });
    });
  return waterSheetPromise;
}

export function waterNeighboursFor(c, r, isWater) {
  const out = {};
  for (const [direction, [dc, dr]] of Object.entries(DIRECTIONS)) {
    out[direction] = !!isWater(c + dc, r + dr);
  }
  return out;
}

export function waterTileParts(n) {
  const wet = direction => n && n[direction] === true;
  const parts = [];

  const outerNE = !wet('N') && !wet('E');
  const outerSE = !wet('S') && !wet('E');
  const outerSW = !wet('S') && !wet('W');
  const outerNW = !wet('N') && !wet('W');

  if (!wet('N') && !outerNE && !outerNW) parts.push('straight_N');
  if (!wet('E') && !outerNE && !outerSE) parts.push('straight_E');
  if (!wet('S') && !outerSE && !outerSW) parts.push('straight_S');
  if (!wet('W') && !outerNW && !outerSW) parts.push('straight_W');

  if (outerNE) parts.push('outer_NE');
  if (outerSE) parts.push('outer_SE');
  if (outerSW) parts.push('outer_SW');
  if (outerNW) parts.push('outer_NW');

  if (wet('N') && wet('E') && !wet('NE')) parts.push('inner_NE');
  if (wet('S') && wet('E') && !wet('SE')) parts.push('inner_SE');
  if (wet('S') && wet('W') && !wet('SW')) parts.push('inner_SW');
  if (wet('N') && wet('W') && !wet('NW')) parts.push('inner_NW');

  return parts;
}

function hash2(c, r, salt = 0) {
  let h = Math.imul((c | 0) + 4096, 73856093)
    ^ Math.imul((r | 0) + 4096, 19349663)
    ^ Math.imul(salt | 0, 83492791);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function clipTile(g, x, y, w, h, iso) {
  g.beginPath();
  if (iso) {
    g.moveTo(x, y);
    g.lineTo(x + w / 2, y + h / 2);
    g.lineTo(x, y + h);
    g.lineTo(x - w / 2, y + h / 2);
  } else {
    g.rect(x, y, w, h);
  }
  g.closePath();
  g.clip();
}

function localPoint(side, t, x, y, w, h, depth, iso) {
  if (iso) {
    const top = { x, y: y + h * 0.05 };
    const right = { x: x + w / 2, y: y + h / 2 };
    const bottom = { x, y: y + h };
    const left = { x: x - w / 2, y: y + h / 2 };
    const lerp = (a, b) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    const center = { x, y: y + h / 2 };
    const towardWater = edge => ({
      x: edge.x + (center.x - edge.x) * (depth / Math.max(1, Math.min(w, h))),
      y: edge.y + (center.y - edge.y) * (depth / Math.max(1, Math.min(w, h)))
    });
    const edge = side === 'N' ? lerp(top, right)
      : side === 'E' ? lerp(right, bottom)
      : side === 'S' ? lerp(bottom, left)
      : lerp(left, top);
    return { edge, inward: towardWater(edge) };
  }
  if (side === 'N') return { edge: { x: x + w * t, y }, inward: { x: x + w * t, y: y + depth } };
  if (side === 'E') return { edge: { x: x + w, y: y + h * t }, inward: { x: x + w - depth, y: y + h * t } };
  if (side === 'S') return { edge: { x: x + w * t, y: y + h }, inward: { x: x + w * t, y: y + h - depth } };
  return { edge: { x, y: y + h * t }, inward: { x: x + depth, y: y + h * t } };
}

function drawShoreSide(g, side, x, y, w, h, iso, seed) {
  const depth = Math.max(2.2, (iso ? h : Math.min(w, h)) * 0.2);
  const steps = 12;
  const edgePoints = [];
  const innerPoints = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const point = localPoint(side, t, x, y, w, h, depth, iso);
    const ripple = (hash2(i, seed, side.charCodeAt(0)) - 0.5) * depth * 0.28;
    const edge = point.edge;
    const inward = point.inward;
    if (iso) {
      const toCenterX = x - edge.x;
      const toCenterY = y + h / 2 - edge.y;
      const length = Math.max(1, Math.hypot(toCenterX, toCenterY));
      edgePoints.push({ x: edge.x + (-toCenterY / length) * ripple, y: edge.y + (toCenterX / length) * ripple });
    } else {
      edgePoints.push(edge);
    }
    innerPoints.push(inward);
  }

  const trace = points => {
    g.beginPath();
    g.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) g.lineTo(points[i].x, points[i].y);
  };

  trace(edgePoints);
  g.strokeStyle = 'rgba(76,68,42,0.42)';
  g.lineWidth = Math.max(2, depth * 0.52);
  g.stroke();

  trace(edgePoints);
  g.strokeStyle = 'rgba(236,220,166,0.96)';
  g.lineWidth = Math.max(1.2, depth * 0.27);
  g.stroke();

  trace(innerPoints);
  g.strokeStyle = 'rgba(226,249,239,0.86)';
  g.lineWidth = Math.max(0.9, depth * 0.18);
  g.stroke();

  for (let i = 1; i < steps; i += 2) {
    const p = innerPoints[i];
    g.fillStyle = 'rgba(238,255,246,0.58)';
    g.fillRect(Math.round(p.x), Math.round(p.y), Math.max(1, depth * 0.12), 1);
  }
}

function drawDiagonalShore(g, corner, x, y, w, h, iso) {
  const span = Math.min(w, h) * 0.42;
  const point = cornerPoint(corner, x, y, w, h, iso);
  const direction = {
    NE: [-1, 1],
    SE: [-1, -1],
    SW: [1, -1],
    NW: [1, 1]
  }[corner];
  if (!direction) return;
  const a = { x: point.x + direction[0] * span, y: point.y };
  const b = { x: point.x, y: point.y + direction[1] * span };
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };

  g.strokeStyle = 'rgba(65,56,31,0.38)';
  g.lineWidth = Math.max(2.4, span * 0.22);
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();

  g.strokeStyle = 'rgba(235,220,165,0.96)';
  g.lineWidth = Math.max(1.4, span * 0.12);
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();

  g.strokeStyle = 'rgba(231,253,242,0.9)';
  g.lineWidth = Math.max(0.9, span * 0.07);
  g.beginPath();
  g.moveTo(a.x + (middle.x - a.x) * 0.22, a.y + (middle.y - a.y) * 0.22);
  g.lineTo(b.x + (middle.x - b.x) * 0.22, b.y + (middle.y - b.y) * 0.22);
  g.stroke();
}

function cornerPoint(corner, x, y, w, h, iso) {
  if (!iso) {
    return {
      NE: { x: x + w, y },
      SE: { x: x + w, y: y + h },
      SW: { x, y: y + h },
      NW: { x, y }
    }[corner];
  }
  const p = {
    NE: { x: x + w / 2, y: y + h / 2 },
    SE: { x, y: y + h },
    SW: { x: x - w / 2, y: y + h / 2 },
    NW: { x, y }
  };
  return p[corner];
}

function drawWaterSpriteParts(g, x, y, w, h, neighbours, frame, iso) {
  if (!waterSheet || !(waterSheet.naturalWidth || waterSheet.width)) return false;
  const parts = waterTileParts(neighbours);
  if (!parts.length) return false;
  const frameIndex = ((frame % WATER_SHEET_FRAMES) + WATER_SHEET_FRAMES) % WATER_SHEET_FRAMES;
  const dx = iso ? x - w / 2 : x;
  let drawn = false;
  const ordered = parts.slice().sort((a, b) => {
    const priority = part => part.startsWith('outer_') ? 0 : (part.startsWith('straight_') ? 1 : 2);
    return priority(a) - priority(b);
  });
  for (const part of ordered) {
    const row = WATER_PART_ROWS[part];
    if (!Number.isInteger(row)) continue;
    const baseSX = frameIndex * WATER_SHEET_TILE;
    const baseSY = row * WATER_SHEET_TILE;
    // En ortogonal, las orillas rectas de `combined.png` traen la espuma en el
    // centro del tile (12..20): recortamos la mitad agua+espuma y la pegamos al
    // borde exacto para eliminar la franja azul cuadrada fuera de la espuma.
    if (!iso && part === 'straight_N') {
      g.drawImage(waterSheet, baseSX, baseSY + 12, WATER_SHEET_TILE, 20, dx, y, w, h * 0.625);
    } else if (!iso && part === 'straight_S') {
      g.drawImage(waterSheet, baseSX, baseSY, WATER_SHEET_TILE, 20, dx, y + h * 0.375, w, h * 0.625);
    } else if (!iso && part === 'straight_W') {
      g.drawImage(waterSheet, baseSX + 12, baseSY, 20, WATER_SHEET_TILE, dx, y, w * 0.625, h);
    } else if (!iso && part === 'straight_E') {
      g.drawImage(waterSheet, baseSX, baseSY, 20, WATER_SHEET_TILE, dx + w * 0.375, y, w * 0.625, h);
    } else {
      g.drawImage(waterSheet, baseSX, baseSY, WATER_SHEET_TILE, WATER_SHEET_TILE, dx, y, w, h);
    }
    drawn = true;
  }
  return drawn;
}

export function drawWaterTile(g, x, y, w, h, neighbours, seed, options = {}) {
  if (!g || w <= 0 || h <= 0) return [];
  const iso = !!options.iso;
  const parts = waterTileParts(neighbours);
  const c = Number(seed) || 0;
  const r = (c >>> 16) ^ (c << 16);
  const waterBlue = options.urss ? 'rgba(54,103,137,0.22)' : 'rgba(25,126,166,0.24)';

  g.save();
  clipTile(g, x, y, w, h, iso);
  g.fillStyle = waterBlue;
  if (iso) {
    g.fillRect(x - w / 2, y, w, h);
  } else {
    g.fillRect(x, y, w, h);
  }

  const waveCount = Math.max(4, Math.round((iso ? w : Math.min(w, h)) / 7));
  for (let i = 0; i < waveCount; i++) {
    const u = 0.12 + hash2(c, i, 11) * 0.76;
    const v = 0.12 + hash2(r, i, 17) * 0.76;
    const px = iso ? x + (u - 0.5) * w * 0.8 : x + u * w;
    const py = y + v * h;
    const len = (0.12 + hash2(i, c, 29) * 0.18) * w;
    g.strokeStyle = i % 3 === 0 ? 'rgba(210,238,230,0.42)' : 'rgba(118,200,214,0.34)';
    g.lineWidth = Math.max(0.65, h * 0.025);
    g.beginPath();
    g.moveTo(px - len / 2, py);
    g.quadraticCurveTo(px, py - h * 0.045, px + len / 2, py);
    g.stroke();
  }

  if (options.shore !== false && drawWaterSpriteParts(g, x, y, w, h, neighbours, Math.floor(seed / 7), iso)) {
    g.restore();
    return parts;
  }
  if (options.shore === false) {
    g.restore();
    return [];
  }

  const outerCorners = parts.filter(part => part.startsWith('outer_'));
  const diagonalSides = new Set();
  for (const part of outerCorners) {
    const corner = part.slice(-2);
    if (corner === 'NE' || corner === 'SW') {
      diagonalSides.add(corner === 'NE' ? 'N' : 'S');
      diagonalSides.add(corner === 'NE' ? 'E' : 'W');
    } else {
      diagonalSides.add(corner === 'SE' ? 'S' : 'N');
      diagonalSides.add(corner === 'SE' ? 'E' : 'W');
    }
  }

  for (const part of parts) {
    if (part.startsWith('straight_')) {
      const side = part.slice(-1);
      if (!diagonalSides.has(side)) drawShoreSide(g, side, x, y, w, h, iso, c);
    }
  }

  for (const part of parts.filter(p => p.startsWith('outer_') || p.startsWith('inner_'))) {
    if (part.startsWith('outer_')) {
      drawDiagonalShore(g, part.slice(-2), x, y, w, h, iso);
      continue;
    }
    const point = cornerPoint(part.slice(-2), x, y, w, h, iso);
    const radius = Math.max(1.2, Math.min(w, h) * (part.startsWith('outer_') ? 0.12 : 0.08));
    g.strokeStyle = part.startsWith('outer_')
      ? 'rgba(236,220,166,0.96)'
      : 'rgba(224,249,239,0.86)';
    g.lineWidth = Math.max(0.8, radius * 0.35);
    g.beginPath();
    const starts = { NE: Math.PI, SE: Math.PI * 1.5, SW: 0, NW: Math.PI * 0.5 };
    const start = starts[part.slice(-2)] || 0;
    g.arc(point.x, point.y, radius, start, start + Math.PI / 2);
    g.stroke();
  }
  g.restore();
  return parts;
}

export function drawAnimatedWater(g, x, y, w, h, now, seed, options = {}) {
  if (!g || w <= 0 || h <= 0) return;
  const iso = !!options.iso;
  const phase = now * 0.0021 + (Number(seed) || 0) * 0.000001;
  const tile = iso ? h : Math.min(w, h);
  g.save();
  clipTile(g, x, y, w, h, iso);
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const spriteDrawn = options.shore !== false && drawWaterSpriteParts(
      g,
      x,
      y,
      w,
      h,
      options.neighbours,
      Math.floor(now / 72),
      iso
    );

  const waveLimit = options.sparse ? 2 : (spriteDrawn ? 3 : 5);
  for (let i = spriteDrawn ? 1 : 0; i < waveLimit; i++) {
    const v = 0.12 + i * 0.12;
    const drift = ((now * (0.012 + (i % 2) * 0.004) + i * 19) % (w * 1.5)) - w * 0.25;
    const cx = iso ? x - w * 0.45 + drift : x - w * 0.2 + drift;
    const cy = y + h * v + Math.sin(phase + i * 1.7) * tile * 0.045;
    const len = w * (0.12 + hash2(i, seed, 31) * 0.18);
    const rise = tile * (0.018 + Math.sin(phase * 0.75 + i) * 0.01);
    g.strokeStyle = i % 3 === 0
      ? 'rgba(242,255,244,0.74)'
      : 'rgba(126,218,224,0.56)';
    g.lineWidth = Math.max(0.75, tile * 0.028);
    g.beginPath();
    g.moveTo(cx - len / 2, cy);
    g.quadraticCurveTo(cx, cy - rise, cx + len / 2, cy);
    g.stroke();
  }

  const glintX = iso
    ? x + Math.sin(phase * 0.9) * w * 0.28
    : x + w * (0.5 + Math.sin(phase * 0.9) * 0.28);
  const glintY = y + h * (0.42 + Math.sin(phase * 0.45) * 0.12);
  const glow = 0.5 + Math.sin(phase * 2.3) * 0.5;
  if (glow > 0.3) {
    g.globalAlpha = glow;
    g.strokeStyle = 'rgba(255,255,220,0.9)';
    g.lineWidth = Math.max(0.8, tile * 0.022);
    g.beginPath();
    g.moveTo(glintX - tile * 0.035, glintY);
    g.lineTo(glintX + tile * 0.035, glintY);
    g.stroke();
  }
  g.restore();
}
import { loadImage } from '../image-store.js';

