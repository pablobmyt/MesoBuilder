const BASE_MASTER_GAIN = 1.25;
const AUDIO_MASTER_KEY = 'meso.audio.master';
const AUDIO_DIALOGUE_KEY = 'meso.audio.dialogue';
const DEFAULT_MASTER = 70;
const DEFAULT_DIALOGUE = 85;

function _readStoredDialogueVolume() {
  try {
    const rawM = localStorage.getItem(AUDIO_MASTER_KEY);
    const rawD = localStorage.getItem(AUDIO_DIALOGUE_KEY);
    const m = rawM === null || rawM === '' ? DEFAULT_MASTER : Number(rawM);
    const d = rawD === null || rawD === '' ? DEFAULT_DIALOGUE : Number(rawD);
    const masterNorm = Math.max(0, Math.min(1, (Number.isFinite(m) ? m : DEFAULT_MASTER) / 100));
    const dialogueNorm = Math.max(0, Math.min(1, (Number.isFinite(d) ? d : DEFAULT_DIALOGUE) / 100));
    return masterNorm * dialogueNorm;
  } catch (e) {
    return (DEFAULT_MASTER / 100) * (DEFAULT_DIALOGUE / 100);
  }
}

export class HumanSimlishSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.activeNodes = [];
    this.volume = _readStoredDialogueVolume();
  }

  _effectiveGain() {
    return Math.max(0, Math.min(2.0, this.volume * BASE_MASTER_GAIN));
  }

  setVolume(norm) {
    const v = Number(norm);
    this.volume = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1.0;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this._effectiveGain(), now);
    }
  }

  getVolume() {
    return this.volume;
  }

  _initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._effectiveGain();
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /**
   * Corta cualquier locución en curso (útil al saltar o cambiar de línea de diálogo).
   */
  stop() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(0.0001, now);
    this.activeNodes.forEach((node) => {
      try {
        node.stop?.(now);
        node.disconnect?.();
      } catch (_) {}
    });
    this.activeNodes = [];
    this.masterGain.gain.setValueAtTime(this._effectiveGain(), now + 0.02);
  }

  /**
   * Genera habla inventada con cadencia y formantes de voz humana.
   * @param {string} text - Línea de diálogo.
   * @param {object} profile - { pitchHz, cadenceSpeed, breathiness }
   */
  speak(text, profile = {}) {
    this.stop();
    this._initContext();

    // Rangos típicos de voz humana: grave (~105-130 Hz), medio (~145-175 Hz), agudo (~195-230 Hz)
    const {
      pitchHz = 155,
      cadenceSpeed = 0.13,
      breathiness = 0.25,
      formantShift = 1.0,
      qScale = 1.0,
      warmth = 0.25,
      contourAmp = 0.06
    } = profile;

    const cleanText = text.trim();
    if (!cleanText) return;

    const isQuestion = cleanText.endsWith('?');
    const isExclamation = cleanText.endsWith('!');

    // Vocales aproximadas por (F1, F2) en Hz para simular articulación humana
    const vowels = [
      { f1: 730, f2: 1090 }, // 'a'
      { f1: 530, f2: 1840 }, // 'e'
      { f1: 270, f2: 2290 }, // 'i'
      { f1: 570, f2: 840 },  // 'o'
      { f1: 300, f2: 870 }   // 'u'
    ];

    // Dividir en sílabas/bloques y signos de puntuación
    const tokens = cleanText.match(/[bcdfghjklmnpqrstvwxyzñ]{0,2}[aeiouáéíóúü]{1,2}[bcdfghjklmnpqrstvwxyzñ]{0,1}|[.,!?¿¡]/gi) || [];
    let t = this.ctx.currentTime + 0.03;

    tokens.forEach((token, idx) => {
      if (/^[.,!?¿¡]+$/.test(token)) {
        t += token === ',' ? cadenceSpeed * 1.6 : cadenceSpeed * 2.8;
        return;
      }

      const progress = idx / Math.max(1, tokens.length - 1);
      const dur = cadenceSpeed * (0.85 + Math.random() * 0.35);

      // Entonación humana: ligera caída en frases normales, subida al final en preguntas
      let contour = 1 - progress * 0.08 + Math.sin(idx * 0.85) * contourAmp;
      if (isQuestion && progress > 0.65) {
        contour += (progress - 0.65) * 0.75;
      }
      if (isExclamation) {
        contour += 0.08;
      }

      const f0 = Math.max(85, pitchHz * contour);
      const vowel = vowels[(idx + Math.floor(Math.random() * vowels.length)) % vowels.length];

      this._playHumanSyllable(t, dur, f0, vowel.f1 * formantShift, vowel.f2 * formantShift, breathiness, qScale, warmth);
      t += dur * 1.02;
    });
  }

  _playHumanSyllable(startTime, duration, f0, f1Freq, f2Freq, breathiness, qScale = 1.0, warmth = 0.25) {
    // Fuente glotal: diente de sierra + triángulo para dar armónicos vocales cálidos
    const oscMain = this.ctx.createOscillator();
    const oscSub = this.ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscSub.type = 'triangle';

    oscMain.frequency.setValueAtTime(f0, startTime);
    oscMain.frequency.linearRampToValueAtTime(f0 * 0.96, startTime + duration);

    oscSub.frequency.setValueAtTime(f0 * 0.5, startTime);
    oscSub.frequency.linearRampToValueAtTime(f0 * 0.48, startTime + duration);

    const subGain = this.ctx.createGain();
    subGain.gain.value = warmth;

    // Dos filtros formantes (F1 y F2) en paralelo
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(f1Freq, startTime);
    f1.Q.setValueAtTime(5.0 * qScale, startTime);

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(f2Freq, startTime);
    f2.Q.setValueAtTime(6.0 * qScale, startTime);

    const f2Gain = this.ctx.createGain();
    f2Gain.gain.value = 0.55;

    // Envolvente silábica suave (ataque y caída naturales)
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.48, startTime + Math.min(0.025, duration * 0.25));
    env.gain.setValueAtTime(0.38, startTime + duration * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    oscMain.connect(f1);
    oscMain.connect(f2);
    oscSub.connect(subGain);
    subGain.connect(f1);

    f1.connect(env);
    f2.connect(f2Gain);
    f2Gain.connect(env);
    env.connect(this.masterGain);

    // Pequeña consonante/aire al inicio de la sílaba
    if (breathiness > 0.05 && Math.random() < 0.65) {
      const noiseLen = Math.min(0.035, duration * 0.35);
      const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * noiseLen));
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1400, startTime);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.2 * breathiness, startTime);
      nGain.gain.exponentialRampToValueAtTime(0.0001, startTime + noiseLen);

      noise.connect(hp);
      hp.connect(nGain);
      nGain.connect(this.masterGain);

      noise.start(startTime);
      noise.stop(startTime + noiseLen);
      this.activeNodes.push(noise);
    }

    oscMain.start(startTime);
    oscSub.start(startTime);
    oscMain.stop(startTime + duration + 0.01);
    oscSub.stop(startTime + duration + 0.01);

    this.activeNodes.push(oscMain, oscSub);
  }
}

