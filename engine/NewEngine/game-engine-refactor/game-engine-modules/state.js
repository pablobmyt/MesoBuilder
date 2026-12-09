// Extraido automaticamente: revisar antes de integrar.
export function setWorldLoading(active) {
  try {
    document.body.classList.toggle('meso-world-loading', !!active);
    window._mesoWorldLoading = !!active;
    if (active) window._hudVisible = false;
  } catch (e) {}
}

export function updateLivestockState(ent, now) {
  const current = ent._livestockState || 'idle';
  if (ent.moveTarget) {
    const remaining = Math.hypot(ent.moveTarget.x - ent.x, ent.moveTarget.y - ent.y);
    return ent._released && remaining > 2.4 ? 'run' : 'walk';
  }
  if (!ent._livestockState) {
    ent._livestockState = 'idle';
    ent._livestockStateStartedAt = now;
    ent._livestockStateUntil = now + 1800 + Math.random() * 3000;
    return 'idle';
  }
  if (now < (ent._livestockStateUntil || 0)) return current;

  let next = 'idle';
  if (current === 'sleep') {
    next = 'wake';
  } else {
    const roll = Math.random();
    if (roll < 0.28) next = 'eat';
    else if (roll < 0.46) next = 'sniff';
    else if (roll < 0.57) next = 'wallow';
    else if (roll < 0.67) next = 'sleep';
    else next = 'idle';
  }

  ent._livestockState = next;
  ent._livestockStateStartedAt = now;
  const durations = { idle: 4500, eat: 7200, sniff: 4300, wallow: 800, sleep: 8500, wake: 1000 };
  const duration = durations[next] || 3000;
  ent._livestockStateUntil = now + duration * (0.8 + Math.random() * 0.4);
  return next;
}

export function unwrapSavedAppState(data) {
  try {
    if (!data || typeof data !== 'object') return null;
    if (data.appState && typeof data.appState === 'object') return { ...data, ...data.appState };
    return data;
  } catch (e) {
    return null;
  }
}

export function horseStateFor(ent, now) {
  try {
    if (ent && ent._act && ent._act.until > now) return ent._act.state;
    if (ent && ent.moveTarget) {
      const sp = Number(ent._speedNow) || 0;
      return sp > 2.2 ? 'gallop' : (sp > 1.2 ? 'trot' : 'walk');
    }
    return 'idle';
  } catch (e) { return 'idle'; }
}
