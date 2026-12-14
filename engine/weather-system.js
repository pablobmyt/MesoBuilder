const WEATHER_STATES = {
  clear: {
    label: 'Despejado', min: 70, max: 135, cloud: 0.02, fog: 0, rain: 0,
    wind: 0.16, wetRate: -0.012, light: 1
  },
  cloudy: {
    label: 'Nublado', min: 55, max: 110, cloud: 0.68, fog: 0.04, rain: 0,
    wind: 0.28, wetRate: -0.007, light: 0.78
  },
  fog: {
    label: 'Niebla', min: 45, max: 85, cloud: 0.46, fog: 0.72, rain: 0.02,
    wind: 0.08, wetRate: 0.001, light: 0.84
  },
  drizzle: {
    label: 'Llovizna', min: 45, max: 90, cloud: 0.78, fog: 0.16, rain: 0.34,
    wind: 0.34, wetRate: 0.012, light: 0.68
  },
  rain: {
    label: 'Lluvia', min: 55, max: 105, cloud: 0.94, fog: 0.08, rain: 0.72,
    wind: 0.55, wetRate: 0.028, light: 0.52
  },
  storm: {
    label: 'Tormenta', min: 35, max: 75, cloud: 1, fog: 0.2, rain: 1,
    wind: 0.92, wetRate: 0.044, light: 0.37
  }
};