/**
 * Perfiles vocales diferenciados por arquetipo de personaje (105–230 Hz).
 * Incluyen formantShift (brillo vocal), qScale (definición) y warmth (cuerpo grave).
 */
export const NARAM_VOICE_PROFILES = {
  // Arquetipos principales
  elder:              { pitchHz: 112, cadenceSpeed: 0.165, breathiness: 0.38, formantShift: 0.93, qScale: 0.9,  warmth: 0.34 },
  guard:              { pitchHz: 110, cadenceSpeed: 0.115, breathiness: 0.22, formantShift: 0.94, qScale: 1.1,  warmth: 0.32 },
  gate_guard:         { pitchHz: 108, cadenceSpeed: 0.12,  breathiness: 0.20, formantShift: 0.92, qScale: 1.15, warmth: 0.36 },
  commissar:          { pitchHz: 198, cadenceSpeed: 0.125, breathiness: 0.20, formantShift: 1.06, qScale: 1.1,  warmth: 0.20 },
  priestess:          { pitchHz: 205, cadenceSpeed: 0.15,  breathiness: 0.32, formantShift: 1.10, qScale: 1.0,  warmth: 0.18 },
  drunk:              { pitchHz: 122, cadenceSpeed: 0.175, breathiness: 0.42, formantShift: 0.96, qScale: 0.78, warmth: 0.32 },
  merchant:           { pitchHz: 162, cadenceSpeed: 0.105, breathiness: 0.20, formantShift: 1.04, qScale: 1.05, warmth: 0.22 },
  scribe:             { pitchHz: 148, cadenceSpeed: 0.135, breathiness: 0.24, formantShift: 1.02, qScale: 1.15, warmth: 0.20 },
  storyteller:        { pitchHz: 136, cadenceSpeed: 0.145, breathiness: 0.30, formantShift: 0.98, qScale: 0.95, warmth: 0.30 },
  farmer:             { pitchHz: 126, cadenceSpeed: 0.14,  breathiness: 0.28, formantShift: 0.95, qScale: 0.95, warmth: 0.30 },
  farmer_south:       { pitchHz: 124, cadenceSpeed: 0.142, breathiness: 0.29, formantShift: 0.94, qScale: 0.92, warmth: 0.32 },
  farmer_north:       { pitchHz: 130, cadenceSpeed: 0.138, breathiness: 0.27, formantShift: 0.97, qScale: 0.98, warmth: 0.28 },
  shepherd:           { pitchHz: 134, cadenceSpeed: 0.148, breathiness: 0.32, formantShift: 0.97, qScale: 0.92, warmth: 0.26 },
  fisher:             { pitchHz: 120, cadenceSpeed: 0.15,  breathiness: 0.30, formantShift: 0.94, qScale: 0.90, warmth: 0.32 },
  survivor:           { pitchHz: 130, cadenceSpeed: 0.125, breathiness: 0.36, formantShift: 0.98, qScale: 0.85, warmth: 0.24 },
  oficial_estraperlo: { pitchHz: 118, cadenceSpeed: 0.118, breathiness: 0.35, formantShift: 0.93, qScale: 1.05, warmth: 0.28 },
  child:              { pitchHz: 225, cadenceSpeed: 0.10,  breathiness: 0.22, formantShift: 1.24, qScale: 0.95, warmth: 0.14 },
  villager:           { pitchHz: 152, cadenceSpeed: 0.13,  breathiness: 0.25, formantShift: 1.00, qScale: 1.00, warmth: 0.25 },
  player:             { pitchHz: 155, cadenceSpeed: 0.12,  breathiness: 0.22, formantShift: 1.01, qScale: 1.05, warmth: 0.24 },
  // Nuevas voces especializadas y de ambientación
  soldier:            { pitchHz: 114, cadenceSpeed: 0.112, breathiness: 0.20, formantShift: 0.93, qScale: 1.15, warmth: 0.34 },
  captain:            { pitchHz: 106, cadenceSpeed: 0.125, breathiness: 0.18, formantShift: 0.90, qScale: 1.20, warmth: 0.38 },
  bandit:             { pitchHz: 116, cadenceSpeed: 0.108, breathiness: 0.36, formantShift: 0.95, qScale: 0.90, warmth: 0.30 },
  blacksmith:         { pitchHz: 109, cadenceSpeed: 0.138, breathiness: 0.26, formantShift: 0.91, qScale: 1.05, warmth: 0.38 },
  mason:              { pitchHz: 117, cadenceSpeed: 0.136, breathiness: 0.25, formantShift: 0.94, qScale: 1.00, warmth: 0.32 },
  carpenter:          { pitchHz: 132, cadenceSpeed: 0.132, breathiness: 0.24, formantShift: 0.98, qScale: 1.00, warmth: 0.26 },
  baker:              { pitchHz: 158, cadenceSpeed: 0.122, breathiness: 0.24, formantShift: 1.03, qScale: 0.98, warmth: 0.24 },
  innkeeper:          { pitchHz: 140, cadenceSpeed: 0.128, breathiness: 0.28, formantShift: 0.97, qScale: 0.92, warmth: 0.32 },
  tavernkeeper:       { pitchHz: 138, cadenceSpeed: 0.126, breathiness: 0.30, formantShift: 0.96, qScale: 0.90, warmth: 0.32 },
  potter:             { pitchHz: 144, cadenceSpeed: 0.140, breathiness: 0.26, formantShift: 1.00, qScale: 0.95, warmth: 0.25 },
  weaver:             { pitchHz: 192, cadenceSpeed: 0.132, breathiness: 0.26, formantShift: 1.08, qScale: 1.00, warmth: 0.19 },
  artisan:            { pitchHz: 150, cadenceSpeed: 0.128, breathiness: 0.23, formantShift: 1.01, qScale: 1.02, warmth: 0.24 },
  hunter:             { pitchHz: 121, cadenceSpeed: 0.118, breathiness: 0.32, formantShift: 0.95, qScale: 1.05, warmth: 0.28 },
  healer:             { pitchHz: 186, cadenceSpeed: 0.152, breathiness: 0.34, formantShift: 1.06, qScale: 0.92, warmth: 0.20 },
  monk:               { pitchHz: 115, cadenceSpeed: 0.168, breathiness: 0.30, formantShift: 0.92, qScale: 1.08, warmth: 0.35 },
  priest:             { pitchHz: 125, cadenceSpeed: 0.158, breathiness: 0.28, formantShift: 0.95, qScale: 1.06, warmth: 0.32 },
  oracle:             { pitchHz: 212, cadenceSpeed: 0.162, breathiness: 0.40, formantShift: 1.12, qScale: 0.90, warmth: 0.16 },
  prophet:            { pitchHz: 119, cadenceSpeed: 0.160, breathiness: 0.36, formantShift: 0.94, qScale: 1.02, warmth: 0.34 },
  noble:              { pitchHz: 142, cadenceSpeed: 0.134, breathiness: 0.18, formantShift: 1.03, qScale: 1.18, warmth: 0.24 },
  noble_woman:        { pitchHz: 210, cadenceSpeed: 0.136, breathiness: 0.18, formantShift: 1.12, qScale: 1.15, warmth: 0.16 },
  king:               { pitchHz: 107, cadenceSpeed: 0.152, breathiness: 0.16, formantShift: 0.90, qScale: 1.22, warmth: 0.40 },
  queen:              { pitchHz: 202, cadenceSpeed: 0.146, breathiness: 0.18, formantShift: 1.10, qScale: 1.18, warmth: 0.18 },
  courier:            { pitchHz: 168, cadenceSpeed: 0.098, breathiness: 0.28, formantShift: 1.05, qScale: 1.00, warmth: 0.20 },
  traveler:           { pitchHz: 146, cadenceSpeed: 0.126, breathiness: 0.26, formantShift: 1.00, qScale: 0.98, warmth: 0.25 },
  beggar:             { pitchHz: 128, cadenceSpeed: 0.162, breathiness: 0.44, formantShift: 0.96, qScale: 0.80, warmth: 0.22 },
  bard:               { pitchHz: 174, cadenceSpeed: 0.118, breathiness: 0.22, formantShift: 1.07, qScale: 1.08, warmth: 0.22 },
  minstrel:           { pitchHz: 178, cadenceSpeed: 0.116, breathiness: 0.22, formantShift: 1.08, qScale: 1.05, warmth: 0.20 },
  astronomer:         { pitchHz: 141, cadenceSpeed: 0.148, breathiness: 0.26, formantShift: 1.00, qScale: 1.12, warmth: 0.26 },
  official:           { pitchHz: 135, cadenceSpeed: 0.130, breathiness: 0.18, formantShift: 0.99, qScale: 1.16, warmth: 0.26 },
  inspector:          { pitchHz: 127, cadenceSpeed: 0.122, breathiness: 0.20, formantShift: 0.97, qScale: 1.18, warmth: 0.28 },
  family:             { pitchHz: 184, cadenceSpeed: 0.130, breathiness: 0.24, formantShift: 1.06, qScale: 0.96, warmth: 0.22 },
  woman:              { pitchHz: 196, cadenceSpeed: 0.128, breathiness: 0.24, formantShift: 1.09, qScale: 1.00, warmth: 0.18 },
  man:                { pitchHz: 128, cadenceSpeed: 0.132, breathiness: 0.24, formantShift: 0.96, qScale: 1.02, warmth: 0.28 }
};

