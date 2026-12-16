/* ═══════════════════════════════════════════════════════════════════════════
   CONTROLES MÓVILES — MesoBuilder
   ---------------------------------------------------------------------------
   Detecta automáticamente si el juego se lanza desde un dispositivo móvil o
   táctil y muestra controles adaptados durante el gameplay:
     · Joystick virtual (izquierda) → movimiento WASD (touchKeyState)
     · Botones de acción (derecha)  → Interactuar (E), Acción (1), Saltar (Space),
                                      Correr (Shift toggle), Sigilo (Ctrl toggle),
                                      Menú de acciones (V)
     · Utilidades superiores        → Zoom (- / +), Inventario (I), Mapa (M), Pausa (Esc)

   Se oculta automáticamente en menús, cinemáticas, diálogos, pausa, ajustes,
   inventario, ficha de personaje, mapa cenital, observatorio, portal y edición.
   API pública: window.MESO_MOBILE_CONTROLS
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const MOBILE_UA_RE = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet|Silk|Kindle/i;
  const JOYSTICK_DEADZONE = 0.22;
  const JOYSTICK_MAX_OFFSET = 42;
  const POLL_INTERVAL_MS = 140;

  let forcedMode = null; // null = auto, true = forzar móvil, false = forzar escritorio
  let rootEl = null;
  let styleEl = null;
  let joystickBaseEl = null;
  let joystickKnobEl = null;
  let sprintBtnEl = null;
  let crouchBtnEl = null;
  let activePointerId = null;
  let joystickCenter = { x: 0, y: 0 };
  let sprintToggled = false;
  let crouchToggled = false;
  let controlsVisible = false;
  let pollTimer = 0;

  const activeJoyKeys = { KeyW: false, KeyA: false, KeyS: false, KeyD: false };
  const heldButtons = new Map(); // buttonEl -> { key, code }

  function detectMobileDevice() {
    if (forcedMode !== null) return forcedMode;
    try {
      if (navigator.userAgentData && navigator.userAgentData.mobile === true) {
        return true;
      }
      const ua = navigator.userAgent || '';
      if (MOBILE_UA_RE.test(ua)) return true;
      // iPadOS suele reportar UA de Macintosh pero tiene múltiples puntos táctiles.
      const isIPadOS = /Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1;
      if (isIPadOS) return true;

      const hasTouch = (navigator.maxTouchPoints || 0) > 0 || ('ontouchstart' in window);
      const coarseNoHover = window.matchMedia &&
        window.matchMedia('(pointer: coarse) and (hover: none)').matches;
      if (hasTouch && coarseNoHover) return true;
    } catch (_) {}
    return false;
  }

  function getBridge() {
    return window.__mesoTouchInput || null;
  }

  function dispatchKey(key, code, type) {
    const bridge = getBridge();
    if (bridge && typeof bridge.dispatchKey === 'function') {
      bridge.dispatchKey(key, code, type);
      return;
    }
    try {
      document.dispatchEvent(new KeyboardEvent(type, {
        key: key,
        code: code,
        bubbles: true,
        cancelable: true
      }));
    } catch (_) {}
  }

  function setMoveKey(code, pressed) {
    const bridge = getBridge();
    if (bridge && typeof bridge.setMoveKey === 'function') {
      bridge.setMoveKey(code, pressed);
    }
  }

  function isOverlayOpen() {
    try {
      const pauseMenu = document.getElementById('pause-menu');
      if (pauseMenu && pauseMenu.classList.contains('visible')) return true;

      const settingsModal = document.getElementById('settings-modal');
      if (settingsModal && settingsModal.classList.contains('is-open')) return true;

      const invPanel = document.getElementById('inventory-panel');
      if (invPanel && invPanel.style.display && invPanel.style.display !== 'none') return true;

      const pixiHud = window.MESO_PIXI_HUD;
      if (pixiHud) {
        if (typeof pixiHud.isPauseOpen === 'function' && pixiHud.isPauseOpen()) return true;
        if (typeof pixiHud.isCharOpen === 'function' && pixiHud.isCharOpen()) return true;
      }
    } catch (_) {}
    return false;
  }

  function shouldShowControls() {
    if (!detectMobileDevice()) return false;
    if (!window._gameStarted) return false;
    if (document.hidden) return false;
    if (isOverlayOpen()) return false;
    const bridge = getBridge();
    if (bridge && typeof bridge.canShow === 'function') {
      return !!bridge.canShow();
    }
    return true;
  }

  function resetJoystickVisual() {
    if (joystickKnobEl) {
      joystickKnobEl.style.transform = 'translate3d(0, 0, 0)';
    }
    if (joystickBaseEl) {
      joystickBaseEl.classList.remove('is-active');
    }
  }

  function applyJoystickVector(nx, ny) {
    const nextW = ny < -JOYSTICK_DEADZONE;
    const nextS = ny > JOYSTICK_DEADZONE;
    const nextA = nx < -JOYSTICK_DEADZONE;
    const nextD = nx > JOYSTICK_DEADZONE;

    const pairs = [
      ['KeyW', nextW],
      ['KeyS', nextS],
      ['KeyA', nextA],
      ['KeyD', nextD]
    ];
    for (let i = 0; i < pairs.length; i++) {
      const code = pairs[i][0];
      const pressed = pairs[i][1];
      if (activeJoyKeys[code] !== pressed) {
        activeJoyKeys[code] = pressed;
        setMoveKey(code, pressed);
      }
    }
  }

  function releaseAllInputs(resetToggles) {
    activePointerId = null;
    applyJoystickVector(0, 0);
    resetJoystickVisual();

    heldButtons.forEach((info, btn) => {
      try { btn.classList.remove('is-pressed'); } catch (_) {}
      dispatchKey(info.key, info.code, 'keyup');
    });
    heldButtons.clear();

    if (resetToggles) {
      if (sprintToggled) {
        sprintToggled = false;
        setMoveKey('ShiftLeft', false);
        if (sprintBtnEl) sprintBtnEl.classList.remove('is-toggled');
      }
      if (crouchToggled) {
        crouchToggled = false;
        setMoveKey('ControlLeft', false);
        if (crouchBtnEl) crouchBtnEl.classList.remove('is-toggled');
      }
    }
    const bridge = getBridge();
    if (resetToggles && bridge && typeof bridge.clearMoveKeys === 'function') {
      bridge.clearMoveKeys();
    }
  }

  function injectStyles() {
    if (styleEl) return;
    styleEl = document.createElement('style');
    styleEl.id = 'mobile-controls-style';
    styleEl.textContent = `
      body.is-mobile-device #game-canvas {
        touch-action: none;
        -webkit-user-select: none;
        user-select: none;
        -webkit-touch-callout: none;
      }

      #mobile-controls-root {
        position: fixed;
        inset: 0;
        z-index: 9500;
        pointer-events: none;
        display: none;
        font-family: var(--k-font-ui, 'Segoe UI', system-ui, sans-serif);
        -webkit-user-select: none;
        user-select: none;
        -webkit-touch-callout: none;
      }

      #mobile-controls-root.is-visible {
        display: block;
      }

      .mc-zone {
        position: absolute;
        pointer-events: none;
      }

      /* ── Utilidades superiores ─────────────────────────────────────────── */
      .mc-top-bar {
        top: max(12px, env(safe-area-inset-top));
        right: max(12px, env(safe-area-inset-right));
        display: flex;
        align-items: center;
        gap: 8px;
        pointer-events: none;
      }

      .mc-zoom-group {
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 2px;
        border-radius: 999px;
        background: rgba(14, 11, 8, 0.56);
        border: 1px solid rgba(210, 174, 98, 0.28);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        pointer-events: auto;
      }

      .mc-util-btn {
        pointer-events: auto;
        touch-action: none;
        width: 44px;
        height: 44px;
        min-width: 44px;
        min-height: 44px;
        border-radius: 50%;
        border: 1px solid rgba(210, 174, 98, 0.34);
        background: rgba(14, 11, 8, 0.62);
        color: var(--k-ink, #F2ECE1);
        font-size: 16px;
        font-weight: 600;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        margin: 0;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.36);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        transition: transform 90ms ease, background 120ms ease, border-color 120ms ease;
      }

      .mc-zoom-group .mc-util-btn {
        width: 38px;
        height: 38px;
        min-width: 38px;
        min-height: 38px;
        border: none;
        box-shadow: none;
        background: transparent;
        font-size: 20px;
      }

      .mc-util-btn.is-pressed {
        transform: scale(0.92);
        background: rgba(210, 174, 98, 0.26);
        border-color: var(--k-gold-lit, #F2DBA2);
      }

      /* ── Joystick izquierdo ────────────────────────────────────────────── */
      .mc-left-zone {
        left: max(18px, env(safe-area-inset-left));
        bottom: max(18px, env(safe-area-inset-bottom));
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
      }

      .mc-joystick {
        position: relative;
        width: 126px;
        height: 126px;
        border-radius: 50%;
        pointer-events: auto;
        touch-action: none;
        background: radial-gradient(circle at center, rgba(20, 16, 11, 0.42) 0%, rgba(12, 9, 6, 0.62) 100%);
        border: 1.5px solid rgba(210, 174, 98, 0.36);
        box-shadow:
          inset 0 0 24px rgba(0, 0, 0, 0.48),
          0 6px 20px rgba(0, 0, 0, 0.35);
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .mc-joystick::before {
        content: '';
        position: absolute;
        inset: 14px;
        border-radius: 50%;
        border: 1px dashed rgba(210, 174, 98, 0.18);
        pointer-events: none;
      }

      .mc-joystick.is-active {
        border-color: rgba(242, 219, 162, 0.68);
        background: radial-gradient(circle at center, rgba(46, 36, 22, 0.46) 0%, rgba(12, 9, 6, 0.66) 100%);
      }

      .mc-joystick-knob {
        width: 54px;
        height: 54px;
        border-radius: 50%;
        pointer-events: none;
        background: radial-gradient(circle at 35% 30%, rgba(242, 219, 162, 0.88) 0%, rgba(210, 174, 98, 0.72) 55%, rgba(132, 99, 44, 0.78) 100%);
        border: 1.5px solid rgba(255, 244, 214, 0.65);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
        transform: translate3d(0, 0, 0);
        will-change: transform;
      }

      .mc-joy-arrows {
        position: absolute;
        inset: 6px;
        pointer-events: none;
        color: rgba(242, 236, 225, 0.36);
        font-size: 10px;
      }
      .mc-joy-arrows span {
        position: absolute;
        line-height: 1;
      }
      .mc-joy-arrows .n { top: 2px; left: 50%; transform: translateX(-50%); }
      .mc-joy-arrows .s { bottom: 2px; left: 50%; transform: translateX(-50%); }
      .mc-joy-arrows .w { left: 4px; top: 50%; transform: translateY(-50%); }
      .mc-joy-arrows .e { right: 4px; top: 50%; transform: translateY(-50%); }

      /* ── Botones de acción (derecha) ───────────────────────────────────── */
      .mc-right-zone {
        right: max(18px, env(safe-area-inset-right));
        bottom: max(18px, env(safe-area-inset-bottom));
        width: 196px;
        height: 196px;
        pointer-events: none;
      }

      .mc-action-btn {
        position: absolute;
        pointer-events: auto;
        touch-action: none;
        border-radius: 50%;
        border: 1.5px solid rgba(210, 174, 98, 0.42);
        background: rgba(14, 11, 8, 0.64);
        color: var(--k-ink, #F2ECE1);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 1px;
        padding: 0;
        margin: 0;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        transition: transform 80ms ease, background 110ms ease, border-color 110ms ease, box-shadow 110ms ease;
      }

      .mc-action-btn .mc-btn-icon {
        font-size: 18px;
        line-height: 1;
        font-weight: 700;
      }

      .mc-action-btn .mc-btn-label {
        font-size: 9px;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: rgba(242, 236, 225, 0.82);
        line-height: 1.05;
      }

      .mc-action-btn.is-pressed {
        transform: scale(0.91);
        background: rgba(210, 174, 98, 0.3);
        border-color: var(--k-gold-lit, #F2DBA2);
      }

      .mc-action-btn.is-toggled {
        background: rgba(210, 174, 98, 0.28);
        border-color: var(--k-gold-lit, #F2DBA2);
        box-shadow: 0 0 0 2px rgba(242, 219, 162, 0.32), 0 6px 18px rgba(0, 0, 0, 0.42);
      }

      /* Posiciones ergonómicas en arco para el pulgar derecho */
      .mc-btn-interact {
        width: 72px;
        height: 72px;
        right: 4px;
        bottom: 10px;
        background: radial-gradient(circle at 35% 30%, rgba(210, 174, 98, 0.42) 0%, rgba(36, 27, 15, 0.82) 100%);
        border-color: rgba(242, 219, 162, 0.65);
      }
      .mc-btn-interact .mc-btn-icon {
        font-size: 22px;
        color: var(--k-gold-lit, #F2DBA2);
      }

      .mc-btn-attack {
        width: 58px;
        height: 58px;
        right: 88px;
        bottom: 8px;
      }

      .mc-btn-jump {
        width: 58px;
        height: 58px;
        right: 8px;
        bottom: 94px;
      }

      .mc-btn-sprint {
        width: 50px;
        height: 50px;
        right: 80px;
        bottom: 80px;
      }

      .mc-btn-crouch {
        width: 46px;
        height: 46px;
        right: 140px;
        bottom: 70px;
      }

      .mc-btn-actions {
        width: 46px;
        height: 46px;
        right: 68px;
        bottom: 142px;
      }

      @media (max-width: 420px) {
        .mc-joystick {
          width: 112px;
          height: 112px;
        }
        .mc-joystick-knob {
          width: 48px;
          height: 48px;
        }
        .mc-right-zone {
          transform: scale(0.92);
          transform-origin: bottom right;
        }
      }

      @media (max-height: 460px) {
        .mc-joystick {
          width: 108px;
          height: 108px;
        }
        .mc-joystick-knob {
          width: 46px;
          height: 46px;
        }
        .mc-right-zone {
          transform: scale(0.88);
          transform-origin: bottom right;
        }
        .mc-top-bar {
          top: max(8px, env(safe-area-inset-top));
        }
      }
    `;
    document.head.appendChild(styleEl);
  }

  function bindHoldButton(btn, key, code) {
    const start = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (heldButtons.has(btn)) return;
      try { btn.setPointerCapture(ev.pointerId); } catch (_) {}
      btn.classList.add('is-pressed');
      heldButtons.set(btn, { key, code });
      dispatchKey(key, code, 'keydown');
    };
    const end = (ev) => {
      if (!heldButtons.has(btn)) return;
      if (ev) {
        ev.preventDefault();
        ev.stopPropagation();
      }
      btn.classList.remove('is-pressed');
      heldButtons.delete(btn);
      dispatchKey(key, code, 'keyup');
    };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('lostpointercapture', end);
    btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }

  function bindTapButton(btn, onTap) {
    const start = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      btn.classList.add('is-pressed');
      onTap();
    };
    const end = () => {
      btn.classList.remove('is-pressed');
    };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('lostpointercapture', end);
    btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }

  function bindToggleButton(btn, getState, setState) {
    btn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const next = !getState();
      setState(next);
      btn.classList.toggle('is-toggled', next);
    });
    btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }

  function makeActionButton(className, icon, label, ariaLabel) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mc-action-btn ' + className;
    btn.setAttribute('aria-label', ariaLabel || label);
    btn.innerHTML =
      '<span class="mc-btn-icon" aria-hidden="true">' + icon + '</span>' +
      '<span class="mc-btn-label">' + label + '</span>';
    return btn;
  }

  function makeUtilButton(text, ariaLabel) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mc-util-btn';
    btn.setAttribute('aria-label', ariaLabel);
    btn.textContent = text;
    return btn;
  }

  function updateJoystickFromPointer(clientX, clientY) {
    const dx = clientX - joystickCenter.x;
    const dy = clientY - joystickCenter.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(JOYSTICK_MAX_OFFSET, dist);
    const angle = dist > 0.0001 ? Math.atan2(dy, dx) : 0;
    const ox = Math.cos(angle) * clampedDist;
    const oy = Math.sin(angle) * clampedDist;

    if (joystickKnobEl) {
      joystickKnobEl.style.transform = 'translate3d(' + ox.toFixed(1) + 'px, ' + oy.toFixed(1) + 'px, 0)';
    }

    const nx = ox / JOYSTICK_MAX_OFFSET;
    const ny = oy / JOYSTICK_MAX_OFFSET;
    applyJoystickVector(nx, ny);
  }

  function createDom() {
    if (rootEl) return;
    injectStyles();

    rootEl = document.createElement('div');
    rootEl.id = 'mobile-controls-root';
    rootEl.setAttribute('aria-label', 'Controles táctiles');

    // ── Utilidades superiores ──────────────────────────────────────────────
    const topBar = document.createElement('div');
    topBar.className = 'mc-zone mc-top-bar';

    const zoomGroup = document.createElement('div');
    zoomGroup.className = 'mc-zoom-group';
    const zoomOutBtn = makeUtilButton('−', 'Alejar cámara');
    const zoomInBtn = makeUtilButton('+', 'Acercar cámara');
    bindTapButton(zoomOutBtn, () => {
      const bridge = getBridge();
      if (bridge && typeof bridge.adjustZoom === 'function') bridge.adjustZoom(0.86);
    });
    bindTapButton(zoomInBtn, () => {
      const bridge = getBridge();
      if (bridge && typeof bridge.adjustZoom === 'function') bridge.adjustZoom(1.16);
    });
    zoomGroup.appendChild(zoomOutBtn);
    zoomGroup.appendChild(zoomInBtn);

    const invBtn = makeUtilButton('🎒', 'Inventario');
    invBtn.style.fontSize = '17px';
    bindTapButton(invBtn, () => {
      dispatchKey('i', 'KeyI', 'keydown');
      dispatchKey('i', 'KeyI', 'keyup');
    });

    const mapBtn = makeUtilButton('🗺', 'Mapa');
    mapBtn.style.fontSize = '16px';
    bindTapButton(mapBtn, () => {
      dispatchKey('m', 'KeyM', 'keydown');
      dispatchKey('m', 'KeyM', 'keyup');
    });

    const pauseBtn = makeUtilButton('❚❚', 'Pausa');
    pauseBtn.style.fontSize = '13px';
    bindTapButton(pauseBtn, () => {
      dispatchKey('Escape', 'Escape', 'keydown');
      dispatchKey('Escape', 'Escape', 'keyup');
    });

    topBar.appendChild(zoomGroup);
    topBar.appendChild(invBtn);
    topBar.appendChild(mapBtn);
    topBar.appendChild(pauseBtn);
    rootEl.appendChild(topBar);

    // ── Zona izquierda: Joystick virtual ───────────────────────────────────
    const leftZone = document.createElement('div');
    leftZone.className = 'mc-zone mc-left-zone';

    joystickBaseEl = document.createElement('div');
    joystickBaseEl.className = 'mc-joystick';
    joystickBaseEl.setAttribute('role', 'application');
    joystickBaseEl.setAttribute('aria-label', 'Joystick de movimiento');
    joystickBaseEl.innerHTML =
      '<div class="mc-joy-arrows" aria-hidden="true">' +
        '<span class="n">▲</span>' +
        '<span class="s">▼</span>' +
        '<span class="w">◀</span>' +
        '<span class="e">▶</span>' +
      '</div>' +
      '<div class="mc-joystick-knob"></div>';
    joystickKnobEl = joystickBaseEl.querySelector('.mc-joystick-knob');

    joystickBaseEl.addEventListener('pointerdown', (ev) => {
      if (activePointerId !== null) return;
      ev.preventDefault();
      ev.stopPropagation();
      activePointerId = ev.pointerId;
      try { joystickBaseEl.setPointerCapture(ev.pointerId); } catch (_) {}
      const rect = joystickBaseEl.getBoundingClientRect();
      joystickCenter = {
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.5
      };
      joystickBaseEl.classList.add('is-active');
      updateJoystickFromPointer(ev.clientX, ev.clientY);
    });

    joystickBaseEl.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== activePointerId) return;
      ev.preventDefault();
      ev.stopPropagation();
      updateJoystickFromPointer(ev.clientX, ev.clientY);
    });

    const endJoystick = (ev) => {
      if (ev && ev.pointerId !== activePointerId) return;
      activePointerId = null;
      applyJoystickVector(0, 0);
      resetJoystickVisual();
    };
    joystickBaseEl.addEventListener('pointerup', endJoystick);
    joystickBaseEl.addEventListener('pointercancel', endJoystick);
    joystickBaseEl.addEventListener('lostpointercapture', endJoystick);
    joystickBaseEl.addEventListener('contextmenu', (ev) => ev.preventDefault());

    leftZone.appendChild(joystickBaseEl);
    rootEl.appendChild(leftZone);

    // ── Zona derecha: Botones de acción ────────────────────────────────────
    const rightZone = document.createElement('div');
    rightZone.className = 'mc-zone mc-right-zone';

    const interactBtn = makeActionButton('mc-btn-interact', 'E', 'Acción', 'Interactuar');
    bindHoldButton(interactBtn, 'e', 'KeyE');

    const attackBtn = makeActionButton('mc-btn-attack', '⚔', 'Usar', 'Atacar o usar herramienta');
    bindHoldButton(attackBtn, '1', 'Digit1');

    const jumpBtn = makeActionButton('mc-btn-jump', '⤒', 'Saltar', 'Saltar');
    bindHoldButton(jumpBtn, ' ', 'Space');

    sprintBtnEl = makeActionButton('mc-btn-sprint', '»', 'Correr', 'Alternar correr');
    bindToggleButton(
      sprintBtnEl,
      () => sprintToggled,
      (active) => {
        sprintToggled = active;
        setMoveKey('ShiftLeft', active);
      }
    );

    crouchBtnEl = makeActionButton('mc-btn-crouch', '⌵', 'Sigilo', 'Alternar sigilo');
    bindToggleButton(
      crouchBtnEl,
      () => crouchToggled,
      (active) => {
        crouchToggled = active;
        setMoveKey('ControlLeft', active);
      }
    );

    const actionsBtn = makeActionButton('mc-btn-actions', '◎', 'Menú', 'Menú radial de acciones');
    bindHoldButton(actionsBtn, 'v', 'KeyV');

    rightZone.appendChild(interactBtn);
    rightZone.appendChild(attackBtn);
    rightZone.appendChild(jumpBtn);
    rightZone.appendChild(sprintBtnEl);
    rightZone.appendChild(crouchBtnEl);
    rightZone.appendChild(actionsBtn);
    rootEl.appendChild(rightZone);

    document.body.appendChild(rootEl);
  }

  function syncBodyClass() {
    const mobile = detectMobileDevice();
    if (document.body) {
      document.body.classList.toggle('is-mobile-device', mobile);
    }
    return mobile;
  }

  function syncVisibility() {
    const mobile = syncBodyClass();
    const nextVisible = mobile && shouldShowControls();

    if (nextVisible && !rootEl) {
      createDom();
    }

    if (nextVisible !== controlsVisible) {
      controlsVisible = nextVisible;
      if (rootEl) {
        rootEl.classList.toggle('is-visible', nextVisible);
      }
      if (document.body) {
        document.body.classList.toggle('mobile-controls-active', nextVisible);
      }
      if (!nextVisible) {
        releaseAllInputs(true);
      }
    }
  }

  function startMonitoring() {
    if (pollTimer) return;
    pollTimer = setInterval(syncVisibility, POLL_INTERVAL_MS);
  }

  function init() {
    syncVisibility();
    startMonitoring();

    window.addEventListener('blur', () => releaseAllInputs(true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) releaseAllInputs(true);
      syncVisibility();
    });
    window.addEventListener('orientationchange', () => {
      releaseAllInputs(false);
      setTimeout(syncVisibility, 80);
    });
    window.addEventListener('resize', () => {
      syncVisibility();
    });
    if (window.matchMedia) {
      try {
        const mq = window.matchMedia('(pointer: coarse) and (hover: none)');
        if (mq.addEventListener) mq.addEventListener('change', syncVisibility);
        else if (mq.addListener) mq.addListener(syncVisibility);
      } catch (_) {}
    }
  }

  window.MESO_MOBILE_CONTROLS = {
    isMobile: detectMobileDevice,
    isVisible: () => controlsVisible,
    syncVisibility: syncVisibility,
    setForced: (flag) => {
      forcedMode = flag === null || flag === undefined ? null : !!flag;
      syncVisibility();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
