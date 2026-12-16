// engine/music-manager.js — Dynamic crossfading gameplay music manager
// Supports multiple epochs:
//   - Mesopotamia: data/Music/Mesopotamia/ + data/Sounds/Sands_of_Pursuit.mp3
//   - URSS:        data/Music/URSS/        + data/Sounds/Iron_Pursuit.mp3
// Auto-loads any audio files placed inside each epoch folder via /api/music-list
// (with fallback to playlist.json), delays start after leaving the menu so the
// menu music extends smoothly, crossfades progressively into/out of pursuit, and
// displays the active track name in the HUD (excluding menu & pursuit music).

const EPOCH_CONFIG = {
  mesopotamia: {
    folder: 'Mesopotamia',
    dir: 'data/Music/Mesopotamia/',
    defaults: [
      'Waters_of_Euphrates.mp3',
      'Mesopotamian_Frenesi.mp3',
      'Breeze_Over_Ur.mp3',
      'Ziggurat_Midnight.mp3',
      'Babylon_Market.mp3',
    ],
    pursuit: 'data/Sounds/Sands_of_Pursuit.mp3',
  },
  urss: {
    folder: 'URSS',
    dir: 'data/Music/URSS/',
    defaults: [
      'Winter_on_the_Volga.mp3',
      'Concrete_Dawn.mp3',
      'Katyusha_Twilight.mp3',
      'Red_Square_Waltz.mp3',
    ],
    pursuit: 'data/Sounds/Iron_Pursuit.mp3',
  },
};

const AUDIO_MASTER_KEY = 'meso.audio.master';
const AUDIO_MUSIC_KEY = 'meso.audio.music';
const DEFAULT_MASTER = 70;
const DEFAULT_MUSIC = 34;

// Timing constants (seconds)
const START_DELAY_SEC = 4.5;        // delay in-game music by ~4.5s while menu music extends
const AMBIENT_OVERLAP_SEC = 6.0;    // start overlapping into next ambient track before end
const PURSUIT_FADE_IN_SEC = 1.6;    // dramatic fade into pursuit
const PURSUIT_FADE_OUT_SEC = 4.5;   // progressive fade out of pursuit back to ambient
const TRACK_FADE_SEC = 4.5;         // overlap crossfade between ambient tracks
const DANGER_HOLD_SEC = 4.0;        // brief hold after pursuit ends before fading back
const HURT_HOLD_SEC = 6.0;          // brief hold after taking damage before fading back

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function normalizeEpoch(raw) {
  const e = String(raw || 'mesopotamia').toLowerCase().trim();
  if (e === 'urss' || e === 'ussr' || e === 'soviet' || e === 'sovietico' || e === 'union_sovietica') {
    return 'urss';
  }
  if (e === 'mesopotamia' || e === 'meso' || e === '') {
    return 'mesopotamia';
  }
  return null;
}

function formatTrackName(filename) {
  let name = String(filename || '').split('/').pop().split('\\').pop();
  name = name.replace(/\.(mp3|ogg|wav|m4a)$/i, '');
  name = name.replace(/\s*\([0-9a-f]{6,}\)\s*$/i, '');
  name = name.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return name || 'Música';
}

function readStoredVolume() {
  try {
    const rawM = localStorage.getItem(AUDIO_MASTER_KEY);
    const rawMu = localStorage.getItem(AUDIO_MUSIC_KEY);
    const m = rawM === null || rawM === '' ? DEFAULT_MASTER : Number(rawM);
    const mu = rawMu === null || rawMu === '' ? DEFAULT_MUSIC : Number(rawMu);
    const masterNorm = clamp01((Number.isFinite(m) ? m : DEFAULT_MASTER) / 100);
    const musicNorm = clamp01((Number.isFinite(mu) ? mu : DEFAULT_MUSIC) / 100);
    return masterNorm * musicNorm;
  } catch (e) {
    return (DEFAULT_MASTER / 100) * (DEFAULT_MUSIC / 100);
  }
}

