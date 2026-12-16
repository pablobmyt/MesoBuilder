// engine/river-ecosystem.js — Fase 2: Ecosistema del río (barcas en movimiento, estelas, peces, saltos y juncos)
// Módulo autocontenido y ligero a 60 fps. Usa los sprites existentes data/sheets/Barca_junco[_iso].png.

export function createRiverEcosystem() {
  const boats = [];
  const fishes = [];
  const ripples = [];
  const wakes = [];
  let initialized = false;
  let boatImgOrtho = null;
  let boatImgIso = null;

  function ensureImages() {
    if (typeof Image === 'undefined') return;
    if (!boatImgOrtho) {
      boatImgOrtho = new Image();
      boatImgOrtho.src = 'data/sheets/Barca_junco.png';
    }
    if (!boatImgIso) {
      boatImgIso = new Image();
      boatImgIso.src = 'data/sheets/Barca_junco_iso.png';
    }
  }

  function riverCenterAt(row, riverIdx) {
    const meand = riverIdx === 0 ? window._MEANDER_A : window._MEANDER_B;
    if (Array.isArray(meand) && meand.length > 0) {
      const r = Math.max(0, Math.min(meand.length - 1, Math.floor(row)));
      const entry = meand[r];
      if (entry && typeof entry.center === 'number') return entry.center;
    }
    return null;
  }

  function init(COLS, ROWS) {
    if (initialized) return;
    initialized = true;
    ensureImages();
    boats.length = 0;
    fishes.length = 0;
    ripples.length = 0;
    wakes.length = 0;

    // 4 barcas de junco navegando por ambos ríos
    for (let i = 0; i < 4; i++) {
      const riverIdx = i % 2;
      const startRow = Math.floor(((i + 0.5) / 4) * Math.max(40, ROWS - 40)) + 15;
      boats.push({
        riverIdx,
        row: startRow,
        laneOffset: (i < 2 ? -0.9 : 0.9),
        dir: i % 2 === 0 ? 1 : -1,
        speed: 0.45 + (i % 3) * 0.14,
        bobPhase: i * 1.7,
        lastWakeAt: 0
      });
    }

    // 18 bancos de peces bajo la superficie
    for (let i = 0; i < 18; i++) {
      const riverIdx = i % 2;
      fishes.push({
        riverIdx,
        row: 12 + Math.random() * Math.max(40, ROWS - 24),
        offset: (Math.random() - 0.5) * 3.0,
        dir: Math.random() < 0.5 ? 1 : -1,
        speed: 0.8 + Math.random() * 0.9,
        jumpAt: 0,
        nextJump: Date.now() + 2500 + Math.random() * 9000,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function addRipple(col, row, maxRadius = 1.2) {
    if (ripples.length > 40) ripples.shift();
    ripples.push({ col, row, born: Date.now(), dur: 1100, maxRadius });
  }

  function update(dtSec, now, ROWS) {
    if (!initialized) return;
    const dt = Math.min(0.1, Math.max(0.001, dtSec || 0.016));
    const maxRow = Math.max(40, (ROWS || 200) - 8);

    // Actualizar barcas y estelas
    for (const b of boats) {
      b.row += b.dir * b.speed * dt;
      if (b.row > maxRow) b.dir = -1;
      if (b.row < 8) b.dir = 1;
      if (now - b.lastWakeAt > 360) {
        b.lastWakeAt = now;
        const c = riverCenterAt(b.row, b.riverIdx);
        if (c !== null) {
          if (wakes.length > 48) wakes.shift();
          wakes.push({ col: c + b.laneOffset, row: b.row, born: now, dur: 2200 });
        }
      }
    }

    // Actualizar peces y saltos esporádicos
    for (const f of fishes) {
      f.row += f.dir * f.speed * dt;
      if (f.row > maxRow) f.dir = -1;
      if (f.row < 8) f.dir = 1;
      if (now >= f.nextJump) {
        f.jumpAt = now;
        f.nextJump = now + 5000 + Math.random() * 11000;
        const c = riverCenterAt(f.row, f.riverIdx);
        if (c !== null) addRipple(c + f.offset, f.row, 0.9);
      }
    }

    // Limpiar estelas y ondas expiradas
    for (let i = wakes.length - 1; i >= 0; i--) {
      if (now - wakes[i].born > wakes[i].dur) wakes.splice(i, 1);
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      if (now - ripples[i].born > ripples[i].dur) ripples.splice(i, 1);
    }
  }

  function draw(ctx, worldToScreen, tileSize, now, opts = {}) {
    if (!initialized || !ctx) return;
    const W = opts.width || 1920;
    const H = opts.height || 1080;
    const iso = !!opts.iso;
    const wind = Number(opts.wind || 0.35);

    ctx.save();
    // 1. Estelas suaves detrás de las barcas
    for (const w of wakes) {
      const p = worldToScreen(w.col, w.row);
      if (p.x < -30 || p.x > W + 30 || p.y < -30 || p.y > H + 30) continue;
      const t = (now - w.born) / w.dur;
      const a = Math.max(0, (1 - t) * 0.42);
      const rad = tileSize * (0.28 + t * 0.55);
      ctx.strokeStyle = `rgba(220, 245, 255, ${a.toFixed(2)})`;
      ctx.lineWidth = Math.max(1, tileSize * 0.04);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rad, rad * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Peces bajo la superficie y saltos
    for (const f of fishes) {
      const c = riverCenterAt(f.row, f.riverIdx);
      if (c === null) continue;
      const p = worldToScreen(c + f.offset, f.row);
      if (p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) continue;
      const jAge = now - f.jumpAt;
      const jumping = f.jumpAt > 0 && jAge >= 0 && jAge < 480;
      const sway = Math.sin(now * 0.008 + f.phase) * tileSize * 0.06;
      const yOff = jumping ? -Math.sin((jAge / 480) * Math.PI) * tileSize * 0.42 : 0;
      ctx.fillStyle = jumping ? '#DCEEF6' : 'rgba(18, 56, 78, 0.48)';
      const fw = Math.max(3, tileSize * (jumping ? 0.22 : 0.16));
      const fh = Math.max(2, fw * 0.48);
      ctx.beginPath();
      ctx.ellipse(p.x + sway, p.y + yOff, fw, fh, jumping ? -0.35 : 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Ondas concéntricas (saltos de peces / impactos de piedras)
    for (const rp of ripples) {
      const p = worldToScreen(rp.col, rp.row);
      if (p.x < -60 || p.x > W + 60 || p.y < -60 || p.y > H + 60) continue;
      const t = (now - rp.born) / rp.dur;
      const a = Math.max(0, (1 - t) * 0.65);
      const rad = tileSize * (0.12 + t * rp.maxRadius);
      ctx.strokeStyle = `rgba(232, 248, 255, ${a.toFixed(2)})`;
      ctx.lineWidth = Math.max(1, tileSize * 0.05);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rad, rad * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Barcas de junco navegando por los meandros
    const boatImg = (iso && boatImgIso && boatImgIso.complete && boatImgIso.naturalWidth > 0)
      ? boatImgIso
      : (boatImgOrtho && boatImgOrtho.complete && boatImgOrtho.naturalWidth > 0 ? boatImgOrtho : null);
    for (const b of boats) {
      const c = riverCenterAt(b.row, b.riverIdx);
      if (c === null) continue;
      const p = worldToScreen(c + b.laneOffset, b.row);
      if (p.x < -120 || p.x > W + 120 || p.y < -120 || p.y > H + 120) continue;
      const bob = Math.sin(now * 0.003 + b.bobPhase) * Math.max(1, tileSize * 0.04);
      const bw = Math.max(18, tileSize * 1.45);
      const bh = boatImg ? bw * (boatImg.naturalHeight / Math.max(1, boatImg.naturalWidth)) : bw * 0.6;
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      if (b.dir < 0) ctx.scale(-1, 1);
      if (boatImg) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(boatImg, Math.round(-bw / 2), Math.round(-bh / 2), Math.round(bw), Math.round(bh));
      } else {
        ctx.fillStyle = '#8E6B3A';
        ctx.beginPath(); ctx.ellipse(0, 0, bw * 0.42, bh * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // 5. Juncos meciendo suavemente en las orillas cercanas
    const step = 4;
    if (Array.isArray(window._MEANDER_A) && tileSize >= 14) {
      ctx.strokeStyle = '#4A6E36';
      ctx.lineWidth = Math.max(1, tileSize * 0.05);
      const minR = Math.max(0, Math.floor((opts.minRow || 0) - 2));
      const maxR = Math.min(window._MEANDER_A.length - 1, Math.ceil((opts.maxRow || 60) + 2));
      for (const meand of [window._MEANDER_A, window._MEANDER_B]) {
        if (!Array.isArray(meand)) continue;
        for (let r = minR; r <= maxR; r += step) {
          const entry = meand[r];
          if (!entry) continue;
          const halfW = (entry.width || 6) * 0.52;
          for (const side of [-1, 1]) {
            const p = worldToScreen(entry.center + side * halfW, r);
            if (p.x < -16 || p.x > W + 16 || p.y < -16 || p.y > H + 16) continue;
            const sw = Math.sin(now * 0.0025 + r * 0.7) * tileSize * (0.08 + wind * 0.14);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + sw, p.y - tileSize * 0.38);
            ctx.stroke();
          }
        }
      }
    }
    ctx.restore();
  }

  return {
    init,
    update,
    draw,
    addRipple,
    boats,
    fishes,
    ripples
  };
}