const NEXT_WEIGHTS = {
  clear: [['clear', 0.12], ['cloudy', 0.56], ['fog', 0.20], ['drizzle', 0.12]],
  cloudy: [['clear', 0.28], ['cloudy', 0.10], ['fog', 0.17], ['drizzle', 0.31], ['rain', 0.14]],
  fog: [['clear', 0.25], ['cloudy', 0.38], ['drizzle', 0.37]],
  drizzle: [['cloudy', 0.26], ['fog', 0.10], ['rain', 0.49], ['clear', 0.15]],
  rain: [['drizzle', 0.20], ['cloudy', 0.27], ['rain', 0.12], ['storm', 0.41]],
  storm: [['rain', 0.58], ['cloudy', 0.28], ['clear', 0.14]]
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function weightedState(current) {
  const options = NEXT_WEIGHTS[current] || NEXT_WEIGHTS.clear;
  let pick = Math.random();
  for (const [id, weight] of options) {
    pick -= weight;
    if (pick <= 0) return id;
  }
  return options[options.length - 1][0];
}

export function createWeatherSystem(options = {}) {
  const random = options.random || Math.random;
  const state = {
    id: 'clear',
    label: WEATHER_STATES.clear.label,
    remaining: 70,
    elapsed: 0,
    wetness: 0,
    riverLevel: 0,
    cloud: 0.02,
    fog: 0,
    rain: 0,
    wind: 0.16,
    light: 1
  };
  let target = WEATHER_STATES.clear;
  let sampleTimer = 0;
  let rainSoundTimer = 0;
  let lightningTimer = 8 + random() * 16;
  let lightningFlash = 0;
  let particleBudget = 0;
  let initialized = false;
  const puddles = new Map();
  const drops = [];

  function setState(id, duration, announce = true) {
    const nextId = WEATHER_STATES[id] ? id : 'clear';
    const next = WEATHER_STATES[nextId];
    state.id = nextId;
    state.label = next.label;
    state.remaining = Number.isFinite(duration)
      ? Math.max(8, duration)
      : next.min + random() * (next.max - next.min);
    target = next;
    lightningTimer = 4 + random() * 14;
    if (announce && options.onStateChange) options.onStateChange({ id: nextId, label: next.label });
  }

  function serialized() {
    return {
      id: state.id,
      remaining: state.remaining,
      elapsed: state.elapsed,
      wetness: state.wetness,
      riverLevel: state.riverLevel,
      cloud: state.cloud,
      fog: state.fog,
      rain: state.rain,
      wind: state.wind,
      light: state.light,
      puddles: Array.from(puddles.values()).slice(-90)
    };
  }

  function restore(data) {
    if (!data || typeof data !== 'object') return false;
    setState(data.id, Number(data.remaining), false);
    for (const key of ['elapsed', 'wetness', 'riverLevel', 'cloud', 'fog', 'rain', 'wind', 'light']) {
      if (Number.isFinite(Number(data[key]))) state[key] = Number(data[key]);
    }
    state.wetness = clamp(state.wetness, 0, 1);
    state.riverLevel = clamp(state.riverLevel, 0, 1);
    puddles.clear();
    if (Array.isArray(data.puddles)) {
      for (const puddle of data.puddles) {
        if (!puddle || !Number.isFinite(puddle.c) || !Number.isFinite(puddle.r)) continue;
        puddles.set(`${puddle.c},${puddle.r}`, {
          c: puddle.c, r: puddle.r, amount: clamp(Number(puddle.amount) || 0.2, 0.05, 1),
          seed: Number(puddle.seed) || random()
        });
      }
    }
    initialized = true;
    return true;
  }

  function updatePuddles(dt, maxPuddles, canHoldPuddle, sampleCell) {
    if (!puddles.size && state.wetness < 0.08) return;
    sampleTimer -= dt;
    if (sampleTimer <= 0 && state.rain > 0.05 && puddles.size < maxPuddles) {
      sampleTimer = 0.45 + random() * 0.45;
      const samples = state.id === 'storm' ? 5 : 3;
      for (let i = 0; i < samples && puddles.size < maxPuddles; i++) {
        const cell = sampleCell && sampleCell();
        if (!cell || !canHoldPuddle || !canHoldPuddle(cell.c, cell.r)) continue;
        const key = `${cell.c},${cell.r}`;
        const puddle = puddles.get(key);
        if (puddle) puddle.amount = clamp(puddle.amount + dt * 0.9 + state.rain * 0.12, 0.05, 1);
        else puddles.set(key, { c: cell.c, r: cell.r, amount: 0.12 + state.rain * 0.22, seed: random() });
      }
    }
    for (const [key, puddle] of puddles) {
      if (state.rain <= 0.02) puddle.amount -= dt * (0.012 + state.light * 0.004);
      if (puddle.amount <= 0.02) puddles.delete(key);
      else puddle.amount = clamp(puddle.amount, 0.05, 1);
    }
  }

  function update(dt, context = {}) {
    const elapsed = Math.max(0, Number(dt) || 0);
    if (!initialized) {
      initialized = true;
      setState(weightedState('cloudy'), undefined, false);
    }
    state.elapsed += elapsed;
    state.remaining -= elapsed;
    if (state.remaining <= 0) setState(weightedState(state.id));
    const smoothing = 1 - Math.exp(-elapsed / 4.5);
    for (const key of ['cloud', 'fog', 'rain', 'wind', 'light']) {
      state[key] += (target[key] - state[key]) * smoothing;
    }
    state.wetness = clamp(state.wetness + target.wetRate * elapsed, 0, 1);
    const riverTarget = Math.max(0, (state.wetness - 0.34) / 0.66);
    state.riverLevel += (riverTarget - state.riverLevel) * (1 - Math.exp(-elapsed / 12));
    state.riverLevel = clamp(state.riverLevel, 0, 1);

    updatePuddles(
      elapsed,
      context.maxPuddles || 72,
      context.canHoldPuddle,
      context.sampleCell
    );

    rainSoundTimer -= elapsed;
    if (state.rain > 0.15 && rainSoundTimer <= 0) {
      rainSoundTimer = 3.2 - state.rain * 1.3;
      if (options.onRainSound) options.onRainSound(state.rain);
    }
    lightningFlash = Math.max(0, lightningFlash - elapsed * 4.5);
    lightningTimer -= elapsed;
    if (state.id === 'storm' && lightningTimer <= 0) {
      lightningTimer = 10 + random() * 24;
      lightningFlash = 1;
      if (options.onLightning) options.onLightning();
    }
    return state;
  }

  function ensureDrops(W, H) {
    particleBudget = Math.round(clamp((W * H) / 6500, 55, 260));
    if (state.rain <= 0.01) return;
    const wanted = Math.round(particleBudget * state.rain);
    while (drops.length < wanted) {
      drops.push({
        x: random() * (W + 100) - 50,
        y: random() * H,
        speed: 420 + random() * 460,
        length: 9 + random() * 14,
        alpha: 0.25 + random() * 0.38
      });
    }
    if (drops.length > wanted) drops.length = wanted;
  }

  // Contorno orgánico e irregular de charco (siempre horizontal sobre el plano del suelo)
  function traceOrganicPuddle(path, cx, cy, rx, ry, seed, extraScale = 1) {
    const pts = 14;
    const p1 = seed * 17.3;
    const p2 = seed * 31.7 + 1.4;
    const p3 = seed * 47.1 + 2.8;
    const coords = [];
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const lobe = 1
        + Math.sin(a * 2 + p1) * 0.16
        + Math.cos(a * 3 + p2) * 0.14
        + Math.sin(a * 5 + p3) * 0.08;
      coords.push([
        cx + Math.cos(a) * rx * lobe * extraScale,
        cy + Math.sin(a) * ry * lobe * extraScale
      ]);
    }
    const last = coords[pts - 1];
    const first = coords[0];
    path.moveTo((last[0] + first[0]) * 0.5, (last[1] + first[1]) * 0.5);
    for (let i = 0; i < pts; i++) {
      const cur = coords[i];
      const nxt = coords[(i + 1) % pts];
      path.quadraticCurveTo(cur[0], cur[1], (cur[0] + nxt[0]) * 0.5, (cur[1] + nxt[1]) * 0.5);
    }
    path.closePath();
  }

  function drawGround(ctx, W, H, worldToScreen, tileSize, iso) {
    // Los charcos solo aparecen cuando llueve o ha llovido recientemente (suelo húmedo)
    if (!puddles.size || (state.rain <= 0.02 && state.wetness <= 0.08)) return;
    const wetAlpha = Math.max(0, Math.min(1, state.rain > 0.02 ? 1 : (state.wetness - 0.08) / 0.35));
    if (wetAlpha <= 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    const rimPath = new Path2D();
    const fillPath = new Path2D();
    const glintPath = new Path2D();
    const ripples = [];
    let drawn = 0;
    for (const puddle of puddles.values()) {
      if (drawn >= 80) break;
      const point = worldToScreen(puddle.c + 0.5, puddle.r + 0.65);
      const size = tileSize * (0.28 + puddle.amount * 0.34);
      if (point.x < -size * 1.4 || point.x > W + size * 1.4 || point.y < -size * 1.4 || point.y > H + size * 1.4) continue;
      const centerY = point.y + (iso ? tileSize * 0.05 : 0);
      const rx = size * (1.12 + (puddle.seed % 0.25));
      const ry = rx * (iso ? 0.44 : 0.40);
      traceOrganicPuddle(rimPath, point.x, centerY, rx, ry, puddle.seed, 1.13);
      traceOrganicPuddle(fillPath, point.x, centerY, rx, ry, puddle.seed, 1.0);
      traceOrganicPuddle(glintPath, point.x - rx * 0.16, centerY - ry * 0.16, rx * 0.48, ry * 0.34, puddle.seed + 0.3, 1.0);
      if (state.rain > 0.08) {
        const rp = (state.elapsed * 0.9 + puddle.seed * 7) % 1;
        ripples.push([point.x + Math.sin(puddle.seed * 29) * rx * 0.22, centerY, rx * (0.1 + rp * 0.38), ry * (0.1 + rp * 0.38), 1 - rp]);
      }
      drawn++;
    }
    // 1. Borde de barro húmedo suave
    ctx.globalAlpha = 0.26 * wetAlpha;
    ctx.fillStyle = '#3B2F22';
    ctx.fill(rimPath);
    // 2. Agua del charco
    ctx.globalAlpha = 0.48 * wetAlpha;
    ctx.fillStyle = '#366176';
    ctx.fill(fillPath);
    // 3. Reflejo sutil del cielo
    ctx.globalAlpha = 0.18 * wetAlpha;
    ctx.fillStyle = '#B8DCEB';
    ctx.fill(glintPath);
    // 4. Borde húmedo brillante muy fino
    ctx.globalAlpha = 0.22 * wetAlpha;
    ctx.strokeStyle = '#9BC8D8';
    ctx.lineWidth = Math.max(0.8, tileSize * 0.02);
    ctx.stroke(fillPath);
    // 5. Ondas de gotas mientras llueve
    if (ripples.length) {
      ctx.lineWidth = Math.max(0.8, tileSize * 0.022);
      ctx.strokeStyle = '#D6EEF8';
      for (let i = 0; i < ripples.length; i++) {
        const [rx0, ry0, rrx, rry, ra] = ripples[i];
        ctx.globalAlpha = ra * 0.36 * wetAlpha;
        ctx.beginPath();
        ctx.ellipse(rx0, ry0, rrx, rry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawOverlay(ctx, W, H, dt) {
    if (state.cloud > 0.2) {
      ctx.save();
      ctx.fillStyle = `rgba(34,45,57,${(state.cloud * 0.08 + state.rain * 0.1).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (state.fog > 0.01) {
      ctx.save();
      const gradient = ctx.createLinearGradient(0, 0, 0, H);
      gradient.addColorStop(0, `rgba(210,218,221,${state.fog * 0.16})`);
      gradient.addColorStop(0.55, `rgba(190,202,207,${state.fog * 0.34})`);
      gradient.addColorStop(1, `rgba(205,211,213,${state.fog * 0.42})`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, W, H);
      const drift = Math.sin(state.elapsed * 0.06) * W * 0.08;
      ctx.globalAlpha = state.fog * 0.12;
      ctx.fillStyle = '#eef1ed';
      ctx.beginPath();
      ctx.ellipse(W * 0.22 + drift, H * 0.68, W * 0.5, H * 0.18, 0, 0, Math.PI * 2);
      ctx.ellipse(W * 0.76 - drift, H * 0.42, W * 0.46, H * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (state.rain > 0.01) {
      ensureDrops(W, H);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineWidth = 1;
      ctx.strokeStyle = state.id === 'storm' ? '#b8d4e4' : '#c8e2ef';
      ctx.globalAlpha = 0.38 * state.rain;
      ctx.beginPath();
      for (const drop of drops) {
        drop.y += drop.speed * dt;
        drop.x -= drop.speed * dt * (0.15 + state.wind * 0.12);
        if (drop.y > H + drop.length) {
          drop.y = -drop.length;
          drop.x = random() * (W + 120) - 30;
        }
        if (drop.x < -40) drop.x = W + 40;
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x + drop.length * (0.18 + state.wind * 0.09), drop.y - drop.length);
      }
      ctx.stroke();
      ctx.restore();
    } else if (drops.length) {
      drops.length = 0;
    }
    if (lightningFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(225,235,255,${Math.min(0.72, lightningFlash * 0.72)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  return {
    update,
    drawGround,
    drawOverlay,
    serialize: serialized,
    restore,
    force: (id, duration) => { setState(id, duration); return serialized(); },
    triggerFlash: () => { lightningFlash = 1; lightningTimer = 10 + random() * 24; },
    setWetness: value => { state.wetness = clamp(Number(value) || 0, 0, 1); },
    wetness: () => state.wetness,
    state: () => ({ ...state, puddles: puddles.size }),
    states: Object.keys(WEATHER_STATES)
  };
}