function _hashName(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h) + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

export const VOICE_MOODS = {
  neutral: { pitchMul: 1.00, cadenceMul: 1.00, breathAdd: 0.00, contourAmp: 0.06 },
  happy:   { pitchMul: 1.08, cadenceMul: 0.90, breathAdd: 0.02, contourAmp: 0.11 },
  angry:   { pitchMul: 0.96, cadenceMul: 0.84, breathAdd: 0.10, contourAmp: 0.13 },
  scared:  { pitchMul: 1.12, cadenceMul: 0.82, breathAdd: 0.14, contourAmp: 0.12 },
  sad:     { pitchMul: 0.91, cadenceMul: 1.22, breathAdd: 0.12, contourAmp: 0.03 },
  tired:   { pitchMul: 0.93, cadenceMul: 1.28, breathAdd: 0.14, contourAmp: 0.03 },
  whisper: { pitchMul: 0.95, cadenceMul: 1.06, breathAdd: 0.24, contourAmp: 0.04 },
  curious: { pitchMul: 1.04, cadenceMul: 0.98, breathAdd: 0.02, contourAmp: 0.09 }
};

/**
 * Devuelve un perfil de voz para el personaje dado, con variación determinista
 * según su nombre, ajuste automático por género y modulación emocional opcional.
 */
