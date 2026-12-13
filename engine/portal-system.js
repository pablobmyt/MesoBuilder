const PORTAL_MISSION_MAP = {
  mesopotamia: [
    {
      missionId: 'story_ch1',
      constellationId: 'mulmul',
      reference: 'Busca siete luces apretadas al sureste del eje central. La tablilla estelar de Enlil-Ama las llama «el rejo del toro».'
    },
    {
      missionId: 'story_ch2',
      constellationId: 'guanna',
      reference: 'En el sector norte-oriental encontrarás una V abierta: el ojo más brillante pertenece al Toro del Cielo.'
    }
  ],
  medieval: [
    {
      missionId: 'story_ch1',
      constellationId: 'urgula',
      reference: 'La carta del scriptorium señala al gran león celeste en el cuadrante central: su corazón brilla sobre el horizonte.'
    },
    {
      missionId: 'story_ch2',
      constellationId: 'absin',
      reference: 'Sigue la espiga dorada que el Inquisidor intentó ocultar en la bóveda oriental.'
    }
  ],
  urss: [
    {
      missionId: 'story_ch1',
      constellationId: 'sipazianna',
      reference: 'Coordenadas geomagnéticas de Novozarya: tres puntos alineados en el cuadrante sur (el cinturón del Pastor).'
    },
    {
      missionId: 'story_ch2',
      constellationId: 'sugi',
      reference: 'Localiza el arco curvo al oeste del eje celeste; coincide con la tablilla enterrada bajo la presa.'
    }
  ]
};

function nextEpochFor(epoch) {
  if (epoch === 'mesopotamia') return 'medieval';
  if (epoch === 'medieval') return 'urss';
  return 'climax';
}

function epochPortalLabel(epoch) {
  if (epoch === 'medieval') return 'la España Medieval (siglo XIII)';
  if (epoch === 'urss') return 'Novozarya (URSS, 1926)';
  if (epoch === 'climax') return 'la Convergencia del Melammu';
  return 'Mesopotamia';
}

const IMAGE_URL = 'data/sheets/Portal%20Isometrico.gif';

function copy(value) {
  try { return JSON.parse(JSON.stringify(value)); } catch (e) { return value; }
}

