// engine/wall-art.js — Murallas, torres, arcos y puertas alineados 1:1 (ortogonal + isométrico)
// Unifica la escala, la paleta y las juntas entre lienzos, torres y puertas para Aragón y Mesopotamia.

const _WALL_CACHE = new Map();

function _prefixForEpoch(epoch) {
  return epoch === 'medieval' ? 'Aragon' : 'Meso';
}

function _getWallImg(url) {
  if (typeof Image === 'undefined') return null;
  let im = _WALL_CACHE.get(url);
  if (!im) {
    im = new Image();
    im.src = url;
    _WALL_CACHE.set(url, im);
  }
  return (im.complete && im.naturalWidth > 0) ? im : null;
}

export function drawWallSegmentArt(ctx, x, y, W, H, opts = {}) {
  const epoch = opts.epoch || 'mesopotamia';
  if (epoch === 'urss') return false;
  const iso = !!opts.iso;
  const orient = opts.orient === 'v' ? 'v' : 'h';
  const prefix = _prefixForEpoch(epoch);
  const url = `data/sheets/${prefix}_muralla_${orient}${iso ? '_iso' : ''}.png`;
  const im = _getWallImg(url);
  if (!im) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (iso) {
    ctx.drawImage(im, Math.round(x - W * 0.25), Math.round(y - H * 1.0), Math.round(W * 1.5), Math.round(H * 2.0));
  } else if (orient === 'h') {
    // Muralla alta (2.05× celda) anclada al suelo para presencia de fortaleza real
    ctx.drawImage(im, Math.round(x), Math.round(y - H * 1.05), Math.ceil(W) + 1, Math.round(H * 2.05));
  } else {
    // Muro vertical con grosor sólido acorde a las torres esquineras
    ctx.drawImage(im, Math.round(x - W * 0.12), Math.round(y), Math.round(W * 1.24), Math.ceil(H) + 1);
  }
  ctx.restore();
  return true;
}

export function drawWallTowerArt(ctx, x, y, W, H, opts = {}) {
  const epoch = opts.epoch || 'mesopotamia';
  if (epoch === 'urss') return false;
  const iso = !!opts.iso;
  const prefix = _prefixForEpoch(epoch);
  const url = `data/sheets/${prefix}_torre_muralla${iso ? '_iso' : ''}.png`;
  const im = _getWallImg(url);
  if (!im) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const drawW = W * (iso ? 1.30 : 1.26);
  const drawH = drawW * (im.naturalHeight / Math.max(1, im.naturalWidth));
  ctx.drawImage(im, Math.round(x + W * 0.5 - drawW * 0.5), Math.round(y + H - drawH + 2), Math.round(drawW), Math.round(drawH));
  ctx.restore();
  return true;
}

export function drawWallGateHArt(ctx, x, y, W, H, opts = {}) {
  const epoch = opts.epoch || 'mesopotamia';
  if (epoch === 'urss') return false;
  const iso = !!opts.iso;
  const prefix = _prefixForEpoch(epoch);
  const url = `data/sheets/${prefix}_arco_h${iso ? '_iso' : ''}.png`;
  const im = _getWallImg(url);
  if (!im) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const drawW = W * (iso ? 1.18 : 1.06);
  const drawH = drawW * (im.naturalHeight / Math.max(1, im.naturalWidth)) * 1.24;
  ctx.drawImage(im, Math.round(x + W * 0.5 - drawW * 0.5), Math.round(y + H - drawH + 2), Math.round(drawW), Math.round(drawH));
  ctx.restore();
  return true;
}

export function drawWallGateVArt(ctx, x, y, W, H, opts = {}) {
  const epoch = opts.epoch || 'mesopotamia';
  if (epoch === 'urss') return false;
  const iso = !!opts.iso;
  const prefix = _prefixForEpoch(epoch);
  const url = `data/sheets/${prefix}_arco_v${iso ? '_iso' : ''}.png`;
  const im = _getWallImg(url);
  if (!im) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const drawH = H * (iso ? 1.15 : 1.04);
  const drawW = drawH * (im.naturalWidth / Math.max(1, im.naturalHeight));
  ctx.drawImage(im, Math.round(x + W * 0.5 - drawW * 0.5), Math.round(y + H - drawH + 2), Math.round(drawW), Math.round(drawH));
  ctx.restore();
  return true;
}
