// engine/ambient-audio.js — Fase 4: Audio posicional Web Audio + atmósfera (sombras de nubes y viento/arena)
// Sin archivos externos: síntesis ligera y respetuosa que se activa con el primer gesto del usuario.

export function createAmbientAudio() {
  let ac = null;
  let master = null;
  let riverGain = null;
  let rainGain = null;
  let enabled = false;
  let muted = false;
  const clouds = [];
  const motes = [];

  for (let i = 0; i < 6; i++) {
    clouds.push({ x: Math.random(), y: Math.random(), r: 0.14 + Math.random() * 0.16, speed: 0.008 + Math.random() * 0.009 });
  }
  for (let i = 0; i < 28; i++) {
    motes.push({ x: Math.random(), y: Math.random(), speed: 0.04 + Math.random() * 0.07, sz: 1 + Math.random() * 1.8 });
  }

  function makeNoiseBuffer(ctx) {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (last + 0.02 * white) / 1.02;
      last = data[i];
      data[i] *= 2.4;
    }
    return buf;
  }

  function unlock() {
    if (enabled || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ac = new AudioCtx();
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.25;
      master.connect(ac.destination);

      const noiseBuf = makeNoiseBuffer(ac);

      // Murmullo del río (filtro paso banda suave)
      const rSrc = ac.createBufferSource();
      rSrc.buffer = noiseBuf;
      rSrc.loop = true;
      const rFilter = ac.createBiquadFilter();
      rFilter.type = 'bandpass';
      rFilter.frequency.value = 340;
      rFilter.Q.value = 0.7;
      riverGain = ac.createGain();
      riverGain.gain.value = 0;
      rSrc.connect(rFilter);
      rFilter.connect(riverGain);
      riverGain.connect(master);
      rSrc.start();

      // Lluvia (filtro paso alto suave)
      const rainSrc = ac.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ac.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 950;
      rainGain = ac.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();

      enabled = true;
    } catch (e) {
      enabled = false;
    }
  }

  function updateAmbient(riverProximity01, rain01) {
    if (!enabled || !ac || !riverGain || !rainGain) return;
    const t = ac.currentTime;
    const rTarget = Math.max(0, Math.min(1, riverProximity01 || 0)) * 0.45;
    const rainTarget = Math.max(0, Math.min(1, rain01 || 0)) * 0.35;
    riverGain.gain.setTargetAtTime(rTarget, t, 0.25);
    rainGain.gain.setTargetAtTime(rainTarget, t, 0.3);
  }

  function playSplash() {
    if (!enabled || !ac || !master || muted) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      const t = ac.currentTime;
      osc.frequency.setValueAtTime(280, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.16);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + 0.2);
    } catch (e) {}
  }

  function playThunder() {
    if (!enabled || !ac || !master || muted) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sawtooth';
      const t = ac.currentTime;
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 110;
      osc.frequency.setValueAtTime(64, t);
      osc.frequency.exponentialRampToValueAtTime(32, t + 1.2);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.28, t + 0.15);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
      osc.connect(lp); lp.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + 1.5);
    } catch (e) {}
  }

  function drawAtmosphere(ctx, W, H, dtSec, opts = {}) {
    if (!ctx || W <= 0 || H <= 0) return;
    const dt = Math.min(0.1, Math.max(0.001, dtSec || 0.016));
    const isRain = !!opts.raining;
    const wind = Math.max(0.15, Number(opts.wind || 0.4));

    ctx.save();
    // 1. Sombras suaves de nubes desplazándose sobre el mundo
    for (const c of clouds) {
      c.x = (c.x + c.speed * wind * dt) % 1.3;
      const cx = (c.x - 0.15) * W;
      const cy = c.y * H;
      const rx = c.r * W;
      const ry = rx * 0.48;
      ctx.fillStyle = isRain ? 'rgba(18, 24, 34, 0.07)' : 'rgba(28, 22, 14, 0.045)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Motas de arena / viento en días secos
    if (!isRain) {
      ctx.fillStyle = 'rgba(242, 224, 184, 0.28)';
      for (const m of motes) {
        m.x = (m.x + m.speed * wind * dt) % 1;
        m.y = (m.y + 0.01 * dt) % 1;
        ctx.fillRect(Math.round(m.x * W), Math.round(m.y * H), Math.ceil(m.sz * 2), Math.ceil(m.sz));
      }
    }
    ctx.restore();
  }

  function setMuted(flag) {
    muted = !!flag;
    if (master && ac) master.gain.setTargetAtTime(muted ? 0 : 0.25, ac.currentTime, 0.1);
  }

  return {
    unlock,
    updateAmbient,
    playSplash,
    playThunder,
    drawAtmosphere,
    setMuted,
    isEnabled: () => enabled,
    isMuted: () => muted
  };
}