export function createTimePortalSystem(deps = {}) {
  const notify = typeof deps.notify === 'function' ? deps.notify : () => {};
  const log = typeof deps.log === 'function' ? deps.log : () => {};
  const save = typeof deps.save === 'function' ? deps.save : () => {};
  const getEpoch = typeof deps.getEpoch === 'function' ? deps.getEpoch : () => 'mesopotamia';
  const isStoryMode = typeof deps.isStoryMode === 'function' ? deps.isStoryMode : () => false;
  const onCross = typeof deps.onCross === 'function' ? deps.onCross : () => {};
  const onCrystalCreated = typeof deps.onCrystalCreated === 'function' ? deps.onCrystalCreated : () => {};
  const onCrystalInserted = typeof deps.onCrystalInserted === 'function' ? deps.onCrystalInserted : () => {};
  const drawAvatar = typeof deps.drawAvatar === 'function' ? deps.drawAvatar : () => {};
  const playSound = typeof deps.playSound === 'function' ? deps.playSound : () => {};

  const image = new Image();
  image.decoding = 'async';
  image.alt = '';
  image.setAttribute('aria-hidden', 'true');
  image.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;z-index:-1';
  image.src = IMAGE_URL;
  document.body.appendChild(image);
  const keys = new Set();

  const state = {
    cycleEpoch: getEpoch(),
    unlocked: [],
    registered: [],
    crystalReady: false,
    crystalTaken: false,
    crystalInserted: false,
    traversals: 0,
    journey: null
  };

  function cycleEntries(epoch = getEpoch()) {
    return PORTAL_MISSION_MAP[epoch] || [];
  }

  function currentEntries() {
    if (state.cycleEpoch !== getEpoch()) state.cycleEpoch = getEpoch();
    return cycleEntries(state.cycleEpoch);
  }

  function entryForConstellation(id) {
    return currentEntries().find(entry => entry.constellationId === id) || null;
  }

  function activeReference() {
    return currentEntries().find(entry =>
      state.unlocked.includes(entry.constellationId) &&
      !state.registered.includes(entry.constellationId)
    ) || null;
  }

  function completedCount() {
    return currentEntries().filter(entry => state.registered.includes(entry.constellationId)).length;
  }

  function allResolved() {
    const entries = currentEntries();
    return entries.length > 0 && entries.every(entry => state.registered.includes(entry.constellationId));
  }

  function refreshCrystal() {
    const ready = allResolved();
    if (ready && !state.crystalReady) {
      state.crystalReady = true;
      state.crystalTaken = true;
      notify('El observatorio ha condensado un cristal del tiempo. Pulsa E junto a la cúpula para ascender al portal.');
      log('Cristal del tiempo creado: todas las constelaciones del ciclo han sido registradas.');
      playSound('missionComplete');
      onCrystalCreated();
      save();
    }
  }

  function unlockMission(missionId) {
    if (!isStoryMode()) return false;
    const entry = currentEntries().find(item => item.missionId === missionId);
    if (!entry || state.unlocked.includes(entry.constellationId)) return false;
    state.unlocked.push(entry.constellationId);
    notify('Misión completada · nueva referencia celeste: visita el observatorio y encuentra la figura indicada.');
    log(`Referencia astronómica obtenida para ${missionId}: ${entry.reference}`);
    save();
    return true;
  }

  function canRegisterConstellation(id) {
    if (!isStoryMode()) return true;
    return state.unlocked.includes(id) && !state.registered.includes(id);
  }

  function registerConstellation(id) {
    if (!canRegisterConstellation(id)) return false;
    state.registered.push(id);
    const entry = entryForConstellation(id);
    if (entry) log(`Constelación ligada al camino del portal: ${entry.constellationId}.`);
    refreshCrystal();
    if (!state.crystalReady) {
      const remaining = currentEntries().filter(item => !state.registered.includes(item.constellationId)).length;
      notify(`Constelación confirmada. Faltan ${remaining} referencia${remaining === 1 ? '' : 's'} para formar el cristal.`);
    }
    save();
    return true;
  }

  function claimCrystal() {
    if (!state.crystalReady || state.crystalTaken) return false;
    state.crystalTaken = true;
    notify('Cristal del tiempo guardado. Pulsa E junto al observatorio para ascender al portal.');
    log('Cristal del tiempo recogido del observatorio.');
    save();
    return true;
  }

  function canAscend() {
    return !!(isStoryMode() && state.crystalReady && state.crystalTaken && !state.crystalInserted && !state.journey);
  }

  function prepareCrystalDemo() {
    if (!isStoryMode()) return false;
    const entries = currentEntries();
    state.unlocked = entries.map(entry => entry.constellationId);
    state.registered = entries.map(entry => entry.constellationId);
    state.crystalReady = true;
    state.crystalTaken = true;
    state.crystalInserted = false;
    state.journey = null;
    onCrystalCreated();
    notify('DEV · cristal del tiempo obtenido. La prueba comienza en la ascensión.');
    save();
    return beginJourney();
  }

  function beginJourney() {
    if (!canAscend()) return false;
    state.journey = {
      phase: 'ascending',
      startedAt: performance.now(),
      phaseAt: performance.now(),
      x: 0.5,
      y: 0.78,
      bob: 0,
      crossingsStarted: false
    };
    keys.clear();
    document.body.classList.add('time-portal-active');
    notify('Te elevas fuera del mapa. Sigue las plataformas hasta el portal.');
    playSound('levelUp');
    save();
    return true;
  }

  function cancelJourney() {
    if (!state.journey || state.journey.phase !== 'roam') return false;
    state.journey = null;
    keys.clear();
    document.body.classList.remove('time-portal-active');
    notify('Regresas al mundo con el cristal intacto.');
    save();
    return true;
  }

  function insertCrystal() {
    const journey = state.journey;
    if (!journey || journey.phase !== 'roam') return false;
    const distance = Math.hypot(journey.x - 0.5, journey.y - 0.25);
    if (distance > 0.17) {
      notify('Acércate al portal para insertar el cristal.');
      return false;
    }
    state.crystalInserted = true;
    journey.phase = 'activating';
    journey.phaseAt = performance.now();
    const dest = nextEpochFor(state.cycleEpoch);
    const destLabel = epochPortalLabel(dest);
    log(`El cristal del tiempo entra en el portal. Destino: ${destLabel}.`);
    onCrystalInserted();
    notify(`El portal se activa. ${destLabel} aparece al otro lado.`);
    playSound('levelUp');
    save();
    return true;
  }

  function handleKey(event, down) {
    if (!state.journey) return false;
    const code = String(event && event.code || '');
    if (down) {
      if (code === 'KeyE' && state.journey.phase === 'roam') {
        insertCrystal();
      } else if (code === 'Escape' && state.journey.phase === 'roam') {
        cancelJourney();
      } else if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        keys.add(code);
      }
    } else {
      keys.delete(code);
    }
    event.preventDefault();
    return true;
  }

  function update(now, dt) {
    const journey = state.journey;
    if (!journey) {
      document.body.classList.remove('time-portal-active');
      return;
    }
    document.body.classList.add('time-portal-active');
    if (journey.phase === 'ascending' && now - journey.phaseAt >= 2400) {
      journey.phase = 'roam';
      journey.phaseAt = now;
    }
    if (journey.phase === 'roam') {
      let dx = 0, dy = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx--;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx++;
      if (keys.has('KeyW') || keys.has('ArrowUp')) dy--;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dy++;
      const len = Math.hypot(dx, dy) || 1;
      journey.x = Math.max(0.14, Math.min(0.86, journey.x + dx / len * dt * 0.30));
      journey.y = Math.max(0.18, Math.min(0.82, journey.y + dy / len * dt * 0.30));
      journey.bob += dt * 3.4;
    }
    if (journey.phase === 'activating' && now - journey.phaseAt >= 2800) {
      journey.phase = 'crossing';
      journey.phaseAt = now;
    }
    if (journey.phase === 'crossing' && !journey.crossingsStarted && now - journey.phaseAt >= 900) {
      journey.crossingsStarted = true;
      const destination = nextEpochFor(state.cycleEpoch);
      Promise.resolve(onCross(destination)).then(() => {
        state.traversals++;
        if (destination !== 'climax') {
          state.cycleEpoch = destination;
          state.unlocked = [];
          state.registered = [];
          state.crystalReady = false;
          state.crystalTaken = false;
        }
        state.crystalInserted = false;
        state.journey = null;
        keys.clear();
        document.body.classList.remove('time-portal-active');
        save();
      }).catch(() => {
        state.crystalInserted = false;
        if (state.journey) {
          state.journey.phase = 'roam';
          state.journey.crossingsStarted = false;
          state.journey.phaseAt = performance.now();
        }
        notify('No fue posible estabilizar el portal. El cristal sigue contigo.');
        save();
      });
    }
  }

  function drawPlatform(ctx, x, y, w, h, alpha, shift) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y + Math.sin(shift) * 4);
    ctx.fillStyle = 'rgba(35,45,72,0.82)';
    ctx.strokeStyle = 'rgba(130,190,255,0.34)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.5);
    ctx.lineTo(w, 0);
    ctx.lineTo(0, h * 0.5);
    ctx.lineTo(-w, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(170,225,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.8, 0);
    ctx.lineTo(0, h * 0.36);
    ctx.lineTo(w * 0.8, 0);
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, W, H, now) {
    const journey = state.journey;
    if (!journey) return;
    const t = now * 0.001;
    const ascent = journey.phase === 'ascending'
      ? Math.min(1, (now - journey.phaseAt) / 2400)
      : 1;
    ctx.save();
    ctx.fillStyle = '#03040b';
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.34, 20, W * 0.5, H * 0.34, Math.max(W, H) * 0.7);
    glow.addColorStop(0, 'rgba(45,110,180,0.24)');
    glow.addColorStop(0.55, 'rgba(18,30,70,0.12)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 75; i++) {
      const x = ((i * 193.37) % W);
      const y = ((i * 79.91 + Math.sin(t * 0.25 + i) * 18) % H);
      ctx.fillStyle = `rgba(150,210,255,${0.08 + (i % 5) * 0.025})`;
      ctx.fillRect(x, y, i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1);
    }

    ctx.globalAlpha = ascent;
    const platformY = H * 0.72;
    drawPlatform(ctx, W * 0.5, platformY, Math.min(W * 0.3, 220), 76, 1, t);
    drawPlatform(ctx, W * 0.36, H * 0.58, Math.min(W * 0.14, 105), 36, 0.68, t + 1.8);
    drawPlatform(ctx, W * 0.63, H * 0.45, Math.min(W * 0.13, 96), 34, 0.68, t + 4.2);
    drawPlatform(ctx, W * 0.5, H * 0.34, Math.min(W * 0.18, 135), 45, 0.85, t + 2.5);

    const portalX = W * 0.5;
    const portalY = H * 0.245;
    const active = journey.phase === 'activating' || journey.phase === 'crossing';
    const pulse = 0.5 + Math.sin(t * 5) * 0.18;
    if (active) {
      const aura = ctx.createRadialGradient(portalX, portalY, 18, portalX, portalY, 190);
      aura.addColorStop(0, `rgba(55,170,255,${0.35 + pulse * 0.25})`);
      aura.addColorStop(0.55, `rgba(25,110,255,${0.16 + pulse * 0.10})`);
      aura.addColorStop(1, 'rgba(20,80,255,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(portalX - 210, portalY - 210, 420, 420);
    }
    const imageWidth = Math.min(190, W * 0.27);
    const imageHeight = imageWidth * 1.25;
    if (image.complete && image.naturalWidth) {
      ctx.globalAlpha = active ? 1 : 0.82;
      ctx.drawImage(image, portalX - imageWidth / 2, portalY - imageHeight / 2, imageWidth, imageHeight);
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = active ? '#62CFFF' : '#8B6914';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(portalX, portalY, 62, 88, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const px = W * journey.x;
    const py = H * (journey.y + (journey.phase === 'ascending' ? (1 - ascent) * 0.22 : 0)) +
      Math.sin(journey.bob || 0) * 4;
    drawAvatar(ctx, px, py, Math.max(1, Math.min(W, H) / 420), journey.phase);

    if (journey.phase === 'ascending') {
      ctx.fillStyle = 'rgba(220,235,255,0.9)';
      ctx.font = '600 17px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ASCENSIÓN · EL SUELO SE DESHACE BAJO TUS PIES', W * 0.5, H - 48);
    } else if (journey.phase === 'roam') {
      ctx.fillStyle = 'rgba(220,235,255,0.82)';
      ctx.font = '12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WASD/flechas: levitar  ·  E: insertar el cristal  ·  Esc: regresar', W * 0.5, H - 24);
      if (Math.hypot(journey.x - 0.5, journey.y - 0.25) <= 0.17) {
        ctx.font = '700 16px "Segoe UI", sans-serif';
        ctx.fillStyle = '#BFEAFF';
        ctx.fillText('PULSA E · INSERTAR CRISTAL DEL TIEMPO', W * 0.5, H - 52);
      }
    } else {
      const phaseText = journey.phase === 'activating' ? 'SINCRONIZANDO EL PORTAL' : 'CRUZANDO HACIA NOVOZARYA';
      ctx.fillStyle = 'rgba(215,240,255,0.94)';
      ctx.font = '700 18px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(phaseText, W * 0.5, H - 42);
    }
    ctx.restore();
  }

  function restore(data) {
    if (!data || typeof data !== 'object') return false;
    if (typeof data.cycleEpoch === 'string') state.cycleEpoch = data.cycleEpoch;
    state.unlocked = Array.isArray(data.unlocked) ? data.unlocked.map(String) : [];
    state.registered = Array.isArray(data.registered) ? data.registered.map(String) : [];
    state.crystalReady = !!data.crystalReady;
    state.crystalTaken = !!data.crystalTaken || state.crystalReady;
    state.crystalInserted = !!data.crystalInserted;
    state.traversals = Number(data.traversals) || 0;
    state.journey = null;
    document.body.classList.remove('time-portal-active');
    return true;
  }

  function status() {
    const entries = currentEntries();
    return {
      epoch: state.cycleEpoch,
      required: entries.map(entry => entry.constellationId),
      unlocked: state.unlocked.slice(),
      registered: state.registered.slice(),
      progress: completedCount() + '/' + entries.length,
      crystalReady: state.crystalReady,
      crystalTaken: state.crystalTaken,
      crystalInserted: state.crystalInserted,
      traversals: state.traversals,
      journey: state.journey ? state.journey.phase : null,
      position: state.journey ? { x: +state.journey.x.toFixed(3), y: +state.journey.y.toFixed(3) } : null,
      reference: activeReference() ? copy(activeReference()) : null
    };
  }

  return {
    unlockMission,
    canRegisterConstellation,
    registerConstellation,
    claimCrystal,
    canAscend,
    prepareCrystalDemo,
    beginJourney,
    cancelJourney,
    insertCrystal,
    handleKey,
    update,
    draw,
    restore,
    serialize: () => copy({ ...state, journey: null }),
    status,
    isActive: () => !!state.journey,
    activeReference,
    currentEntries,
    constants: { imageUrl: IMAGE_URL, missionMap: copy(PORTAL_MISSION_MAP) }
  };
}