export function createMusicManager() {
  let targetVolume = readStoredVolume();
  let activeEpochKey = null;

  // Per-epoch discovered track lists
  const epochStates = {};
  for (const [key, cfg] of Object.entries(EPOCH_CONFIG)) {
    epochStates[key] = {
      cfg,
      trackList: cfg.defaults.slice(),
      loaded: false,
      loading: false,
    };
  }

  let ambientAudios = null;
  let pursuitAudio = null;
  let ambientGains = [];
  let pursuitGain = 0;

  let activeAmbientIdx = 0;
  let inPursuitMode = false;
  let dangerHoldTimer = 0;
  let startDelayRemaining = START_DELAY_SEC;
  let menuFadeStarted = false;
  let lastHp = null;
  let _isPlaying = false;

  // HUD element state
  let hudEl = null;
  let hudTextEl = null;
  let lastShownTitle = '';

  function ensureHud() {
    if (typeof document === 'undefined') return null;
    if (hudEl && hudEl.isConnected) return hudEl;
    let el = document.getElementById('meso-now-playing');
    if (!el) {
      el = document.createElement('div');
      el.id = 'meso-now-playing';
      el.setAttribute('aria-live', 'polite');
      el.style.cssText = [
        'position:fixed',
        'left:16px',
        'bottom:16px',
        'z-index:9000',
        'display:flex',
        'align-items:center',
        'gap:8px',
        'padding:6px 12px',
        'border-radius:999px',
        'background:rgba(20,14,8,0.72)',
        'border:1px solid rgba(212,175,95,0.42)',
        'color:#F5E2B8',
        'font:500 12px/1.2 "Segoe UI", system-ui, sans-serif',
        'letter-spacing:0.03em',
        'backdrop-filter:blur(6px)',
        'pointer-events:none',
        'opacity:0',
        'transform:translateY(6px)',
        'transition:opacity 0.55s ease, transform 0.55s ease',
        'box-shadow:0 4px 14px rgba(0,0,0,0.35)',
      ].join(';');
      const icon = document.createElement('span');
      icon.textContent = '♪';
      icon.style.cssText = 'color:#E4BE67;font-size:13px;line-height:1;';
      const label = document.createElement('span');
      label.className = 'meso-now-playing__title';
      el.appendChild(icon);
      el.appendChild(label);
      document.body.appendChild(el);
    }
    hudEl = el;
    hudTextEl = el.querySelector('.meso-now-playing__title') || el;
    return hudEl;
  }

  function updateHud(visible, title) {
    const el = ensureHud();
    if (!el || !hudTextEl) return;
    if (visible && title) {
      if (lastShownTitle !== title) {
        lastShownTitle = title;
        hudTextEl.textContent = title;
      }
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    } else {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
    }
  }

  async function discoverTracksForEpoch(epochKey) {
    const st = epochStates[epochKey];
    if (!st || st.loaded || st.loading) return;
    st.loading = true;
    let found = null;

    // 1. Dynamic listing via dev-server endpoint (auto-detects any dropped audio file)
    try {
      const res = await fetch('/api/music-list?folder=' + encodeURIComponent(st.cfg.folder), { cache: 'no-store' });
      if (res && res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.files) && data.files.length > 0) {
          found = data.files;
        }
      }
    } catch (e) {}

    // 2. Fallback manifest (for static/Tauri builds)
    if (!found) {
      try {
        const res = await fetch(st.cfg.dir + 'playlist.json', { cache: 'no-store' });
        if (res && res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            found = data.filter((x) => typeof x === 'string' && x.trim());
          }
        }
      } catch (e) {}
    }

    if (found && found.length > 0) {
      const changed = found.length !== st.trackList.length || found.some((f, i) => f !== st.trackList[i]);
      if (changed) {
        if (activeEpochKey === epochKey && ambientAudios) {
          // Append newly discovered tracks without interrupting playback
          const existing = new Set(st.trackList);
          for (const f of found) {
            if (!existing.has(f)) {
              st.trackList.push(f);
              ambientGains.push(0);
              const a = new Audio(st.cfg.dir + encodeURIComponent(f));
              a.preload = 'auto';
              a.loop = false;
              a.volume = 0;
              ambientAudios.push(a);
            }
          }
        } else {
          st.trackList = found;
        }
      }
    }

    st.loaded = true;
    st.loading = false;
  }

  function releaseCurrentAudio() {
    if (ambientAudios) {
      for (const a of ambientAudios) {
        if (!a) continue;
        a.volume = 0;
        safePause(a);
        try { a.currentTime = 0; } catch (e) {}
      }
    }
    if (pursuitAudio) {
      pursuitAudio.volume = 0;
      safePause(pursuitAudio);
      try { pursuitAudio.currentTime = 0; } catch (e) {}
    }
    ambientAudios = null;
    pursuitAudio = null;
    ambientGains = [];
    pursuitGain = 0;
    activeAmbientIdx = 0;
  }

  function ensureEpochTracks(epochKey) {
    const st = epochStates[epochKey];
    if (!st) return false;
    if (!st.loaded && !st.loading) {
      discoverTracksForEpoch(epochKey);
    }
    if (activeEpochKey !== epochKey) {
      releaseCurrentAudio();
      activeEpochKey = epochKey;
      inPursuitMode = false;
      dangerHoldTimer = 0;
    }
    if (ambientAudios && pursuitAudio) return true;
    ambientAudios = st.trackList.map((file) => {
      const a = new Audio(st.cfg.dir + encodeURIComponent(file));
      a.preload = 'auto';
      a.loop = false;
      a.volume = 0;
      return a;
    });
    ambientGains = st.trackList.map(() => 0);
    pursuitAudio = new Audio(st.cfg.pursuit);
    pursuitAudio.preload = 'auto';
    pursuitAudio.loop = true;
    pursuitAudio.volume = 0;
    return true;
  }

  function safePlay(audio) {
    if (!audio || !audio.paused) return;
    try {
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (e) {}
  }

  function safePause(audio) {
    if (!audio || audio.paused) return;
    try {
      audio.pause();
    } catch (e) {}
  }

  function setVolume(masterNorm, musicNorm) {
    targetVolume = clamp01(masterNorm) * clamp01(musicNorm);
    applyVolumes();
  }

  function applyVolumes() {
    if (!ambientAudios || !pursuitAudio) return;
    for (let i = 0; i < ambientAudios.length; i++) {
      const g = clamp01(ambientGains[i]);
      const a = ambientAudios[i];
      if (!a) continue;
      if (g > 0.002 && targetVolume > 0.001) {
        a.volume = clamp01(g * targetVolume);
        safePlay(a);
      } else {
        a.volume = 0;
        if (g <= 0.001) safePause(a);
      }
    }
    const pg = clamp01(pursuitGain);
    if (pg > 0.002 && targetVolume > 0.001) {
      pursuitAudio.volume = clamp01(pg * targetVolume);
      safePlay(pursuitAudio);
    } else {
      pursuitAudio.volume = 0;
      if (pg <= 0.001) {
        safePause(pursuitAudio);
        if (!inPursuitMode && pursuitAudio.currentTime > 0) {
          try { pursuitAudio.currentTime = 0; } catch (e) {}
        }
      }
    }
  }

  function unlock() {
    targetVolume = readStoredVolume();
    for (const key of Object.keys(EPOCH_CONFIG)) {
      discoverTracksForEpoch(key);
    }
    applyVolumes();
  }

  function stopAll() {
    _isPlaying = false;
    inPursuitMode = false;
    dangerHoldTimer = 0;
    startDelayRemaining = START_DELAY_SEC;
    menuFadeStarted = false;
    releaseCurrentAudio();
    activeEpochKey = null;
    updateHud(false, '');
  }

  function update(dt, opts = {}) {
    const safeDt = Math.max(0.001, Math.min(0.25, Number(dt) || 0.016));
    const epochKey = normalizeEpoch(opts.epoch);
    const shouldPlay = !!opts.active && !!epochKey;

    // Detect HP drop -> treat as hurt
    let hpDropped = false;
    if (typeof opts.playerHp === 'number' && Number.isFinite(opts.playerHp)) {
      if (lastHp !== null && opts.playerHp < lastHp - 0.01) {
        hpDropped = true;
      }
      lastHp = opts.playerHp;
    }

    if (!shouldPlay) {
      updateHud(false, '');
      if (_isPlaying || pursuitGain > 0 || ambientGains.some((g) => g > 0)) {
        const fadeStep = safeDt / 1.5;
        for (let i = 0; i < ambientGains.length; i++) {
          ambientGains[i] = Math.max(0, ambientGains[i] - fadeStep);
        }
        pursuitGain = Math.max(0, pursuitGain - fadeStep);
        applyVolumes();
        if (pursuitGain <= 0.001 && ambientGains.every((g) => g <= 0.001)) {
          _isPlaying = false;
        }
      }
      return;
    }

    ensureEpochTracks(epochKey);
    const st = epochStates[epochKey];

    // Delay in-game music by ~4.5s so menu music extends smoothly into the start of the match
    if (startDelayRemaining > 0) {
      startDelayRemaining = Math.max(0, startDelayRemaining - safeDt);
      if (!menuFadeStarted && startDelayRemaining <= START_DELAY_SEC * 0.65) {
        menuFadeStarted = true;
        try {
          if (typeof window.fadeOutMenuMusic === 'function') {
            window.fadeOutMenuMusic(Math.max(1200, Math.round(startDelayRemaining * 1000)));
          }
        } catch (e) {}
      }
      updateHud(false, '');
      return;
    }

    // Ensure menu music is fully stopped once gameplay music takes over
    if (typeof window.stopMenuMusic === 'function') {
      try {
        if (window._menuMusicActive) window.stopMenuMusic();
      } catch (e) {}
    }

    _isPlaying = true;

    // Refresh danger/pursuit hold timer
    if (hpDropped || opts.isHurt) {
      dangerHoldTimer = Math.max(dangerHoldTimer, HURT_HOLD_SEC);
    } else if (opts.inPursuit) {
      dangerHoldTimer = Math.max(dangerHoldTimer, DANGER_HOLD_SEC);
    } else if (dangerHoldTimer > 0) {
      dangerHoldTimer = Math.max(0, dangerHoldTimer - safeDt);
    }

    inPursuitMode = dangerHoldTimer > 0;

    // Auto-switch ambient track with overlap when approaching the end of the current track
    const curAudio = ambientAudios[activeAmbientIdx];
    if (curAudio && !inPursuitMode && ambientAudios.length > 0) {
      const dur = curAudio.duration;
      const t = curAudio.currentTime || 0;
      const nearEnd = Number.isFinite(dur) && dur > AMBIENT_OVERLAP_SEC + 2 && (dur - t) <= AMBIENT_OVERLAP_SEC;
      if (curAudio.ended || nearEnd) {
        const nextIdx = (activeAmbientIdx + 1) % ambientAudios.length;
        const nextAudio = ambientAudios[nextIdx];
        if (nextAudio) {
          try {
            if (nextAudio.ended || (Number.isFinite(nextAudio.duration) && nextAudio.currentTime > nextAudio.duration - 2)) {
              nextAudio.currentTime = 0;
            }
          } catch (e) {}
          activeAmbientIdx = nextIdx;
        }
      }
    }

    // Smooth progressive crossfade
    if (inPursuitMode) {
      pursuitGain = Math.min(1, pursuitGain + safeDt / PURSUIT_FADE_IN_SEC);
      const outStep = safeDt / PURSUIT_FADE_IN_SEC;
      for (let i = 0; i < ambientGains.length; i++) {
        ambientGains[i] = Math.max(0, ambientGains[i] - outStep);
      }
    } else {
      pursuitGain = Math.max(0, pursuitGain - safeDt / PURSUIT_FADE_OUT_SEC);
      const inStep = safeDt / TRACK_FADE_SEC;
      for (let i = 0; i < ambientGains.length; i++) {
        if (i === activeAmbientIdx) {
          ambientGains[i] = Math.min(1, ambientGains[i] + inStep);
        } else {
          ambientGains[i] = Math.max(0, ambientGains[i] - inStep);
        }
      }
    }

    applyVolumes();

    // Update HUD: show ONLY for normal in-game ambient tracks (never menu or pursuit)
    const activeGain = ambientGains[activeAmbientIdx] || 0;
    const showHud = !inPursuitMode && pursuitGain < 0.25 && activeGain > 0.12 && targetVolume > 0.001;
    const currentFile = (st && st.trackList[activeAmbientIdx]) || '';
    updateHud(showHud, showHud ? formatTrackName(currentFile) : '');
  }

  // Kick off discovery for all epochs immediately
  for (const key of Object.keys(EPOCH_CONFIG)) {
    discoverTracksForEpoch(key);
  }

  return {
    unlock,
    update,
    setVolume,
    stopAll,
    getTrackList: (epoch) => {
      const k = normalizeEpoch(epoch || activeEpochKey || 'mesopotamia');
      return k && epochStates[k] ? epochStates[k].trackList.slice() : [];
    },
    getState: () => {
      const st = activeEpochKey ? epochStates[activeEpochKey] : null;
      return {
        active: _isPlaying,
        epoch: activeEpochKey,
        inPursuitMode,
        activeAmbientIdx,
        currentTrack: st ? (st.trackList[activeAmbientIdx] || '') : '',
        ambientGains: ambientGains.slice(),
        pursuitGain,
        targetVolume,
        dangerHoldTimer,
        startDelayRemaining,
      };
    },
  };
}
