const SHEET_URL = 'data/sheets/RedilPiezas.png';
let sheet = null;
let loading = false;

function url() {
  return window.__mesoPreload && window.__mesoPreload.isElectron
    ? 'meso-local://' + SHEET_URL
    : SHEET_URL;
}

function ensureSheet() {
  if (sheet || loading) return sheet;
  loading = true;
  loadImage(SHEET_URL, { critical: false })
    .then(img => { sheet = img; })
    .catch(error => console.warn('[redil] no se pudo cargar la hoja:', error))
    .finally(() => { loading = false; });
  return null;
}

const ORTHO = {
  h: [70, 93, 78, 39],
  hShort: [174, 93, 55, 39],
  v: [272, 87, 27, 50],
  gateClosed: [979, 90, 64, 47],
  gateOpen: [1082, 85, 46, 55],
  corner: [496, 89, 41, 47],
  t: [648, 88, 52, 48]
};

const ISO = {
  hLeft: [8, 485, 102, 135],
  hRight: [112, 485, 92, 135],
  vLeft: [204, 485, 76, 140],
  vRight: [292, 485, 76, 140],
  cornerBack: [390, 470, 78, 155],
  cornerRight: [474, 470, 78, 155],
  cornerFront: [555, 470, 78, 155],
  cornerLeft: [642, 470, 86, 155],
  cross: [735, 470, 95, 155],
  t: [837, 470, 88, 155],
  gateOpen: [940, 470, 93, 155],
  gateClosed: [1047, 470, 95, 155]
};

function drawCrop(ctx, crop, x, y, w, h) {
  ctx.drawImage(sheet, crop[0], crop[1], crop[2], crop[3], x, y, w, h);
}

export function initFenceArt() {
  ensureSheet();
}

export function drawSheepfoldFence(ctx, x, y, width, height, open, mode) {
  if (!ensureSheet()) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (mode === 'iso') {
    const segW = width * 0.22;
    const segH = height * 0.34;
    const gate = open ? ISO.gateOpen : ISO.gateClosed;
    drawCrop(ctx, ISO.hLeft, x - width * 0.32, y - height * 0.58, segW, segH);
    drawCrop(ctx, ISO.hRight, x - width * 0.10, y - height * 0.78, segW, segH);
    drawCrop(ctx, ISO.hRight, x + width * 0.12, y - height * 0.92, segW, segH);
    drawCrop(ctx, ISO.hRight, x + width * 0.34, y - height * 0.72, segW, segH);
    drawCrop(ctx, ISO.vLeft, x - width * 0.43, y - height * 0.42, width * 0.19, height * 0.43);
    drawCrop(ctx, ISO.vRight, x + width * 0.31, y - height * 0.55, width * 0.19, height * 0.43);
    drawCrop(ctx, ISO.cornerBack, x - width * 0.43, y - height * 0.78, width * 0.20, height * 0.44);
    drawCrop(ctx, ISO.cornerRight, x + width * 0.28, y - height * 0.84, width * 0.20, height * 0.44);
    drawCrop(ctx, gate, x - width * 0.13, y - height * 0.18, width * 0.29, height * 0.44);
    drawCrop(ctx, ISO.cornerLeft, x - width * 0.34, y - height * 0.32, width * 0.20, height * 0.44);
    drawCrop(ctx, ISO.cornerFront, x + width * 0.16, y - height * 0.36, width * 0.20, height * 0.44);
  } else {
    const segment = width / 7;
    const railH = Math.max(18, segment * 0.62);
    const top = y - height + railH * 0.18;
    const bottom = y - railH;

    // Tramo horizontal completo. No se corta ni se vuelve a reescalar desde una
    // región equivocada: cada segmento usa el recorte medido de la hoja.
    for (let i = 0; i < 7; i++) {
      const piece = i === 0 || i === 6 ? ORTHO.h : ORTHO.hShort;
      drawCrop(ctx, piece, x + i * segment, top, segment + 2, railH);
    }
    for (let i = 0; i < 7; i++) {
      if (i === 3) {
        drawCrop(ctx, open ? ORTHO.gateOpen : ORTHO.gateClosed, x + i * segment, bottom, segment + 2, railH);
      } else {
        const piece = i === 0 || i === 6 ? ORTHO.h : ORTHO.hShort;
        drawCrop(ctx, piece, x + i * segment, bottom, segment + 2, railH);
      }
    }

    // Laterales verticales reales, sin rotar tramos horizontales.
    const sideRuns = Math.max(3, Math.round((height - railH) / (railH * 0.78)));
    const sideStep = (height - railH) / sideRuns;
    const sideW = railH * 0.44;
    for (let side = 0; side < 2; side++) {
      const sx = side === 0 ? x : x + width - sideW;
      for (let i = 0; i < sideRuns; i++) {
        const sy = top + railH * 0.45 + i * sideStep;
        drawCrop(ctx, ORTHO.v, sx, sy, sideW, sideStep + railH * 0.28);
      }
    }

  }
  ctx.restore();
  return true;
}
import { loadImage } from './image-store.js';