export function getVoiceProfileForNpc(npcType, npcName, npc, mood) {
  const key = String(npcType || 'villager').toLowerCase();
  const base = NARAM_VOICE_PROFILES[key] || NARAM_VOICE_PROFILES.villager;
  const name = String(npcName || '').trim();
  const isFemale = !!(npc && (npc.gender === 'f' || npc.gender === 'female' || npc.isFemale));
  const targetPitch = (isFemale && base.pitchHz < 175) ? Math.min(226, base.pitchHz + 64) : base.pitchHz;
  const targetFormant = (isFemale && base.pitchHz < 175) ? Math.min(1.18, base.formantShift * 1.10) : base.formantShift;
  const m = VOICE_MOODS[String(mood || 'neutral').toLowerCase()] || VOICE_MOODS.neutral;
  const h = name && key !== 'player' ? _hashName(name) : 0;
  const offset = name && key !== 'player' ? (h % 19) - 9 : 0; // -9..+9 Hz
  const cadenceJitter = name && key !== 'player' ? ((h % 7) - 3) * 0.004 : 0; // ±0.012s
  const pitchHz = Math.max(105, Math.min(230, (targetPitch + offset) * m.pitchMul));
  const cadenceSpeed = Math.max(0.085, Math.min(0.22, Number(((base.cadenceSpeed + cadenceJitter) * m.cadenceMul).toFixed(3))));
  const breathiness = Math.max(0.05, Math.min(0.75, base.breathiness + m.breathAdd));
  return {
    pitchHz,
    cadenceSpeed,
    breathiness,
    formantShift: targetFormant,
    qScale: base.qScale,
    warmth: base.warmth,
    contourAmp: m.contourAmp
  };
}
