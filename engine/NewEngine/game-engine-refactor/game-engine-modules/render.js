// Extraido automaticamente: revisar antes de integrar.
export function cropSpriteKeysFor(type, stage) {
  try {
    const mapa = window._CROP_SPRITE_KEYS || {};
    const keys = mapa[type] || mapa.wheat || window._WHEAT_SPRITE_KEYS || [];
    if (!keys.length) return null;
    const s = Math.max(0, Math.min(3, stage | 0));
    return keys[s] || keys[keys.length - 1];
  } catch (e) { return null; }
}

export function colorRgbaDeHex(hex) {
  if (typeof hex !== 'string' || hex.charCodeAt(0) !== 35) return null;
  if (hex.length === 7) {
    const n = parseInt(hex.slice(1), 16);
    if (!Number.isFinite(n)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
  }
  if (hex.length === 4) {
    const r = parseInt(hex[1] + hex[1], 16), g = parseInt(hex[2] + hex[2], 16), b = parseInt(hex[3] + hex[3], 16);
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return null;
    return [r, g, b, 255];
  }
  return null;
}

export function hasRegisteredSprite(name) {
  try {
    return !!(
      (window._SPRITE_IMAGES && window._SPRITE_IMAGES[name]) ||
      (window._ICON_BITMAPS && window._ICON_BITMAPS[name]) ||
      (window._ENTITY_BITMAPS && window._ENTITY_BITMAPS[name]) ||
      (window.ENTITY_PIXEL_LIBRARY && window.ENTITY_PIXEL_LIBRARY[name])
    );
  } catch (e) {
    return false;
  }
}

export function drawWheatIcon(ctx, w, h) {
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle = '#DAA520';
  ctx.fillRect(8,0,2,18);
  ctx.fillRect(4,2,4,3);
  ctx.fillRect(10,4,4,3);
  ctx.fillRect(3,7,4,3);
  ctx.fillRect(11,9,4,3);
  ctx.fillStyle = '#B8860B';
  ctx.fillRect(5,3,2,2);
  ctx.fillRect(11,5,2,2);
}

export function drawBrickIcon(ctx, w, h) {
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle = '#A0522D';
  ctx.fillRect(1,3,16,4);
  ctx.fillRect(1,9,16,4);
  ctx.fillStyle = '#C8A84B';
  ctx.fillRect(1,3,7,4);
  ctx.fillRect(10,9,7,4);
  ctx.fillStyle = '#8B4513';
  ctx.fillRect(0,7,18,2);
}

export function drawPopIcon(ctx, w, h) {
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle = '#E8D5A3';
  ctx.beginPath(); ctx.arc(9,5,4,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#C8A84B';
  ctx.beginPath(); ctx.arc(9,14,6,Math.PI,0); ctx.fill();
}

export function drawPortrait(ctx, w, h) {
  ctx.clearRect(0,0,w,h);
  // Background
  ctx.fillStyle = '#1A1208';
  ctx.fillRect(0,0,w,h);
  // Skin
  ctx.fillStyle = '#C8956C';
  ctx.fillRect(18,6,18,20);
  // Beard
  ctx.fillStyle = '#2C1A0A';
  ctx.fillRect(16,18,22,10);
  ctx.fillStyle = '#3D2510';
  ctx.fillRect(18,22,18,8);
  // Eyes
  ctx.fillStyle = '#1A0A00';
  ctx.fillRect(21,12,4,4);
  ctx.fillRect(29,12,4,4);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(22,13,2,2);
  ctx.fillRect(30,13,2,2);
  // Crown
  ctx.fillStyle = '#DAA520';
  ctx.fillRect(14,2,26,6);
  ctx.fillRect(16,0,4,4);
  ctx.fillRect(23,0,4,4);
  ctx.fillRect(30,0,4,4);
  ctx.fillStyle = '#B8860B';
  ctx.fillRect(14,6,26,2);
  // Collar
  ctx.fillStyle = '#8B6914';
  ctx.fillRect(12,26,30,8);
  ctx.fillStyle = '#DAA520';
  ctx.fillRect(14,28,26,4);
  // Lapis lazuli decoration
  ctx.fillStyle = '#2E6FA3';
  ctx.fillRect(20,29,4,2);
  ctx.fillRect(28,29,4,2);
  // Nose
  ctx.fillStyle = '#B87050';
  ctx.fillRect(25,16,4,4);
  // Mouth
  ctx.fillStyle = '#8B4513';
  ctx.fillRect(22,21,10,2);
}

export function drawWorldWaypointRoute(drawCtx, route, startX, startY, pointForCell, width, color, showTurns, turnScale) {
  if (!Array.isArray(route) || route.length < 2) return;
  const points = [{ x: startX, y: startY }];
  for (let i = 1; i < route.length; i++) points.push(pointForCell(route[i]));
  const turns = [];
  const routePoints = [points[0]];
  for (let i = 1; i < route.length - 1; i++) {
    const previous = route[i - 1], current = route[i], next = route[i + 1];
    const incoming = [Math.sign(current.col - previous.col), Math.sign(current.row - previous.row)];
    const outgoing = [Math.sign(next.col - current.col), Math.sign(next.row - current.row)];
    if (incoming[0] !== outgoing[0] || incoming[1] !== outgoing[1]) {
      routePoints.push(points[i]);
      turns.push({ point: points[i], direction: outgoing });
    }
  }
  routePoints.push(points[points.length - 1]);

  drawCtx.save();
  drawCtx.lineCap = 'round';
  drawCtx.lineJoin = 'round';
  drawCtx.beginPath();
  drawCtx.moveTo(routePoints[0].x, routePoints[0].y);
  for (let i = 1; i < routePoints.length; i++) drawCtx.lineTo(routePoints[i].x, routePoints[i].y);
  drawCtx.globalAlpha = 0.42;
  drawCtx.strokeStyle = 'rgba(255,102,204,0.62)';
  drawCtx.lineWidth = width + 4;
  drawCtx.stroke();
  drawCtx.globalAlpha = 0.96;
  drawCtx.strokeStyle = 'rgba(5,10,12,0.76)';
  drawCtx.lineWidth = width + 2;
  drawCtx.stroke();
  drawCtx.strokeStyle = color || 'rgba(255,102,204,0.96)';
  drawCtx.lineWidth = Math.max(2, width * 0.58);
  drawCtx.stroke();
  if (showTurns) {
    const markerScale = Number.isFinite(turnScale) ? turnScale : 1;
    for (const turn of turns) {
      const angle = Math.atan2(turn.direction[1], turn.direction[0]);
      drawCtx.save();
      drawCtx.translate(turn.point.x, turn.point.y);
      drawCtx.rotate(angle);
      drawCtx.fillStyle = 'rgba(5,10,12,0.88)';
      drawCtx.beginPath();
      drawCtx.arc(0, 0, 3 * markerScale, 0, Math.PI * 2);
      drawCtx.fill();
      drawCtx.strokeStyle = color || 'rgba(255,102,204,0.92)';
      drawCtx.lineWidth = markerScale;
      drawCtx.stroke();
      drawCtx.fillStyle = color || 'rgba(255,102,204,0.92)';
      drawCtx.beginPath();
      drawCtx.moveTo(2.8 * markerScale, 0);
      drawCtx.lineTo(-1.8 * markerScale, -1.8 * markerScale);
      drawCtx.lineTo(-1.8 * markerScale, 1.8 * markerScale);
      drawCtx.closePath();
      drawCtx.fill();
      drawCtx.restore();
    }
  }
  drawCtx.restore();
}

export function drawWorldWaypointMarker(drawCtx, x, y, radius, color) {
  drawCtx.save();
  drawCtx.fillStyle = 'rgba(5,10,12,0.9)';
  drawCtx.beginPath();
  drawCtx.arc(x, y, radius + 1.5, 0, Math.PI * 2);
  drawCtx.fill();
  drawCtx.strokeStyle = color || '#FF66CC';
  drawCtx.lineWidth = 1.5;
  drawCtx.beginPath();
  drawCtx.arc(x, y, radius, 0, Math.PI * 2);
  drawCtx.stroke();
  drawCtx.fillStyle = color || '#FF66CC';
  drawCtx.beginPath();
  drawCtx.arc(x, y, Math.max(1.5, radius * 0.38), 0, Math.PI * 2);
  drawCtx.fill();
  drawCtx.restore();
}

export function drawFisherKit(ctx, px, py, scale, opts) {
  try {
    const dir = ((opts && opts.dir) === 'left') ? -1 : 1;
    const now = (opts && opts.now) || Date.now();
    const s = Math.max(1, scale || 1);
    const manoX = px + Math.round(11 * s) - dir * Math.round(1 * s);
    const manoY = py + Math.round(15 * s);
    const largo = Math.round(12 * s);
    const tipX = manoX + dir * Math.round(largo * 0.72);
    const tipY = manoY - largo;
    const bob = Math.sin(now * 0.0011) * Math.max(1, Math.round(s * 0.6));
    ctx.save();
    // Caña
    ctx.strokeStyle = '#8A6432';
    ctx.lineWidth = Math.max(1, Math.round(s * 0.6));
    ctx.beginPath();
    ctx.moveTo(manoX, manoY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    // Sedal
    ctx.strokeStyle = 'rgba(240,246,255,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(manoX + dir * Math.round(largo * 1.15), manoY + Math.round(largo * 0.25) + bob);
    ctx.stroke();
    // Corcho
    ctx.fillStyle = '#D8452E';
    ctx.fillRect(manoX + dir * Math.round(largo * 1.15) - 1, manoY + Math.round(largo * 0.25) + bob - 1, 3, 3);
    ctx.restore();
  } catch (e) {}
}
