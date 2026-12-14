// Sound Manager - Manages game audio using Web Audio API
// Fallback: creates simple beep sounds if no external audio available

let SoundManager = (() => {
  let isInitialized = false;
  let audioContext = null;
  let masterBus = null;
  let masterGain = null;
  let reverbNode = null;
  let reverbGain = null;
  let pinkNoiseBuffer = null;
  const sampleBuffers = new Map();
  const config = {
    volume: 0.45,
    muted: false,
    enableSFX: true
  };

  // Genera una respuesta al impulso estéreo suave para dar profundidad natural (sin archivos externos).
  function createReverbImpulse(durationSec = 0.85, decay = 2.6) {
    const sr = audioContext.sampleRate;
    const len = Math.max(1, Math.floor(sr * durationSec));
    const buf = audioContext.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const white = (Math.random() * 2 - 1) * env;
        lp = lp * 0.72 + white * 0.28; // amortiguación cálida de agudos
        data[i] = lp * 0.45;
      }
    }
    return buf;
  }

  function ensureAudioGraph() {
    if (!audioContext) return false;
    if (!masterBus) {
      // Master bus cálido: filtro paso bajo + reverb sutil en paralelo + compresor suave.
      const lp = audioContext.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, audioContext.currentTime);
      lp.Q.setValueAtTime(0.65, audioContext.currentTime);

      const comp = audioContext.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-18, audioContext.currentTime);
      comp.knee.setValueAtTime(20, audioContext.currentTime);
      comp.ratio.setValueAtTime(6, audioContext.currentTime);
      comp.attack.setValueAtTime(0.006, audioContext.currentTime);
      comp.release.setValueAtTime(0.18, audioContext.currentTime);

      masterGain = audioContext.createGain();
      masterGain.gain.setValueAtTime(config.muted ? 0 : config.volume, audioContext.currentTime);

      try {
        reverbNode = audioContext.createConvolver();
        reverbNode.buffer = createReverbImpulse(0.85, 2.6);
        reverbGain = audioContext.createGain();
        reverbGain.gain.setValueAtTime(0.22, audioContext.currentTime);
        lp.connect(reverbNode);
        reverbNode.connect(reverbGain);
        reverbGain.connect(comp);
      } catch (e) { reverbNode = null; }

      lp.connect(comp);
      comp.connect(masterGain);
      masterGain.connect(audioContext.destination);
      masterBus = lp;
    }
    if (!pinkNoiseBuffer) {
      // Ruido rosa precalculado (reutilizable): mucho más natural y suave que el ruido blanco puro.
      const sr = audioContext.sampleRate;
      const len = sr * 2;
      pinkNoiseBuffer = audioContext.createBuffer(1, len, sr);
      const data = pinkNoiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }
    }
    return true;
  }

  // Initialize audio context
  function init() {
    if (isInitialized) return;
    
    try {
      // Try to create Web Audio API context
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        audioContext = new AudioContext();
        console.log('[SoundManager] Web Audio API initialized');
      }
      try {
        if (typeof localStorage !== 'undefined') {
          const rawMaster = parseFloat(localStorage.getItem('meso.audio.master') || '');
          if (Number.isFinite(rawMaster)) config.volume = Math.max(0, Math.min(1, rawMaster / 100));
          const rawSfx = localStorage.getItem('meso.audio.sfx');
          if (rawSfx === '0' || rawSfx === 'false') config.enableSFX = false;
          else if (rawSfx === '1' || rawSfx === 'true') config.enableSFX = true;
          config.muted = config.volume <= 0 || !config.enableSFX;
        }
      } catch (e) {}
      isInitialized = true;
    } catch (e) {
      console.warn('[SoundManager] Web Audio API not available:', e);
      isInitialized = false;
    }
  }

  // ¿Se puede sonar ahora mismo? (y contexto listo / reanudado tras un gesto)
  function ready() {
    if (!config.enableSFX || config.muted || config.volume <= 0) return false;
    try {
      if (!audioContext) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { console.warn('[SoundManager] No audio support'); return false; }
        audioContext = new AC();
      }
      if (audioContext.state === 'suspended') audioContext.resume();
      return ensureAudioGraph();
    } catch (e) { return false; }
  }

  // Suaviza ondas estridentes ('square'/'sawtooth') para evitar pitidos tipo PC speaker.
  function softWave(type) {
    if (type === 'square' || type === 'sawtooth') return 'triangle';
    return type || 'sine';
  }

  // Un tono cálido con envolvente suave, filtro paso bajo y leve variación orgánica.
  function tone(freq, dur, type, vol, glide, delay, pan) {
    try {
      const now = audioContext.currentTime + (delay || 0) / 1000;
      const durSec = Math.max(0.025, (dur || 100) / 1000);
      const jitterPitch = 1 + (Math.random() - 0.5) * 0.035;
      const jitterVol = 0.92 + Math.random() * 0.16;
      const f0 = Math.max(30, Math.min(1800, freq * jitterPitch));
      const osc = audioContext.createOscillator();
      const filter = audioContext.createBiquadFilter();
      const gain = audioContext.createGain();
      const wave = softWave(type);
      osc.type = wave;
      osc.frequency.setValueAtTime(f0, now);
      if (glide && glide !== freq) {
        const f1 = Math.max(30, Math.min(1800, glide * jitterPitch));
        osc.frequency.exponentialRampToValueAtTime(f1, now + durSec);
      }
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(
        Math.min(1900, Math.max(260, (type === 'square' || type === 'sawtooth') ? f0 * 2.1 : f0 * 3.2)),
        now
      );
      filter.Q.setValueAtTime(0.6, now);

      osc.connect(filter);
      filter.connect(gain);
      if (pan && typeof audioContext.createStereoPanner === 'function') {
        const panner = audioContext.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
        gain.connect(panner);
        panner.connect(masterBus || audioContext.destination);
      } else {
        gain.connect(masterBus || audioContext.destination);
      }

      const peakScale = (type === 'square' || type === 'sawtooth') ? 0.52 : 0.72;
      const v = Math.max(0.0001, (vol || 0.14) * peakScale * jitterVol);
      const attack = Math.min(0.022, durSec * 0.28);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(v, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
      osc.start(now);
      osc.stop(now + durSec + 0.03);
    } catch (e) {}
  }

  // Ruido rosa filtrado (comparte buffer): golpes, pasos, agua, lluvia y viento cálidos.
  function noise(dur, vol, freq, q, delay, type, pan) {
    try {
      const now = audioContext.currentTime + (delay || 0) / 1000;
      const durSec = Math.max(0.03, (dur || 100) / 1000);
      if (!pinkNoiseBuffer) ensureAudioGraph();
      const src = audioContext.createBufferSource();
      src.buffer = pinkNoiseBuffer;
      const maxOffset = Math.max(0, pinkNoiseBuffer.duration - durSec - 0.05);
      const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;

      const filter = audioContext.createBiquadFilter();
      filter.type = (type === 'highpass' && (freq || 0) >= 2000) ? 'bandpass' : (type || 'lowpass');
      filter.frequency.setValueAtTime(Math.max(80, Math.min(2000, freq || 900)), now);
      if (q) filter.Q.setValueAtTime(Math.min(3.5, Math.max(0.3, q)), now);

      const gain = audioContext.createGain();
      src.connect(filter);
      filter.connect(gain);
      if (pan && typeof audioContext.createStereoPanner === 'function') {
        const panner = audioContext.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
        gain.connect(panner);
        panner.connect(masterBus || audioContext.destination);
      } else {
        gain.connect(masterBus || audioContext.destination);
      }

      const v = Math.max(0.0001, (vol || 0.16) * 0.9);
      const attack = Math.min(0.018, durSec * 0.25);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(v, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
      src.start(now, offset, durSec + 0.02);
    } catch (e) {}
  }

  // Compatibilidad con la versión anterior (tono simple).
  function playBeep(frequency = 800, duration = 100, volume = 0.3, waveform = 'sine') {
    if (!ready()) return;
    tone(frequency, duration, waveform, volume);
  }

  // ── CATÁLOGO DE EFECTOS ───────────────────────────────────────────────────
  // Cada sonido es una receta: lista de pasos, cada uno
  //   ['t', freq, dur, tipo, vol, glide]        → tono
  //   ['n', dur, vol, filtro, q, , tipoFiltro]  → ruido filtrado
  // y un objeto final opcional `{at: ms}` para retrasarlo. `min` es el tiempo
  // mínimo (ms) entre dos reproducciones del mismo efecto, para no ametrallar
  // cuando un suceso se dispara en cascada.
  const SFX = {
    // Interfaz
    click:       { r: [['t', 420, 42, 'sine', 0.11, 320]], min: 55 },
    clickSoft:   { r: [['t', 320, 38, 'sine', 0.08, 250]], min: 55 },
    hover:       { r: [['n', 20, 0.018, 700, 0.8]], min: 280 },
    open:        { r: [['t', 310, 65, 'sine', 0.10, 420], ['t', 460, 75, 'sine', 0.08, 520, 50]], min: 140 },
    close:       { r: [['t', 420, 60, 'sine', 0.10, 280], ['t', 280, 70, 'sine', 0.07, 190, 50]], min: 140 },
    tab:         { r: [['n', 30, 0.06, 1000, 0.9], ['t', 360, 40, 'sine', 0.08, 420, 18]], min: 80 },
    toggle:      { r: [['t', 360, 45, 'sine', 0.09, 480]], min: 90 },
    error:       { r: [['t', 190, 120, 'triangle', 0.14, 145], ['t', 150, 140, 'triangle', 0.11, 115, 95]], min: 180 },
    deny:        { r: [['t', 220, 85, 'triangle', 0.11, 165]], min: 160 },
    notify:      { r: [['t', 480, 95, 'sine', 0.09, 620]], min: 220 },
    notifyBad:   { r: [['t', 290, 160, 'sine', 0.11, 200]], min: 240 },
    log:         { r: [['n', 40, 0.07, 1600]], min: 90 },
    turn:        { r: [['t', 420, 110, 'triangle', 0.16, 520], ['t', 620, 150, 'triangle', 0.14, 780, 120]], min: 400 },
    // Construcción y mundo
    build:       { r: [['n', 90, 0.30, 900, 1], ['t', 180, 120, 'triangle', 0.22, 120, 40], ['t', 340, 90, 'sine', 0.12, 260, 90]], min: 120 },
    buildComplete:{ r: [['t', 520, 100, 'triangle', 0.20], ['t', 660, 100, 'triangle', 0.18, 660, 90], ['t', 880, 180, 'sine', 0.20, 880, 190]], min: 200 },
    demolish:    { r: [['n', 260, 0.30, 520, 0.7], ['t', 140, 220, 'sawtooth', 0.14, 90, 40]], min: 150 },
    hammer:      { r: [['n', 60, 0.28, 2400, 1], ['t', 240, 70, 'square', 0.16, 140, 20]], min: 90 },
    door:        { r: [['n', 220, 0.16, 700, 3], ['t', 160, 160, 'sine', 0.10, 110, 60]], min: 200 },
    gate:        { r: [['n', 420, 0.20, 420, 2], ['t', 120, 380, 'sawtooth', 0.12, 90, 120]], min: 400 },
    // Agricultura
    till:        { r: [['n', 130, 0.26, 1300, 0.8], ['t', 220, 90, 'triangle', 0.14, 160, 40]], min: 120 },
    plant:       { r: [['n', 70, 0.14, 2000], ['t', 760, 70, 'sine', 0.12, 980, 30]], min: 100 },
    water:       { r: [['n', 260, 0.16, 2600, 0.6, 0, 'bandpass'], ['t', 640, 120, 'sine', 0.08, 520, 60]], min: 200 },
    grow:        { r: [['t', 660, 80, 'sine', 0.07, 820], ['t', 990, 90, 'sine', 0.05, 1180, 70]], min: 900 },
    harvest:     { r: [['n', 110, 0.20, 2200, 0.6], ['t', 880, 90, 'triangle', 0.16], ['t', 1180, 110, 'sine', 0.12, 1180, 70]], min: 150 },
    // Fiesta del pueblo: arpegio alegre de cuatro notas (C-E-G-C).
    festival:    { r: [['t', 523, 120, 'triangle', 0.13], ['t', 659, 120, 'triangle', 0.12, 659, 90], ['t', 784, 150, 'triangle', 0.13, 784, 180], ['t', 1046, 220, 'sine', 0.11, 1046, 300]], min: 3000 },
    seed:        { r: [['t', 1100, 40, 'sine', 0.10], ['t', 1460, 45, 'sine', 0.08, 1460, 40]], min: 90 },
    // Recogida y objetos
    pickup:      { r: [['t', 700, 60, 'triangle', 0.18], ['t', 1050, 80, 'sine', 0.14, 1050, 45]], min: 80 },
    coin:        { r: [['t', 1240, 50, 'square', 0.12], ['t', 1660, 90, 'square', 0.10, 1660, 50]], min: 90 },
    equip:       { r: [['n', 80, 0.18, 1800], ['t', 520, 70, 'triangle', 0.14, 700, 30]], min: 120 },
    chest:       { r: [['n', 180, 0.20, 800, 2], ['t', 300, 150, 'triangle', 0.14, 620, 120]], min: 200 },
    drop:        { r: [['t', 320, 80, 'triangle', 0.16, 180]], min: 80 },
    // Combate y daño
    hit:         { r: [['n', 90, 0.30, 1500, 1], ['t', 200, 90, 'square', 0.20, 120, 30]], min: 70 },
    hitFlesh:    { r: [['n', 120, 0.30, 600, 1.4], ['t', 150, 110, 'sawtooth', 0.16, 90, 30]], min: 90 },
    hitTree:     { r: [['n', 110, 0.28, 900, 3], ['t', 300, 80, 'triangle', 0.16, 200, 40]], min: 90 },
    hitStone:    { r: [['n', 80, 0.26, 3200, 2], ['t', 520, 60, 'square', 0.12, 380, 20]], min: 90 },
    damage:      { r: [['t', 260, 170, 'sawtooth', 0.24, 150], ['n', 130, 0.20, 900, 1]], min: 120 },
    wound:       { r: [['t', 220, 260, 'sawtooth', 0.20, 120], ['n', 200, 0.16, 500, 1]], min: 200 },
    death:       { r: [['t', 300, 500, 'triangle', 0.24, 90], ['t', 180, 700, 'sine', 0.18, 70, 320]], min: 400 },
    heal:        { r: [['t', 620, 120, 'sine', 0.18, 780], ['t', 900, 180, 'sine', 0.16, 1100, 140]], min: 200 },
    bandage:     { r: [['n', 150, 0.16, 1400, 1], ['t', 700, 110, 'sine', 0.12, 520, 80]], min: 200 },
    gunshot:     { r: [['n', 120, 0.55, 2600, 0.8, 0, 'highpass'], ['t', 150, 90, 'square', 0.34, 60, 10]], min: 90 },
    gunreload:   { r: [['t', 520, 70, 'triangle', 0.20], ['t', 740, 45, 'triangle', 0.16, 740, 55], ['t', 640, 35, 'triangle', 0.12, 640, 105]], min: 120 },
    gunjam:      { r: [['t', 160, 110, 'square', 0.20], ['t', 110, 70, 'square', 0.14, 110, 70]], min: 150 },
    // Progreso
    xp:          { r: [['t', 880, 70, 'sine', 0.12, 1180]], min: 120 },
    levelUp:     { r: [['t', 660, 110, 'triangle', 0.20], ['t', 880, 110, 'triangle', 0.20, 880, 110], ['t', 1320, 260, 'sine', 0.22, 1320, 220]], min: 500 },
    missionStart:{ r: [['t', 520, 140, 'triangle', 0.18], ['t', 780, 200, 'sine', 0.16, 780, 150]], min: 400 },
    missionComplete:{ r: [['t', 660, 130, 'triangle', 0.20], ['t', 990, 130, 'sine', 0.18, 990, 130], ['t', 1320, 300, 'sine', 0.20, 1320, 260]], min: 500 },
    missionFail: { r: [['t', 420, 200, 'triangle', 0.20, 300], ['t', 260, 300, 'sine', 0.16, 180, 220]], min: 500 },
    quest:       { r: [['t', 1040, 90, 'sine', 0.14], ['t', 1560, 160, 'sine', 0.12, 1560, 120]], min: 400 },
    // Animales y montura
    step_grass:  { r: [['n', 85, 0.08, 620, 0.9, 0, 'lowpass'], ['n', 55, 0.045, 1100, 0.7, 25, 'bandpass']], min: 160 },
    step_sand:   { r: [['n', 95, 0.075, 520, 0.7, 0, 'lowpass'], ['n', 70, 0.05, 880, 0.6, 20, 'bandpass']], min: 160 },
    step_stone:  { r: [['n', 45, 0.09, 1300, 1.3, 0, 'bandpass'], ['n', 55, 0.07, 260, 0.8, 0, 'lowpass']], min: 160 },
    step_wood:   { r: [['n', 65, 0.10, 340, 1.5, 0, 'lowpass'], ['n', 40, 0.05, 780, 1.1, 10, 'bandpass']], min: 160 },
    footstep:    { r: [['n', 85, 0.08, 560, 0.9, 0, 'lowpass'], ['n', 55, 0.04, 960, 0.7, 22, 'bandpass']], min: 160 },
    mount:       { r: [['t', 300, 120, 'triangle', 0.18, 460], ['n', 160, 0.14, 800, 1, 60]], min: 200 },
    dismount:    { r: [['n', 150, 0.16, 700, 1], ['t', 460, 120, 'triangle', 0.14, 300, 80]], min: 200 },
    whinny:      { r: [['t', 620, 260, 'sawtooth', 0.16, 340], ['t', 480, 300, 'sawtooth', 0.12, 260, 120]], min: 600 },
    // Caballo: los aires y sus acciones (relincho largo, piafar, masticar y
    // resoplido). El relincho de `whinny` es corto (montar); `horseNeigh` es el
    // relincho largo de la acción.
    horseNeigh:  { r: [['t', 700, 300, 'sawtooth', 0.18, 300], ['t', 520, 340, 'sawtooth', 0.15, 240, 180], ['t', 420, 260, 'sawtooth', 0.10, 180, 380]], min: 900 },
    horseSnort:  { r: [['n', 220, 0.20, 700, 1.2], ['n', 180, 0.16, 500, 1.0, 120]], min: 400 },
    horsePaw:    { r: [['n', 120, 0.16, 500, 1.4], ['n', 90, 0.12, 420, 1.2, 180], ['n', 90, 0.10, 380, 1.2, 340]], min: 300 },
    horseChew:   { r: [['n', 110, 0.10, 1600, 0.8], ['n', 90, 0.08, 1400, 0.8, 150], ['n', 100, 0.07, 1200, 0.8, 290]], min: 400 },
    gallop:      { r: [['n', 90, 0.14, 380, 1.0], ['n', 80, 0.12, 340, 1.0, 150], ['n', 80, 0.11, 320, 1.0, 300], ['n', 80, 0.10, 300, 1.0, 450]], min: 300 },
    dogBark:     { r: [['n', 110, 0.18, 420, 1.8, 0, 'bandpass'], ['n', 95, 0.14, 360, 1.6, 140, 'bandpass']], min: 900 },
    // Ladrido grave (perro grande): ruido vocal filtrado, sin pitidos.
    dogBark2:    { r: [['n', 140, 0.20, 320, 1.9, 0, 'bandpass'], ['n', 110, 0.12, 180, 1.0, 20, 'lowpass'], ['n', 100, 0.14, 290, 1.7, 175, 'bandpass']], min: 950 },
    dogBark3:    { r: [['n', 85, 0.14, 520, 1.8, 0, 'bandpass'], ['n', 80, 0.11, 460, 1.7, 110, 'bandpass']], min: 1100 },
    dogGrowl:    { r: [['n', 460, 0.14, 150, 1.6, 0, 'lowpass'], ['n', 380, 0.09, 260, 2.0, 60, 'bandpass']], min: 1100 },
    dogPant:     { r: [['n', 90, 0.05, 1100, 0.9], ['n', 110, 0.04, 950, 0.9, 130]], min: 900 },
    dogWhimper:  { r: [['n', 220, 0.08, 680, 2.2, 0, 'bandpass'], ['n', 200, 0.06, 540, 2.2, 150, 'bandpass']], min: 1200 },
    dogHappy:    { r: [['n', 95, 0.08, 560, 1.6, 0, 'bandpass'], ['n', 90, 0.07, 680, 1.6, 115, 'bandpass']], min: 1200 },
    dogSniff:    { r: [['n', 70, 0.05, 1600, 1.0], ['n', 70, 0.04, 1400, 1.0, 110]], min: 900 },
    dogHowl:     { r: [['n', 560, 0.10, 380, 2.8, 0, 'bandpass'], ['n', 620, 0.08, 320, 2.8, 280, 'bandpass']], min: 2500 },
    dogPet:      { r: [['n', 140, 0.06, 420, 1.2, 0, 'lowpass']], min: 900 },
    sheep:       { r: [['n', 260, 0.09, 520, 2.4, 0, 'bandpass'], ['n', 210, 0.07, 460, 2.2, 170, 'bandpass']], min: 1800 },
    chicken:     { r: [['n', 55, 0.06, 1250, 2.2, 0, 'bandpass'], ['n', 50, 0.05, 1050, 2.2, 70, 'bandpass']], min: 1800 },
    bird:        { r: [['n', 75, 0.04, 1750, 2.6, 0, 'bandpass'], ['n', 65, 0.035, 1550, 2.6, 100, 'bandpass']], min: 2500 },
    // Comer, beber, descanso
    eat:         { r: [['n', 90, 0.18, 900, 1.4], ['n', 90, 0.14, 700, 1.4, 140]], min: 200 },
    drink:       { r: [['t', 300, 120, 'sine', 0.16, 220], ['t', 260, 140, 'sine', 0.12, 180, 150]], min: 200 },
    sleep:       { r: [['t', 400, 400, 'sine', 0.16, 220], ['t', 280, 600, 'sine', 0.12, 160, 350]], min: 800 },
    wake:        { r: [['t', 520, 200, 'sine', 0.14, 780], ['t', 880, 240, 'sine', 0.12, 1100, 200]], min: 600 },
    dayChange:   { r: [['t', 520, 180, 'triangle', 0.16], ['t', 780, 180, 'sine', 0.14, 780, 180], ['t', 1040, 320, 'sine', 0.14, 1040, 260]], min: 1000 },
    night:       { r: [['t', 440, 500, 'sine', 0.14, 300], ['t', 300, 700, 'sine', 0.10, 200, 400]], min: 1000 },
    // Interacción con el mundo
    chop:        { r: [['n', 120, 0.30, 1100, 2], ['t', 260, 110, 'triangle', 0.18, 150, 30]], min: 120 },
    mine:        { r: [['n', 90, 0.28, 2800, 2], ['t', 460, 80, 'square', 0.14, 320, 20]], min: 120 },
    splash:      { r: [['n', 260, 0.24, 1800, 0.7, 0, 'bandpass'], ['t', 520, 120, 'sine', 0.10, 340, 40]], min: 200 },
    swim:        { r: [['n', 200, 0.10, 1200, 0.6, 0, 'bandpass']], min: 400 },
    wind:        { r: [['n', 750, 0.09, 550, 0.45]], min: 3000 },
    rain:        { r: [['n', 1100, 0.075, 780, 0.38, 0, 'bandpass'], ['n', 1250, 0.065, 360, 0.45, 60, 'lowpass']], min: 3000 },
    thunder:     { r: [['n', 140, 0.44, 1500, 0.65, 0, 'bandpass'], ['n', 1350, 0.62, 220, 0.6, 55, 'lowpass'], ['n', 900, 0.48, 95, 0.7, 90, 'lowpass'], ['n', 1600, 0.32, 160, 0.5, 480, 'lowpass']], min: 550 },
    throw:       { r: [['n', 140, 0.14, 1100, 1.1, 0, 'bandpass'], ['t', 260, 90, 'sine', 0.06, 150, 20]], min: 140 },
    jump:        { r: [['t', 150, 95, 'sine', 0.11, 240], ['n', 75, 0.07, 750, 0.8, 15, 'lowpass']], min: 180 },
    hurt:        { r: [['n', 120, 0.24, 520, 1.1], ['t', 165, 160, 'triangle', 0.18, 92, 10]], min: 180 },
    see:         { r: [['t', 280, 110, 'triangle', 0.10, 320], ['t', 380, 140, 'sine', 0.09, 360, 75]], min: 600 },
    fire:        { r: [['n', 500, 0.12, 1400, 0.5]], min: 600 },
    // Estado del jugador
    hunger:      { r: [['t', 300, 200, 'sine', 0.16, 220], ['t', 220, 240, 'sine', 0.12, 170, 160]], min: 900 },
    thirst:      { r: [['t', 340, 220, 'sine', 0.14, 260]], min: 900 },
    stamina:     { r: [['t', 420, 260, 'sine', 0.12, 300]], min: 900 },
    heart:       { r: [['t', 120, 120, 'sine', 0.20], ['t', 100, 160, 'sine', 0.16, 90, 180]], min: 600 },
    save:        { r: [['t', 660, 110, 'sine', 0.14], ['t', 990, 170, 'sine', 0.12, 990, 140]], min: 400 },
    load:        { r: [['t', 990, 110, 'sine', 0.14], ['t', 660, 170, 'sine', 0.12, 660, 140]], min: 400 },
    pause:       { r: [['t', 700, 90, 'sine', 0.12, 500]], min: 200 },
    unpause:     { r: [['t', 500, 90, 'sine', 0.12, 700]], min: 200 }
  };

  // Reproduce los pasos de una receta respetando sus retrasos numéricos o `{at}`.
  function playSteps(steps, mulVol, mulDur, pan) {
    steps.forEach(step => {
      const last = step[step.length - 1];
      if (step[0] === 't') {
        const at = (last && typeof last === 'object') ? (last.at || 0) : (typeof step[6] === 'number' ? step[6] : 0);
        tone(step[1], (step[2] || 100) * (mulDur || 1), step[3], (step[4] || 0.2) * (mulVol || 1), step[5], at, pan);
      } else {
        const at = (last && typeof last === 'object') ? (last.at || 0) : (typeof step[5] === 'number' ? step[5] : 0);
        noise((step[1] || 100) * (mulDur || 1), (step[2] || 0.2) * (mulVol || 1), step[3], step[4], at, step[6], pan);
      }
    });
  }

  // Permite cargar un clip real (.ogg/.wav/.mp3) para sustituir cualquier receta.
  async function registerSample(soundId, url) {
    if (!soundId || !url) return false;
    try {
      if (!audioContext) init();
      if (!audioContext) return false;
      const res = await fetch(url);
      if (!res.ok) return false;
      const arr = await res.arrayBuffer();
      const decoded = await audioContext.decodeAudioData(arr);
      sampleBuffers.set(soundId, decoded);
      return true;
    } catch (e) {
      return false;
    }
  }

  // Antirrepetición: evita el metralleo cuando un suceso se dispara en cascada.
  const _lastPlayed = {};
  function playSFX(soundId, options = {}) {
    if (!config.enableSFX || config.muted || config.volume <= 0) return false;
    try {
      const now = Date.now();
      const def = SFX[soundId];
      const min = Number.isFinite(options.min) ? options.min : ((def && def.min) || 0);
      if (!options.force && min && (now - (_lastPlayed[soundId] || 0)) < min) return false;

      // Si hay un clip real registrado para este efecto, lo reproducimos por el masterBus.
      const sample = sampleBuffers.get(soundId);
      if (sample) {
        if (!ready()) return false;
        _lastPlayed[soundId] = now;
        const src = audioContext.createBufferSource();
        src.buffer = sample;
        src.playbackRate.value = 0.97 + Math.random() * 0.06;
        const gain = audioContext.createGain();
        gain.gain.value = Math.max(0.0001, Math.min(1.5, options.volume || 1));
        src.connect(gain);
        gain.connect(masterBus || audioContext.destination);
        src.start(audioContext.currentTime);
        return true;
      }

      if (!def) {
        // Nombre antiguo o desconocido: no rompemos, suena un clic suave.
        if (soundId && !options.silent) playSFX('clickSoft', Object.assign({}, options, { silent: true }));
        return false;
      }
      _lastPlayed[soundId] = now;
      if (!ready()) return false;
      playSteps(def.r.map(s => s.slice()), options.volume || 1, options.duration || 1, options.pan || 0);
      return true;
    } catch (e) {
      console.warn('[SoundManager] playSFX failed:', e);
      return false;
    }
  }

  // Set master volume
  function setVolume(vol) {
    config.volume = Math.max(0, Math.min(1, vol));
    if (masterGain && audioContext) {
      try { masterGain.gain.setValueAtTime(config.muted ? 0 : config.volume, audioContext.currentTime); } catch (e) {}
    }
  }

  // Mute/unmute
  function setMuted(muted) {
    config.muted = !!muted;
    if (masterGain && audioContext) {
      try { masterGain.gain.setValueAtTime(config.muted ? 0 : config.volume, audioContext.currentTime); } catch (e) {}
    }
  }

  // Enable/disable SFX
  function setSFXEnabled(enabled) {
    config.enableSFX = enabled;
  }

  return {
    init,
    resume: () => { try { if (audioContext && audioContext.state === 'suspended') audioContext.resume(); } catch (e) {} },
    playSFX,
    playSfx: playSFX,
    playBeep,
    registerSample,
    catalog: () => Object.keys(SFX),
    has: (id) => !!SFX[id],
    stopAll: () => { try { if (audioContext) audioContext.close(); } catch (e) {} },
    setVolume,
    setMuted,
    setSFXEnabled,
    getConfig: () => config
  };
})();

// Auto-initialize when document is ready
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      try { SoundManager.init(); } catch (e) {}
    });
  } else {
    try { SoundManager.init(); } catch (e) {}
  }
  // Los navegadores bloquean el audio hasta el primer gesto del usuario: aquí se
  // reanuda el contexto en cuanto llega (una vez por gesto, es barato).
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => {
    try {
      document.addEventListener(ev, () => { try { SoundManager.resume(); } catch (e) {} }, { passive: true });
    } catch (e) {}
  });
}

if (typeof window !== 'undefined') { try { window.SoundManager = SoundManager; } catch (e) {} }
