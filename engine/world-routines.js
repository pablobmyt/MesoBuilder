// engine/world-routines.js — Fase 3: Horarios diarios, luciérnagas nocturnas, caravanas y memoria/rumores
// Se integra suavemente con NARAM 0.0.81 sin bloquear el hilo principal.

export function createWorldRoutines() {
  const fireflies = [];
  const caravans = [];
  const rumors = [];
  let initialized = false;

  function init(COLS, ROWS) {
    if (initialized) return;
    initialized = true;
    fireflies.length = 0;
    caravans.length = 0;
    // 26 luciérnagas / polillas suaves para la noche
    for (let i = 0; i < 26; i++) {
      fireflies.push({
        angle: Math.random() * Math.PI * 2,
        radius: 1.5 + Math.random() * 5.5,
        speed: 0.45 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        offsetX: (Math.random() - 0.5) * 20,
        offsetY: (Math.random() - 0.5) * 14
      });
    }
    // 2 caravanas comerciales cruzando el mapa periódicamente
    for (let i = 0; i < 2; i++) {
      caravans.push({
        col: i === 0 ? 12 : Math.max(40, COLS - 20),
        row: Math.round(ROWS * (i === 0 ? 0.46 : 0.62)),
        dir: i === 0 ? 1 : -1,
        speed: 0.75 + i * 0.15,
        label: i === 0 ? 'Caravana de la Ruta' : 'Mercaderes del Valle'
      });
    }
  }

  function getRoutinePhase(dayHour) {
    const h = Number(dayHour);
    if (!Number.isFinite(h)) return 'midday_plaza';
    if (h >= 6 && h < 11) return 'morning_fields';
    if (h >= 11 && h < 18) return 'midday_plaza';
    if (h >= 18 && h < 21) return 'evening_hearth';
    return 'night_rest';
  }

  function recordEvent(type, text) {
    if (!text) return;
    rumors.unshift({ type: type || 'event', text: String(text), at: Date.now() });
    if (rumors.length > 16) rumors.pop();
    try {
      const mappedEvent = ({
        help: 'helped',
        helped: 'helped',
        gift: 'gift',
        mission: 'mission',
        quest: 'mission',
        greet: 'greeted',
        greeted: 'greeted',
        insult: 'insulted',
        insulted: 'insulted',
        steal: 'stole',
        stole: 'stole',
        rescue: 'rescued',
        rescued: 'rescued'
      })[String(type || '').toLowerCase()];
      if (mappedEvent && window.MESO_NARAM && typeof window.MESO_NARAM.recordEvent === 'function') {
        window.MESO_NARAM.recordEvent({ id: 'world_' + mappedEvent, npcType: 'villager', name: 'Mundo' }, mappedEvent, { note: String(text) });
      }
    } catch (e) {}
  }

  function update(dtSec, COLS) {
    if (!initialized) return;
    const dt = Math.min(0.1, Math.max(0.001, dtSec || 0.016));
    const maxC = Math.max(60, (COLS || 200) - 8);
    for (const c of caravans) {
      c.col += c.dir * c.speed * dt;
      if (c.col > maxC) c.dir = -1;
      if (c.col < 8) c.dir = 1;
    }
    for (const f of fireflies) {
      f.angle += f.speed * dt;
    }
  }

  function draw(ctx, worldToScreen, tileSize, now, opts = {}) {
    if (!initialized || !ctx) return;
    const W = opts.width || 1920;
    const H = opts.height || 1080;
    const dayHour = Number(opts.dayHour ?? 12);
    const isNight = dayHour >= 19 || dayHour < 6;
    const anchorCol = Number(opts.playerCol ?? 50);
    const anchorRow = Number(opts.playerRow ?? 50);

    ctx.save();
    // 1. Luciérnagas y polillas doradas en la noche/atardecer alrededor del jugador y las antorchas
    if (isNight) {
      for (const f of fireflies) {
        const fc = anchorCol + f.offsetX + Math.cos(f.angle) * f.radius;
        const fr = anchorRow + f.offsetY + Math.sin(f.angle) * (f.radius * 0.65);
        const p = worldToScreen(fc, fr);
        if (p.x < -12 || p.x > W + 12 || p.y < -12 || p.y > H + 12) continue;
        const pulse = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(now * 0.004 + f.phase)), 2);
        const r = Math.max(1.5, tileSize * 0.08);
        ctx.fillStyle = `rgba(255, 224, 102, ${(pulse * 0.85).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 198, 66, ${(pulse * 0.22).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Caravanas comerciales (burro/caballo con fardos + mercader guía)
    for (const c of caravans) {
      const p = worldToScreen(c.col, c.row);
      if (p.x < -80 || p.x > W + 80 || p.y < -80 || p.y > H + 80) continue;
      const bob = Math.abs(Math.sin(now * 0.007)) * Math.max(1, tileSize * 0.06);
      const sz = Math.max(10, tileSize * 0.62);
      ctx.save();
      ctx.translate(p.x, p.y - bob);
      if (c.dir < 0) ctx.scale(-1, 1);
      // Sombra
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(0, sz * 0.45, sz * 0.9, sz * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      // Bestia de carga + alforjas
      ctx.fillStyle = '#24160E'; ctx.fillRect(-sz * 0.55, -sz * 0.15, sz * 0.95, sz * 0.55);
      ctx.fillStyle = '#8A5B36'; ctx.fillRect(-sz * 0.50, -sz * 0.10, sz * 0.85, sz * 0.45);
      ctx.fillStyle = '#C89B4E'; ctx.fillRect(-sz * 0.35, -sz * 0.28, sz * 0.45, sz * 0.32);
      // Guía mercader delante
      ctx.fillStyle = '#24160E'; ctx.fillRect(sz * 0.45, -sz * 0.45, sz * 0.36, sz * 0.82);
      ctx.fillStyle = '#366090'; ctx.fillRect(sz * 0.49, -sz * 0.20, sz * 0.28, sz * 0.52);
      ctx.fillStyle = '#E0B286'; ctx.fillRect(sz * 0.50, -sz * 0.40, sz * 0.26, sz * 0.20);
      ctx.restore();
    }
    ctx.restore();
  }

  return {
    init,
    update,
    draw,
    getRoutinePhase,
    recordEvent,
    recentRumors: () => rumors.slice(0, 8),
    caravans,
    fireflies
  };
}
