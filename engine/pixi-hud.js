// engine/pixi-hud.js
// GUI de estrategia mesopotámica construida con PixiJS v8 + @pixi/ui (PIXI.ui).
// Layout estratégico:
//   · Franja superior completa : Recursos + Vitales (ProgressBar)
//   · Placa central suspendida : Rango / Medallón de Día y Hora / Clima
//   · Columna vertical izq.    : Medallones circulares de acceso (Menú, Acciones, Ficha, Ayuda)
//   · Ventana derecha          : Panel ornamental «Objetivos» con separadores y ProgressBar
//   · Dock inferior            : Consola arquitectónica de Equipo, Habilidades y Crafteo
(function () {
  const PIXI_URL = 'node_modules/pixi.js/dist/pixi.min.js';
  const PIXI_UNSAFE_URL = 'node_modules/pixi.js/dist/packages/unsafe-eval.min.js';
  const TWEEDLE_URL = 'node_modules/tweedle.js/dist/tweedle.umd.min.js';
  const PIXI_UI_URL = 'node_modules/@pixi/ui/dist/pixi-ui.js';

  const FONT = 'Palatino Linotype, Book Antiqua, Palatino, Georgia, serif';

  const C = {
    slateDark: 0x0b0806,
    slateMid: 0x110d0a,
    headerBg: 0x18120d,
    cellBg: 0x140f0b,
    cellHover: 0x241b14,
    cellPress: 0x0a0806,
    btnBlue: 0x233b52,
    btnBlueHover: 0x315270,
    bronzeDark: 0x735d3b,
    bronze: 0xb39766,
    gold: 0xdfc286,
    goldBright: 0xf7e6be,
    ink: 0xf5eddc,
    dim: 0xc9bca4,
    hpGood: 0x5bc27e,
    hpMid: 0xdab248,
    hpLow: 0xd6534f,
    hunger: 0xd99b43,
    thirst: 0x4ea0e0,
    infect: 0x8fb046,
    track: 0x060504
  };

  let app = null;
  let initializing = false;
  let active = false;
  let failed = false;
  let canvasEl = null;
  let currentCallbacks = {};

  let objectivesCollapsed = false;
  let hotbarCollapsed = false;

  // Contenedores principales
  let root = null;
  let topStrip = null;
  let topStripBg = null;
  let vitalsGroup = null;
  let centerBanner = null;
  let leftRail = null;
  let objectivesWin = null;
  let objBody = null;
  let objWinBg = null;
  let bottomDock = null;
  let bottomInner = null;

  // Controles dinámicos
  let resBricksVal = null;
  let resWheatVal = null;
  let resPopVal = null;
  let hpBar = null;
  let hpVal = null;
  let hungerBar = null;
  let hungerVal = null;
  let thirstBar = null;
  let thirstVal = null;
  let infectGroup = null;
  let infectBar = null;
  let infectVal = null;

  let dayRing = null;
  let clockText = null;
  let dayText = null;
  let hitoText = null;
  let weatherText = null;

  let nextNameText = null;
  let nextCountText = null;
  let colonyBar = null;
  let objTitleText = null;
  let objSubText = null;

  let equipValText = null;
  let abilityButtons = [];
  let dockToggleLabel = null;

  // Modales PixiUI (Pausa y Ficha de Daño)
  let pauseOverlay = null;
  let pauseBox = null;
  let pauseAnim = { open: false, closing: false, progress: 0 };
  let pauseInfoText = null;
  let pauseVolText = null;
  let pauseVolSlider = null;
  let pauseMuteText = null;
  let pauseTimeText = null;
  let pauseCallbacks = {};

  let charOverlay = null;
  let charBox = null;
  let charAnim = { open: false, closing: false, progress: 0 };
  let charBodyGfx = null;
  let charVitalRings = [];
  let charLimbRows = [];
  let charSubText = null;
  let charNoteText = null;

  // Rueda radial de entidad en tiempo real
  let wheelContainer = null;
  let wheelRingGfx = null;
  let wheelPointerArc = null;
  let wheelCenterTitle = null;
  let wheelCenterSub = null;
  let wheelNodes = [];
  let wheelState = {
    open: false,
    closing: false,
    progress: 0,
    openedAt: 0,
    selectedIdx: -1,
    pointerAngle: -Math.PI / 2,
    smoothAngle: -Math.PI / 2,
    pointerX: 0,
    pointerY: 0,
    cx: 0,
    cy: 0,
    title: '',
    subtitle: '',
    getScreenCenter: null,
    options: []
  };

  const interactiveBounds = [];

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[data-pixi-hud-src="${src}"]`);
      if (existing) { resolve(); return; }
      const s = document.createElement('script');
      s.src = src;
      s.dataset.pixiHudSrc = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function makeStrategyFrame(w, h, fillAlpha = 0.80) {
    const g = new PIXI.Graphics();
    g.rect(0, 0, w, h).fill({ color: C.slateDark, alpha: fillAlpha });
    const headH = Math.min(26, h);
    g.rect(0, 0, w, headH).fill({ color: C.headerBg, alpha: Math.min(0.94, fillAlpha + 0.12) });
    // Trama sutil de piedra tallada en cabecera
    for (let y = 3; y < headH - 2; y += 4) {
      g.moveTo(4, y).lineTo(w - 4, y).stroke({ color: 0x000000, width: 0.7, alpha: 0.16 });
    }
    // Borde exterior bronce + filete interior
    g.rect(0.5, 0.5, w - 1, h - 1).stroke({ color: C.bronze, width: 1.3, alpha: 0.82 });
    g.rect(2.5, 2.5, w - 5, h - 5).stroke({ color: C.bronzeDark, width: 0.8, alpha: 0.52 });
    // Biselado 3D (luz arriba/izq, sombra abajo/der)
    g.moveTo(2, 1.5).lineTo(w - 2, 1.5).stroke({ color: C.goldBright, width: 0.9, alpha: 0.28 });
    g.moveTo(1.5, 2).lineTo(1.5, h - 2).stroke({ color: C.goldBright, width: 0.8, alpha: 0.18 });
    g.moveTo(2, h - 1.5).lineTo(w - 2, h - 1.5).stroke({ color: 0x000000, width: 1.1, alpha: 0.65 });
    // Remaches de bronce en las 4 esquinas
    const rSize = 3;
    [
      [2, 2], [w - 2 - rSize, 2],
      [2, h - 2 - rSize], [w - 2 - rSize, h - 2 - rSize]
    ].forEach(([rx, ry]) => {
      g.rect(rx, ry, rSize, rSize).fill({ color: C.gold, alpha: 0.85 });
    });
    return g;
  }

  function makeButtonRect(w, h, fill, alpha, border, borderAlpha) {
    const g = new PIXI.Graphics();
    g.roundRect(0, 0, w, h, 2).fill({ color: fill, alpha });
    g.roundRect(0.5, 0.5, w - 1, h - 1, 2).stroke({ color: border, width: 1.1, alpha: borderAlpha });
    // Biselado 3D sutil en botón
    g.moveTo(2, 1.5).lineTo(w - 2, 1.5).stroke({ color: C.goldBright, width: 0.8, alpha: 0.20 });
    g.moveTo(2, h - 1.5).lineTo(w - 2, h - 1.5).stroke({ color: 0x000000, width: 1, alpha: 0.55 });
    return g;
  }

  function makeCircleButtonView(r, fill, alpha, border, borderAlpha) {
    const g = new PIXI.Graphics();
    g.circle(r, r, r).fill({ color: fill, alpha });
    g.circle(r, r, r - 0.8).stroke({ color: border, width: 1.4, alpha: borderAlpha });
    g.circle(r, r, r - 3.2).stroke({ color: C.bronzeDark, width: 0.8, alpha: 0.45 });
    return g;
  }

  function makeProgressBar(w, h, fillColor) {
    const bg = new PIXI.Graphics()
      .roundRect(0, 0, w, h, 2)
      .fill({ color: C.track, alpha: 0.72 })
      .stroke({ color: C.bronzeDark, width: 0.9, alpha: 0.65 });
    const fill = new PIXI.Graphics()
      .roundRect(0, 0, w, h, 2)
      .fill({ color: fillColor, alpha: 0.95 });
    return new PIXI.ui.ProgressBar({
      bg,
      fill,
      fillPaddings: { top: 1, bottom: 1, left: 1, right: 1 },
      progress: 100
    });
  }

  function makeOrnamentalDivider(w, title) {
    const c = new PIXI.Container();
    const txt = new PIXI.Text({
      text: title,
      style: { fontFamily: FONT, fontSize: 11, fontWeight: '700', fill: C.gold, letterSpacing: 0.8 }
    });
    txt.anchor.set(0.5, 0.5);
    txt.position.set(w / 2, 7);
    const halfGap = Math.max(24, txt.width / 2 + 10);
    const line = new PIXI.Graphics();
    if (w / 2 - halfGap > 10) {
      const lx1 = w / 2 - halfGap;
      const rx0 = w / 2 + halfGap;
      line.moveTo(8, 7).lineTo(lx1, 7).stroke({ color: C.bronzeDark, width: 1, alpha: 0.82 });
      line.moveTo(rx0, 7).lineTo(w - 8, 7).stroke({ color: C.bronzeDark, width: 1, alpha: 0.82 });
      // Pequeños rombos ornamentales junto al texto
      line.poly([lx1 + 3, 5, lx1 + 5, 7, lx1 + 3, 9, lx1 + 1, 7]).fill({ color: C.gold, alpha: 0.78 });
      line.poly([rx0 - 3, 5, rx0 - 1, 7, rx0 - 3, 9, rx0 - 5, 7]).fill({ color: C.gold, alpha: 0.78 });
    }
    c.addChild(line, txt);
    return c;
  }

  function drawIcon(kind, color = C.goldBright) {
    const g = new PIXI.Graphics();
    if (kind === 'menu') {
      g.moveTo(-6, -4).lineTo(6, -4).moveTo(-6, 0).lineTo(6, 0).moveTo(-6, 4).lineTo(6, 4)
        .stroke({ color, width: 1.8, cap: 'round' });
    } else if (kind === 'actions') {
      // Estrella cardinal de 4 puntas (distinta del icono 'close')
      g.poly([0, -6.5, 1.8, -1.8, 6.5, 0, 1.8, 1.8, 0, 6.5, -1.8, 1.8, -6.5, 0, -1.8, -1.8])
        .fill({ color, alpha: 0.92 });
    } else if (kind === 'attack') {
      // Espada diagonal con guarda
      g.moveTo(-5.5, 5.5).lineTo(5.5, -5.5).stroke({ color, width: 2.1, cap: 'round' });
      g.moveTo(-3.2, -0.4).lineTo(0.4, 3.2).stroke({ color, width: 1.8, cap: 'round' });
      g.circle(-5.8, 5.8, 1.3).fill({ color });
    } else if (kind === 'question') {
      g.arc(0, -2.5, 3.3, Math.PI * 1.05, Math.PI * 0.2).stroke({ color, width: 1.6, cap: 'round' });
      g.moveTo(2.7, -0.7).lineTo(0.4, 1.4).lineTo(0, 2.8).stroke({ color, width: 1.6, cap: 'round' });
      g.circle(0, 5.5, 1.15).fill({ color });
    } else if (kind === 'pickup') {
      // Cesta / recogida con flecha hacia arriba
      g.moveTo(-5.5, 1).lineTo(-4, 5.5).lineTo(4, 5.5).lineTo(5.5, 1).stroke({ color, width: 1.5, cap: 'round', join: 'round' });
      g.moveTo(0, -5.5).lineTo(0, 2).stroke({ color, width: 1.6, cap: 'round' });
      g.moveTo(-2.8, -2.6).lineTo(0, -5.6).lineTo(2.8, -2.6).stroke({ color, width: 1.5, cap: 'round', join: 'round' });
    } else if (kind === 'gate') {
      // Portón / redil con postes y arco
      g.moveTo(-5.5, 5.5).lineTo(-5.5, -4.5).moveTo(5.5, 5.5).lineTo(5.5, -4.5)
        .moveTo(-5.5, -2).lineTo(5.5, -2).moveTo(-5.5, 2).lineTo(5.5, 2)
        .moveTo(-1.8, -4.5).lineTo(-1.8, 5.5).moveTo(1.8, -4.5).lineTo(1.8, 5.5)
        .stroke({ color, width: 1.4, cap: 'round' });
    } else if (kind === 'orders') {
      // Doble chevrón de mando / órdenes
      g.moveTo(-4.5, -1).lineTo(0, -5.2).lineTo(4.5, -1)
        .moveTo(-4.5, 3.8).lineTo(0, -0.4).lineTo(4.5, 3.8)
        .stroke({ color, width: 1.7, cap: 'round', join: 'round' });
    } else if (kind === 'bag') {
      // Bolsa / inventario
      g.roundRect(-5, -2.5, 10, 8, 2).stroke({ color, width: 1.5 });
      g.arc(0, -2.5, 2.8, Math.PI, 0).stroke({ color, width: 1.4 });
      g.circle(0, 1.5, 1.1).fill({ color });
    } else if (kind === 'trade') {
      // Moneda / rombo de trueque
      g.poly([0, -6, 5.5, 0, 0, 6, -5.5, 0]).stroke({ color, width: 1.5 });
      g.circle(0, 0, 1.8).fill({ color });
    } else if (kind === 'heal') {
      // Cruz médica de auxilio
      g.roundRect(-2, -5.5, 4, 11, 1).fill({ color });
      g.roundRect(-5.5, -2, 11, 4, 1).fill({ color });
    } else if (kind === 'food') {
      // Hoja / alimento
      g.poly([-5, 5, -3, -2, 5, -5, 2, 3]).stroke({ color, width: 1.4, join: 'round' });
      g.moveTo(-4.5, 4.5).lineTo(2.5, -2.5).stroke({ color, width: 1.1 });
    } else if (kind === 'char') {
      g.circle(0, -3.5, 3).stroke({ color, width: 1.6 });
      g.arc(0, 6, 5.5, Math.PI, 0).stroke({ color, width: 1.6 });
    } else if (kind === 'help') {
      g.circle(0, 0, 6).stroke({ color, width: 1.4 });
    } else if (kind === 'brick') {
      g.rect(-6, -4, 12, 8).stroke({ color, width: 1.4 });
      g.moveTo(-6, 0).lineTo(6, 0).moveTo(0, -4).lineTo(0, 0).moveTo(-3, 0).lineTo(-3, 4).moveTo(3, 0).lineTo(3, 4)
        .stroke({ color, width: 1.1 });
    } else if (kind === 'wheat') {
      g.moveTo(0, 6).lineTo(0, -5).stroke({ color, width: 1.5 });
      g.moveTo(0, -3).lineTo(-3.5, -5.5).moveTo(0, -3).lineTo(3.5, -5.5)
        .moveTo(0, 0.5).lineTo(-3.5, -2).moveTo(0, 0.5).lineTo(3.5, -2)
        .stroke({ color, width: 1.3, cap: 'round' });
    } else if (kind === 'pop') {
      g.circle(-2.5, -3, 2.3).fill({ color });
      g.roundRect(-6, 0.5, 7, 5, 2).fill({ color });
      g.circle(3.5, -2.2, 1.9).fill({ color, alpha: 0.78 });
      g.roundRect(1, 1, 5.5, 4.2, 1.8).fill({ color, alpha: 0.78 });
    } else if (kind === 'hit') {
      g.moveTo(-6, 6).lineTo(6, -6).moveTo(-4, 0).lineTo(0, 4).stroke({ color, width: 2, cap: 'round' });
    } else if (kind === 'dog') {
      g.ellipse(0, 2.5, 4, 3).fill({ color });
      g.circle(-4.5, -2, 1.5).circle(-1.5, -4.2, 1.5).circle(1.5, -4.2, 1.5).circle(4.5, -2, 1.5).fill({ color });
    } else if (kind === 'chop') {
      g.moveTo(-5, 6).lineTo(4, -5).stroke({ color, width: 2, cap: 'round' });
      g.poly([1, -6, 7, -3, 5, 2, 0, -2]).fill({ color });
    } else if (kind === 'craft') {
      g.moveTo(-4, 6).lineTo(3, -3).stroke({ color, width: 2, cap: 'round' });
      g.roundRect(-2, -7, 9.5, 4, 1).fill({ color });
    } else if (kind === 'eye') {
      g.ellipse(0, 0, 6.5, 4).stroke({ color, width: 1.5 });
      g.circle(0, 0, 2).fill({ color });
    } else if (kind === 'talk') {
      g.roundRect(-6, -5, 12, 8, 2).stroke({ color, width: 1.5 });
      g.poly([-2, 3, -4, 6.5, 1, 3]).fill({ color });
    } else if (kind === 'focus') {
      g.circle(0, 0, 5.5).stroke({ color, width: 1.4 });
      g.circle(0, 0, 1.8).fill({ color });
    } else if (kind === 'enter') {
      g.rect(-5, -6, 10, 12).stroke({ color, width: 1.4 });
      g.circle(2.5, 0, 1.2).fill({ color });
    } else if (kind === 'horse') {
      g.poly([-5, 5, -3, -3, 2, -6, 6, -3, 3, 0, 4, 5]).stroke({ color, width: 1.5 });
    } else if (kind === 'close') {
      g.moveTo(-4.5, -4.5).lineTo(4.5, 4.5).moveTo(4.5, -4.5).lineTo(-4.5, 4.5).stroke({ color, width: 1.8, cap: 'round' });
    }
    return g;
  }

  function buildUI() {
    const PIXI_UI = window.PIXI.ui;
    root = new PIXI.Container();
    app.stage.addChild(root);

    // ── 1. FRANJA SUPERIOR ESTRATÉGICA (0..W, h=30) ────────────────────────
    topStrip = new PIXI.Container();
    root.addChild(topStrip);

    topStripBg = new PIXI.Graphics();
    topStrip.addChild(topStripBg);

    const makeTopResource = (x, iconKind, label) => {
      const c = new PIXI.Container();
      c.position.set(x, 4);
      const ico = drawIcon(iconKind, C.gold);
      ico.position.set(10, 11);
      const lbl = new PIXI.Text({
        text: label,
        style: { fontFamily: FONT, fontSize: 9.5, fontWeight: '600', fill: C.dim }
      });
      lbl.position.set(21, 5);
      const val = new PIXI.Text({
        text: '0',
        style: { fontFamily: FONT, fontSize: 11.5, fontWeight: '700', fill: C.ink }
      });
      val.position.set(21 + lbl.width + 6, 4);
      c.addChild(ico, lbl, val);
      topStrip.addChild(c);
      return val;
    };

    resBricksVal = makeTopResource(12, 'brick', 'Adobes');
    resWheatVal = makeTopResource(112, 'wheat', 'Cebada');
    resPopVal = makeTopResource(216, 'pop', 'Pob.');

    // Vitales integrados en el extremo derecho de la franja superior
    vitalsGroup = new PIXI.Container();
    topStrip.addChild(vitalsGroup);

    const makeVitalItem = (x, label, color) => {
      const lbl = new PIXI.Text({
        text: label,
        style: { fontFamily: FONT, fontSize: 9, fontWeight: '700', fill: C.dim }
      });
      lbl.position.set(x, 9);
      const bar = makeProgressBar(58, 7, color);
      bar.position.set(x + 26, 11);
      const val = new PIXI.Text({
        text: '100',
        style: { fontFamily: FONT, fontSize: 10, fontWeight: '700', fill: C.ink }
      });
      val.position.set(x + 88, 8);
      vitalsGroup.addChild(lbl, bar, val);
      return { bar, val };
    };

    const hpItem = makeVitalItem(0, 'HP', C.hpGood);
    hpBar = hpItem.bar; hpVal = hpItem.val;
    const hItem = makeVitalItem(116, 'SAC', C.hunger);
    hungerBar = hItem.bar; hungerVal = hItem.val;
    const tItem = makeVitalItem(232, 'SED', C.thirst);
    thirstBar = tItem.bar; thirstVal = tItem.val;

    infectGroup = new PIXI.Container();
    infectGroup.visible = false;
    const infLbl = new PIXI.Text({ text: 'INF', style: { fontFamily: FONT, fontSize: 9, fontWeight: '700', fill: C.dim } });
    infLbl.position.set(-116, 9);
    infectBar = makeProgressBar(58, 7, C.infect);
    infectBar.position.set(-90, 11);
    infectVal = new PIXI.Text({ text: '0s', style: { fontFamily: FONT, fontSize: 10, fontWeight: '700', fill: C.ink } });
    infectVal.position.set(-28, 8);
    infectGroup.addChild(infLbl, infectBar, infectVal);
    vitalsGroup.addChild(infectGroup);

    // ── 2. PLACA CENTRAL SUSPENDIDA (Rango + Medallón Día/Hora + Clima) ───
    centerBanner = new PIXI.Container();
    root.addChild(centerBanner);

    const wings = new PIXI.Graphics();
    // Ala izquierda + derecha trapezoidales estilo Nebuchadnezzar
    wings.poly([-148, 0, 148, 0, 134, 24, -134, 24]).fill({ color: C.slateDark, alpha: 0.80 });
    wings.poly([-148, 0, 148, 0, 134, 24, -134, 24]).stroke({ color: C.bronze, width: 1.1, alpha: 0.72 });
    centerBanner.addChild(wings);

    hitoText = new PIXI.Text({
      text: 'ALDEA',
      style: { fontFamily: FONT, fontSize: 11.5, fontWeight: '700', fill: C.goldBright, letterSpacing: 1.4 }
    });
    hitoText.anchor.set(0.5, 0.5);
    hitoText.position.set(-88, 12);
    centerBanner.addChild(hitoText);

    weatherText = new PIXI.Text({
      text: 'DESPEJADO',
      style: { fontFamily: FONT, fontSize: 9.5, fontWeight: '700', fill: C.dim, letterSpacing: 0.6 }
    });
    weatherText.anchor.set(0.5, 0.5);
    weatherText.position.set(88, 12);
    centerBanner.addChild(weatherText);

    // Medallón central circular con CircularProgressBar de ciclo diario
    const medBack = new PIXI.Graphics()
      .circle(0, 14, 27)
      .fill({ color: C.slateMid, alpha: 0.90 })
      .stroke({ color: C.gold, width: 1.4, alpha: 0.80 });
    centerBanner.addChild(medBack);

    dayRing = new PIXI.ui.CircularProgressBar({
      backgroundColor: C.track,
      backgroundAlpha: 0.7,
      fillColor: C.gold,
      fillAlpha: 0.9,
      lineWidth: 3.5,
      radius: 23,
      value: 50,
      cap: 'round'
    });
    dayRing.position.set(0, 14);
    centerBanner.addChild(dayRing);

    clockText = new PIXI.Text({
      text: '09:00',
      style: { fontFamily: FONT, fontSize: 11, fontWeight: '700', fill: C.goldBright }
    });
    clockText.anchor.set(0.5);
    clockText.position.set(0, 9);
    centerBanner.addChild(clockText);

    dayText = new PIXI.Text({
      text: 'DÍA 1',
      style: { fontFamily: FONT, fontSize: 8, fontWeight: '700', fill: C.dim }
    });
    dayText.anchor.set(0.5);
    dayText.position.set(0, 21);
    centerBanner.addChild(dayText);

    // ── 3. COLUMNA VERTICAL IZQUIERDA DE MEDALLONES ──────────────────────
    leftRail = new PIXI.Container();
    leftRail.position.set(10, 40);
    root.addChild(leftRail);

    const railActions = [
      { icon: 'menu', tip: 'Menú', cb: () => currentCallbacks.onToggleMenu && currentCallbacks.onToggleMenu() },
      { icon: 'actions', tip: 'Acciones', cb: () => currentCallbacks.onOpenActions && currentCallbacks.onOpenActions() },
      { icon: 'char', tip: 'Ficha', cb: () => currentCallbacks.onOpenChar && currentCallbacks.onOpenChar() },
      { icon: 'help', tip: 'Ayuda', extraText: '?', cb: () => currentCallbacks.onHelp && currentCallbacks.onHelp() }
    ];
    railActions.forEach((ra, idx) => {
      const btn = new PIXI_UI.FancyButton({
        defaultView: makeCircleButtonView(16, C.slateMid, 0.82, C.bronze, 0.72),
        hoverView: makeCircleButtonView(16, C.cellHover, 0.94, C.goldBright, 0.95),
        pressedView: makeCircleButtonView(16, C.cellPress, 0.96, C.gold, 0.8),
        animations: { hover: { props: { scale: { x: 1.07, y: 1.07 } }, duration: 90 }, pressed: { props: { scale: { x: 0.94, y: 0.94 } }, duration: 70 } }
      });
      btn.position.set(0, idx * 38);
      if (ra.extraText) {
        const t = new PIXI.Text({ text: ra.extraText, style: { fontFamily: FONT, fontSize: 13, fontWeight: '700', fill: C.goldBright } });
        t.anchor.set(0.5);
        t.position.set(16, 16);
        btn.addChild(t);
      } else {
        const ico = drawIcon(ra.icon, C.goldBright);
        ico.position.set(16, 16);
        btn.addChild(ico);
      }
      btn.onPress.connect(ra.cb);
      leftRail.addChild(btn);
    });

    // ── 4. VENTANA DERECHA DE «Objetivos» (Estilo Estrategia) ────────────
    objectivesWin = new PIXI.Container();
    root.addChild(objectivesWin);

    const objW = 264;
    const drawObjWin = (collapsed) => {
      if (objWinBg) objWinBg.removeChildren();
      const h = collapsed ? 28 : 146;
      objWinBg.addChild(makeStrategyFrame(objW, h, 0.76));
    };

    objWinBg = new PIXI.Container();
    objectivesWin.addChild(objWinBg);
    drawObjWin(objectivesCollapsed);

    const objHeaderTitle = new PIXI.Text({
      text: 'Objetivos',
      style: { fontFamily: FONT, fontSize: 12.5, fontWeight: '700', fill: C.ink, letterSpacing: 0.6 }
    });
    objHeaderTitle.anchor.set(0.5, 0.5);
    objHeaderTitle.position.set(objW / 2, 13);
    objectivesWin.addChild(objHeaderTitle);

    const objToggleLbl = new PIXI.Text({ text: '▾', style: { fontFamily: FONT, fontSize: 11, fontWeight: '700', fill: C.goldBright } });
    const objToggleBtn = new PIXI_UI.FancyButton({
      defaultView: makeButtonRect(20, 18, C.cellBg, 0.75, C.bronzeDark, 0.65),
      hoverView: makeButtonRect(20, 18, C.cellHover, 0.92, C.goldBright, 0.85),
      pressedView: makeButtonRect(20, 18, C.cellPress, 0.95, C.gold, 0.7),
      text: objToggleLbl
    });
    objToggleBtn.position.set(objW - 25, 4);
    objToggleBtn.onPress.connect(() => {
      objectivesCollapsed = !objectivesCollapsed;
      objToggleLbl.text = objectivesCollapsed ? '▸' : '▾';
      objBody.visible = !objectivesCollapsed;
      drawObjWin(objectivesCollapsed);
      refreshHitRects();
    });
    objectivesWin.addChild(objToggleBtn);

    objBody = new PIXI.Container();
    objBody.position.set(0, 28);
    objectivesWin.addChild(objBody);

    const div1 = makeOrnamentalDivider(objW, 'Progreso');
    div1.position.set(0, 4);
    objBody.addChild(div1);

    nextNameText = new PIXI.Text({
      text: 'Siguiente: Villa',
      style: { fontFamily: FONT, fontSize: 10.5, fontWeight: '600', fill: C.dim }
    });
    nextNameText.position.set(12, 22);
    objBody.addChild(nextNameText);

    nextCountText = new PIXI.Text({
      text: '0/20',
      style: { fontFamily: FONT, fontSize: 10.5, fontWeight: '700', fill: C.goldBright }
    });
    nextCountText.anchor.set(1, 0);
    nextCountText.position.set(objW - 12, 22);
    objBody.addChild(nextCountText);

    colonyBar = makeProgressBar(objW - 24, 6, C.gold);
    colonyBar.position.set(12, 38);
    objBody.addChild(colonyBar);

    const div2 = makeOrnamentalDivider(objW, 'Misión activa');
    div2.position.set(0, 52);
    objBody.addChild(div2);

    objTitleText = new PIXI.Text({
      text: '▸ Asienta tu aldea',
      style: { fontFamily: FONT, fontSize: 11.5, fontWeight: '700', fill: C.goldBright, wordWrap: true, wordWrapWidth: objW - 24 }
    });
    objTitleText.position.set(12, 70);
    objBody.addChild(objTitleText);

    objSubText = new PIXI.Text({
      text: 'Objetivo 1 de 7',
      style: { fontFamily: FONT, fontSize: 10, fontWeight: '600', fill: C.dim }
    });
    objSubText.position.set(12, 94);
    objBody.addChild(objSubText);

    // ── 5. DOCK INFERIOR ESTRATÉGICO CON MEDALLONES ANIMADOS ──────────────
    bottomDock = new PIXI.Container();
    root.addChild(bottomDock);

    bottomInner = new PIXI.Container();
    bottomDock.addChild(bottomInner);

    const dockW = 392;
    const dockH = 68;
    // Pedestal curvo/biselado con alas laterales en punta de lanza
    const dockBg = new PIXI.Graphics();
    dockBg.poly([
      18, 0, dockW - 18, 0,
      dockW, 18, dockW, dockH,
      0, dockH, 0, 18
    ]).fill({ color: C.slateDark, alpha: 0.78 });
    dockBg.poly([
      18, 0, dockW - 18, 0,
      dockW, 18, dockW, dockH,
      0, dockH, 0, 18
    ]).stroke({ color: C.bronze, width: 1.3, alpha: 0.82 });
    dockBg.moveTo(22, 1.5).lineTo(dockW - 22, 1.5).stroke({ color: C.goldBright, width: 0.9, alpha: 0.30 });
    bottomInner.addChild(dockBg);

    dockToggleLabel = new PIXI.Text({ text: '▾', style: { fontFamily: FONT, fontSize: 10, fontWeight: '700', fill: C.goldBright } });
    const dockToggleBtn = new PIXI_UI.FancyButton({
      defaultView: makeButtonRect(56, 17, C.headerBg, 0.86, C.bronze, 0.72),
      hoverView: makeButtonRect(56, 17, C.cellHover, 0.94, C.goldBright, 0.9),
      pressedView: makeButtonRect(56, 17, C.cellPress, 0.96, C.gold, 0.75),
      text: dockToggleLabel
    });
    dockToggleBtn.position.set(dockW / 2 - 28, -17);
    dockToggleBtn.onPress.connect(() => {
      hotbarCollapsed = !hotbarCollapsed;
      dockToggleLabel.text = hotbarCollapsed ? '▴' : '▾';
      layout();
    });
    bottomInner.addChild(dockToggleBtn);

    // Medallón circular de Equipo Activo
    const eqRing = new PIXI.Graphics()
      .circle(44, 34, 27)
      .fill({ color: C.cellBg, alpha: 0.90 })
      .stroke({ color: C.bronze, width: 1.4, alpha: 0.82 })
      .circle(44, 34, 23.5)
      .stroke({ color: C.bronzeDark, width: 0.8, alpha: 0.55 });
    bottomInner.addChild(eqRing);
    const eqCap = new PIXI.Text({ text: 'EQUIPO', style: { fontFamily: FONT, fontSize: 7.5, fontWeight: '700', fill: C.bronze, letterSpacing: 0.9 } });
    eqCap.anchor.set(0.5, 0);
    eqCap.position.set(44, 16);
    bottomInner.addChild(eqCap);
    equipValText = new PIXI.Text({ text: 'Mano', style: { fontFamily: FONT, fontSize: 10.5, fontWeight: '700', fill: C.ink } });
    equipValText.anchor.set(0.5);
    equipValText.position.set(44, 38);
    bottomInner.addChild(equipValText);

    // Divisor ornamental
    bottomInner.addChild(new PIXI.Graphics().moveTo(82, 12).lineTo(82, 56).stroke({ color: C.gold, width: 1, alpha: 0.34 }));

    // Medallones octogonales animados para habilidades
    const makeOctagonView = (size, fill, alpha, border, borderAlpha) => {
      const g = new PIXI.Graphics();
      const c = size * 0.22;
      const pts = [c, 0, size - c, 0, size, c, size, size - c, size - c, size, c, size, 0, size - c, 0, c];
      g.poly(pts).fill({ color: fill, alpha });
      g.poly(pts).stroke({ color: border, width: 1.2, alpha: borderAlpha });
      return g;
    };

    const abDefs = [
      { idx: 0, label: 'Golpear', key: '1', icon: 'hit', x: 96 },
      { idx: 1, label: 'Perro', key: '5', icon: 'dog', x: 162 },
      { idx: -1, label: 'Talar', key: 'E', icon: 'chop', x: 228, contextual: true }
    ];
    abilityButtons = abDefs.map((d) => {
      const btn = new PIXI_UI.FancyButton({
        defaultView: makeOctagonView(56, C.cellBg, 0.88, C.bronze, 0.65),
        hoverView: makeOctagonView(56, C.cellHover, 0.96, C.goldBright, 0.95),
        pressedView: makeOctagonView(56, C.cellPress, 0.98, C.gold, 0.85),
        animations: {
          hover: { props: { scale: { x: 1.10, y: 1.10 }, y: 3 }, duration: 110 },
          pressed: { props: { scale: { x: 0.95, y: 0.95 }, y: 8 }, duration: 70 }
        }
      });
      btn.position.set(d.x, 6);
      const ico = drawIcon(d.icon, C.goldBright);
      ico.position.set(28, 23);
      btn.addChild(ico);

      const kbd = new PIXI.Text({ text: d.key, style: { fontFamily: FONT, fontSize: 8.5, fontWeight: '700', fill: C.goldBright } });
      kbd.position.set(10, 4);
      btn.addChild(kbd);

      const lbl = new PIXI.Text({ text: d.label, style: { fontFamily: FONT, fontSize: 9.5, fontWeight: '700', fill: C.ink } });
      lbl.anchor.set(0.5, 1);
      lbl.position.set(28, 51);
      btn.addChild(lbl);

      btn.onPress.connect(() => {
        if (d.contextual) currentCallbacks.onChop && currentCallbacks.onChop();
        else currentCallbacks.onAbility && currentCallbacks.onAbility(d.idx);
      });
      if (d.contextual) btn.visible = false;
      bottomInner.addChild(btn);
      return { def: d, btn };
    });

    // Emblema Craftear en azul acero/bronce con elevación animada
    const craftBtn = new PIXI_UI.FancyButton({
      defaultView: makeOctagonView(86, C.btnBlue, 0.88, C.bronze, 0.82),
      hoverView: makeOctagonView(86, C.btnBlueHover, 0.96, C.goldBright, 0.98),
      pressedView: makeOctagonView(86, C.cellPress, 0.98, C.gold, 0.85),
      animations: {
        hover: { props: { scale: { x: 1.07, y: 1.07 }, y: 4 }, duration: 110 },
        pressed: { props: { scale: { x: 0.96, y: 0.96 }, y: 8 }, duration: 70 }
      }
    });
    craftBtn.position.set(288, 6);
    const craftIco = drawIcon('craft', C.goldBright);
    craftIco.position.set(43, 21);
    craftBtn.addChild(craftIco);
    const craftTxt = new PIXI.Text({ text: 'Craftear', style: { fontFamily: FONT, fontSize: 10.5, fontWeight: '700', fill: C.ink } });
    craftTxt.anchor.set(0.5, 1);
    craftTxt.position.set(43, 49);
    craftBtn.addChild(craftTxt);
    craftBtn.onPress.connect(() => currentCallbacks.onCraft && currentCallbacks.onCraft());
    bottomInner.addChild(craftBtn);

    // ── 6. RUEDA RADIAL DE ENTIDAD EN TIEMPO REAL ───────────────────────────
    wheelContainer = new PIXI.Container();
    wheelContainer.visible = false;
    root.addChild(wheelContainer);

    wheelRingGfx = new PIXI.Graphics();
    wheelContainer.addChild(wheelRingGfx);

    wheelPointerArc = new PIXI.Graphics();
    wheelContainer.addChild(wheelPointerArc);

    const centerCircle = new PIXI.Graphics()
      .circle(0, 0, 39)
      .fill({ color: C.slateDark, alpha: 0.94 })
      .stroke({ color: C.bronze, width: 1.45, alpha: 0.88 });
    wheelContainer.addChild(centerCircle);

    wheelCenterTitle = new PIXI.Text({
      text: '',
      style: { fontFamily: FONT, fontSize: 10.5, fontWeight: '700', fill: C.goldBright, align: 'center', wordWrap: true, wordWrapWidth: 66, lineHeight: 11.5 }
    });
    wheelCenterTitle.anchor.set(0.5);
    wheelCenterTitle.position.set(0, -6);
    wheelContainer.addChild(wheelCenterTitle);

    wheelCenterSub = new PIXI.Text({
      text: '',
      style: { fontFamily: FONT, fontSize: 8, fontWeight: '600', fill: C.dim, align: 'center', wordWrap: true, wordWrapWidth: 66, lineHeight: 9.5 }
    });
    wheelCenterSub.anchor.set(0.5);
    wheelCenterSub.position.set(0, 11);
    wheelContainer.addChild(wheelCenterSub);

    // ── 7. MODAL DE PAUSA EN @pixi/ui (Con Slider real y FancyButtons) ────
    buildPauseModal();

    // ── 8. FICHA ANATÓMICA DEL PERSONAJE EN @pixi/ui ──────────────────────
    buildCharModal();

    layout();
  }

  function buildPauseModal() {
    const PIXI_UI = window.PIXI.ui;
    pauseOverlay = new PIXI.Container();
    pauseOverlay.visible = false;
    pauseOverlay.eventMode = 'static';
    app.stage.addChild(pauseOverlay);

    const backdrop = new PIXI.Graphics()
      .rect(0, 0, 4000, 4000)
      .fill({ color: 0x080604, alpha: 0.72 });
    backdrop.eventMode = 'static';
    backdrop.on('pointertap', () => { if (pauseCallbacks.onResume) pauseCallbacks.onResume(); });
    pauseOverlay.addChild(backdrop);

    const pw = 432, ph = 394;
    pauseBox = new PIXI.Container();
    pauseBox.pivot.set(pw / 2, ph / 2);
    pauseBox.eventMode = 'static';
    pauseOverlay.addChild(pauseBox);

    pauseBox.addChild(makeStrategyFrame(pw, ph, 0.94));
    const headTitle = new PIXI.Text({
      text: 'Pausa',
      style: { fontFamily: FONT, fontSize: 17, fontWeight: '700', fill: C.ink, letterSpacing: 1.4 }
    });
    headTitle.anchor.set(0.5);
    headTitle.position.set(pw / 2, 13);
    pauseBox.addChild(headTitle);

    const infoBox = makeButtonRect(pw - 32, 54, C.cellBg, 0.68, C.bronzeDark, 0.58);
    infoBox.position.set(16, 36);
    pauseBox.addChild(infoBox);
    pauseInfoText = new PIXI.Text({
      text: 'Objetivo activo · Último guardado',
      style: { fontFamily: FONT, fontSize: 11, fill: C.ink, lineHeight: 16, wordWrap: true, wordWrapWidth: pw - 52 }
    });
    pauseInfoText.position.set(26, 44);
    pauseBox.addChild(pauseInfoText);

    const div1 = makeOrnamentalDivider(pw - 24, 'Partida');
    div1.position.set(12, 98);
    pauseBox.addChild(div1);

    const makeModalBtn = (x, y, w, h, label, primary, cb) => {
      const b = new PIXI_UI.FancyButton({
        defaultView: makeButtonRect(w, h, primary ? C.btnBlue : C.cellBg, 0.90, primary ? C.bronze : C.bronzeDark, primary ? 0.86 : 0.75),
        hoverView: makeButtonRect(w, h, primary ? C.btnBlueHover : C.cellHover, 0.98, C.goldBright, 0.95),
        pressedView: makeButtonRect(w, h, C.cellPress, 0.98, C.gold, 0.8),
        text: new PIXI.Text({ text: label, style: { fontFamily: FONT, fontSize: primary ? 13 : 11.5, fontWeight: '700', fill: C.ink } }),
        animations: { hover: { props: { scale: { x: 1.02, y: 1.02 } }, duration: 80 }, pressed: { props: { scale: { x: 0.97, y: 0.97 } }, duration: 60 } }
      });
      b.position.set(x, y);
      b.onPress.connect(() => { if (cb) cb(); });
      pauseBox.addChild(b);
      return b;
    };

    makeModalBtn(16, 118, pw - 32, 34, '▶   Continuar partida', true, () => pauseCallbacks.onResume && pauseCallbacks.onResume());
    const colW = (pw - 40) / 2;
    makeModalBtn(16, 160, colW, 30, 'Guardar ahora', false, () => pauseCallbacks.onSave && pauseCallbacks.onSave());
    makeModalBtn(24 + colW, 160, colW, 30, 'Siguiente objetivo (O)', false, () => pauseCallbacks.onNextObj && pauseCallbacks.onNextObj());
    makeModalBtn(16, 196, colW, 30, 'Cómo jugar', false, () => pauseCallbacks.onGuide && pauseCallbacks.onGuide());
    makeModalBtn(24 + colW, 196, colW, 30, 'Configurar mando', false, () => pauseCallbacks.onController && pauseCallbacks.onController());

    const div2 = makeOrnamentalDivider(pw - 24, 'Audio y Tiempo');
    div2.position.set(12, 236);
    pauseBox.addChild(div2);

    // Slider real de @pixi/ui para el volumen
    const volLbl = new PIXI.Text({ text: 'Volumen', style: { fontFamily: FONT, fontSize: 11, fontWeight: '700', fill: C.dim } });
    volLbl.position.set(18, 260);
    pauseBox.addChild(volLbl);

    pauseVolText = new PIXI.Text({ text: '100%', style: { fontFamily: FONT, fontSize: 11, fontWeight: '700', fill: C.goldBright } });
    pauseVolText.anchor.set(1, 0);
    pauseVolText.position.set(pw - 114, 260);
    pauseBox.addChild(pauseVolText);

    const slBg = new PIXI.Graphics().roundRect(0, 0, 210, 8, 3).fill({ color: C.track, alpha: 0.8 }).stroke({ color: C.bronzeDark, width: 1 });
    const slFill = new PIXI.Graphics().roundRect(0, 0, 210, 8, 3).fill({ color: C.gold, alpha: 0.92 });
    const slKnob = new PIXI.Graphics().circle(0, 0, 8).fill({ color: C.goldBright }).stroke({ color: C.slateDark, width: 1.5 });
    pauseVolSlider = new PIXI_UI.Slider({
      bg: slBg,
      fill: slFill,
      slider: slKnob,
      min: 0,
      max: 100,
      value: 80
    });
    pauseVolSlider.position.set(82, 264);
    pauseVolSlider.onUpdate.connect((val) => {
      const v = Math.round(val);
      if (pauseVolText) pauseVolText.text = v + '%';
      if (pauseCallbacks.onVolume) pauseCallbacks.onVolume(v / 100);
    });
    pauseBox.addChild(pauseVolSlider);

    pauseMuteText = new PIXI.Text({ text: 'Silenciar', style: { fontFamily: FONT, fontSize: 11, fontWeight: '700', fill: C.ink } });
    const muteBtn = new PIXI_UI.FancyButton({
      defaultView: makeButtonRect(88, 28, C.cellBg, 0.90, C.bronzeDark, 0.75),
      hoverView: makeButtonRect(88, 28, C.cellHover, 0.98, C.goldBright, 0.95),
      pressedView: makeButtonRect(88, 28, C.cellPress, 0.98, C.gold, 0.8),
      text: pauseMuteText
    });
    muteBtn.position.set(pw - 104, 254);
    muteBtn.onPress.connect(() => pauseCallbacks.onMute && pauseCallbacks.onMute());
    pauseBox.addChild(muteBtn);

    pauseTimeText = new PIXI.Text({ text: 'Pausar tiempo (Espacio)', style: { fontFamily: FONT, fontSize: 11.5, fontWeight: '700', fill: C.ink } });
    const timeBtn = new PIXI_UI.FancyButton({
      defaultView: makeButtonRect(colW, 32, C.cellBg, 0.90, C.bronzeDark, 0.75),
      hoverView: makeButtonRect(colW, 32, C.cellHover, 0.98, C.goldBright, 0.95),
      pressedView: makeButtonRect(colW, 32, C.cellPress, 0.98, C.gold, 0.8),
      text: pauseTimeText
    });
    timeBtn.position.set(16, 300);
    timeBtn.onPress.connect(() => pauseCallbacks.onToggleTime && pauseCallbacks.onToggleTime());
    pauseBox.addChild(timeBtn);

    makeModalBtn(24 + colW, 300, colW, 32, 'Salir al menú', false, () => pauseCallbacks.onExitMenu && pauseCallbacks.onExitMenu());

    const hintFoot = new PIXI.Text({
      text: 'Esc para volver al juego',
      style: { fontFamily: FONT, fontSize: 10, fill: C.dim }
    });
    hintFoot.anchor.set(0.5);
    hintFoot.position.set(pw / 2, ph - 22);
    pauseBox.addChild(hintFoot);
  }

  function buildCharModal() {
    const PIXI_UI = window.PIXI.ui;
    charOverlay = new PIXI.Container();
    charOverlay.visible = false;
    charOverlay.eventMode = 'static';
    app.stage.addChild(charOverlay);

    const backdrop = new PIXI.Graphics()
      .rect(0, 0, 4000, 4000)
      .fill({ color: 0x080604, alpha: 0.68 });
    backdrop.eventMode = 'static';
    backdrop.on('pointertap', () => closeCharModal());
    charOverlay.addChild(backdrop);

    const cw = 600, ch = 414;
    charBox = new PIXI.Container();
    charBox.pivot.set(cw / 2, ch / 2);
    charBox.eventMode = 'static';
    charOverlay.addChild(charBox);

    charBox.addChild(makeStrategyFrame(cw, ch, 0.94));
    const title = new PIXI.Text({
      text: 'Estado del Personaje',
      style: { fontFamily: FONT, fontSize: 16.5, fontWeight: '700', fill: C.ink, letterSpacing: 1.2 }
    });
    title.anchor.set(0.5);
    title.position.set(cw / 2, 13);
    charBox.addChild(title);

    const closeBtn = new PIXI_UI.FancyButton({
      defaultView: makeButtonRect(22, 20, C.cellBg, 0.85, C.bronzeDark, 0.7),
      hoverView: makeButtonRect(22, 20, C.cellHover, 0.95, C.goldBright, 0.9),
      text: new PIXI.Text({ text: '×', style: { fontFamily: FONT, fontSize: 13, fontWeight: '700', fill: C.goldBright } })
    });
    closeBtn.position.set(cw - 28, 3);
    closeBtn.onPress.connect(() => closeCharModal());
    charBox.addChild(closeBtn);

    // Panel izquierdo: Silueta anatómica mesopotámica vectorial
    const leftCard = makeButtonRect(184, 320, C.cellBg, 0.62, C.bronzeDark, 0.62);
    leftCard.position.set(16, 40);
    charBox.addChild(leftCard);

    charSubText = new PIXI.Text({
      text: 'Mesopotamia · Día 1',
      style: { fontFamily: FONT, fontSize: 10.5, fontWeight: '700', fill: C.gold }
    });
    charSubText.anchor.set(0.5, 0);
    charSubText.position.set(108, 50);
    charBox.addChild(charSubText);

    charBodyGfx = new PIXI.Graphics();
    charBodyGfx.position.set(108, 194);
    charBox.addChild(charBodyGfx);

    // Panel derecho arriba: 4 Anillos Circulares de Vitales
    const vitalDefs = [
      { label: 'Vida', color: C.hpGood, x: 256 },
      { label: 'Stamina', color: C.gold, x: 342 },
      { label: 'Saciedad', color: C.hunger, x: 428 },
      { label: 'Sed', color: C.thirst, x: 514 }
    ];
    charVitalRings = vitalDefs.map((vd) => {
      const ring = new PIXI_UI.CircularProgressBar({
        backgroundColor: C.track,
        backgroundAlpha: 0.75,
        fillColor: vd.color,
        fillAlpha: 0.95,
        lineWidth: 5,
        radius: 26,
        value: 100,
        cap: 'round'
      });
      ring.position.set(vd.x, 78);
      const val = new PIXI.Text({ text: '100%', style: { fontFamily: FONT, fontSize: 10.5, fontWeight: '700', fill: C.ink } });
      val.anchor.set(0.5);
      val.position.set(vd.x, 78);
      const lbl = new PIXI.Text({ text: vd.label, style: { fontFamily: FONT, fontSize: 9.5, fontWeight: '700', fill: C.dim } });
      lbl.anchor.set(0.5, 0);
      lbl.position.set(vd.x, 110);
      charBox.addChild(ring, val, lbl);
      return { ring, val };
    });

    const divBody = makeOrnamentalDivider(376, 'Integridad Física');
    divBody.position.set(210, 134);
    charBox.addChild(divBody);

    // 6 tarjetas de extremidades en rejilla 2×3
    charLimbRows = [];
    for (let i = 0; i < 6; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const rx = 214 + col * 188;
      const ry = 158 + row * 66;
      const card = makeButtonRect(180, 56, C.cellBg, 0.74, C.bronzeDark, 0.58);
      card.position.set(rx, ry);
      const dot = new PIXI.Graphics().circle(rx + 14, ry + 18, 4.5).fill({ color: C.hpGood });
      const nameTxt = new PIXI.Text({ text: 'Zona', style: { fontFamily: FONT, fontSize: 11.5, fontWeight: '700', fill: C.ink } });
      nameTxt.position.set(rx + 24, ry + 10);
      const stateTxt = new PIXI.Text({ text: 'Sano', style: { fontFamily: FONT, fontSize: 10, fontWeight: '700', fill: C.hpGood } });
      stateTxt.anchor.set(1, 0);
      stateTxt.position.set(rx + 170, ry + 11);
      const effTxt = new PIXI.Text({ text: 'Sin secuelas', style: { fontFamily: FONT, fontSize: 9.5, fill: C.dim, wordWrap: true, wordWrapWidth: 158 } });
      effTxt.position.set(rx + 12, ry + 32);
      charBox.addChild(card, dot, nameTxt, stateTxt, effTxt);
      charLimbRows.push({ dot, nameTxt, stateTxt, effTxt, rx, ry });
    }

    charNoteText = new PIXI.Text({
      text: 'Descansa en casa para acelerar la recuperación de heridas.',
      style: { fontFamily: FONT, fontSize: 10, fill: C.dim }
    });
    charNoteText.anchor.set(0.5);
    charNoteText.position.set(cw / 2, ch - 22);
    charBox.addChild(charNoteText);
  }

  function drawAnatomicalSilhouette(zones) {
    if (!charBodyGfx) return;
    charBodyGfx.clear();
    const colorOf = (id) => {
      const z = (zones || []).find((it) => it.id === id);
      if (!z || z.lvl <= 0) return 0x62b882;
      if (z.lvl === 1) return 0xe0b24c;
      return 0xd9564e;
    };
    const drawPart = (pts, col) => {
      charBodyGfx.poly(pts).fill({ color: col, alpha: 0.78 }).stroke({ color: C.goldBright, width: 1.1, alpha: 0.65 });
    };
    // Cabeza
    const cHead = colorOf('head');
    charBodyGfx.circle(0, -86, 17).fill({ color: cHead, alpha: 0.78 }).stroke({ color: C.goldBright, width: 1.2, alpha: 0.75 });
    // Torso estilizado (hombros a cintura)
    drawPart([-22, -62, 22, -62, 16, 6, -16, 6], colorOf('torso'));
    // Brazo izquierdo (en pantalla derecha o izquierda según convención)
    drawPart([-26, -60, -37, -56, -42, 10, -29, 10], colorOf('leftArm'));
    // Brazo derecho
    drawPart([26, -60, 37, -56, 42, 10, 29, 10], colorOf('rightArm'));
    // Pierna izquierda
    drawPart([-16, 10, -2, 10, -5, 92, -18, 92], colorOf('leftLeg'));
    // Pierna derecha
    drawPart([2, 10, 16, 10, 18, 92, 5, 92], colorOf('rightLeg'));
  }

  function openPauseModal(data = {}, callbacks = {}) {
    if (!active || !pauseOverlay) return false;
    pauseCallbacks = callbacks;
    if (pauseInfoText) pauseInfoText.text = data.info || '';
    if (pauseVolSlider && data.volumePct != null) pauseVolSlider.value = data.volumePct;
    if (pauseVolText && data.volumePct != null) pauseVolText.text = Math.round(data.volumePct) + '%';
    if (pauseMuteText) pauseMuteText.text = data.muted ? 'Activar' : 'Silenciar';
    if (pauseTimeText) pauseTimeText.text = data.timePaused ? 'Reanudar tiempo' : 'Pausar tiempo (Espacio)';
    pauseOverlay.visible = true;
    pauseAnim.open = true;
    pauseAnim.closing = false;
    pauseAnim.progress = 0.01;
    if (canvasEl) canvasEl.style.pointerEvents = 'auto';
    return true;
  }

  function closePauseModal() {
    if (!pauseOverlay || !pauseOverlay.visible) return;
    pauseAnim.closing = true;
  }

  function openCharModal(data = {}) {
    if (!active || !charOverlay) return false;
    if (charSubText) charSubText.text = data.subtitle || 'Mesopotamia · Día 1';
    const vitals = data.vitals || [100, 100, 100, 100];
    charVitalRings.forEach((vr, i) => {
      const pct = Math.max(0, Math.min(100, Math.round(vitals[i] != null ? vitals[i] : 100)));
      vr.ring.progress = pct;
      vr.val.text = pct + '%';
    });
    const zones = data.zones || [];
    drawAnatomicalSilhouette(zones);
    charLimbRows.forEach((row, i) => {
      const z = zones[i];
      if (!z) return;
      const col = z.lvl <= 0 ? 0x62b882 : (z.lvl === 1 ? 0xe0b24c : 0xd9564e);
      row.dot.clear().circle(row.rx + 14, row.ry + 18, 4.5).fill({ color: col });
      row.nameTxt.text = z.label || '';
      row.stateTxt.text = z.stateLabel || 'Sano';
      row.stateTxt.style.fill = col;
      row.effTxt.text = z.effect || 'Sin secuelas';
    });
    charOverlay.visible = true;
    charAnim.open = true;
    charAnim.closing = false;
    charAnim.progress = 0.01;
    if (canvasEl) canvasEl.style.pointerEvents = 'auto';
    return true;
  }

  function closeCharModal() {
    if (!charOverlay || !charOverlay.visible) return;
    charAnim.closing = true;
  }

  function updateModalTick(dtMs) {
    const W = window.innerWidth || 1280;
    const H = window.innerHeight || 720;
    if (canvasEl && ((pauseOverlay && pauseOverlay.visible) || (charOverlay && charOverlay.visible))) {
      if (canvasEl.style.pointerEvents !== 'auto') canvasEl.style.pointerEvents = 'auto';
    }
    if (pauseOverlay && pauseOverlay.visible) {
      const step = pauseAnim.closing ? -(dtMs / 130) : (dtMs / 180);
      pauseAnim.progress = Math.max(0, Math.min(1, pauseAnim.progress + step));
      const e = pauseAnim.closing ? pauseAnim.progress : easeOutBack(pauseAnim.progress);
      pauseOverlay.alpha = pauseAnim.progress;
      if (pauseBox) {
        pauseBox.position.set(Math.round(W / 2), Math.round(H / 2));
        pauseBox.scale.set(0.90 + 0.10 * e);
      }
      if (pauseAnim.closing && pauseAnim.progress <= 0.001) {
        pauseOverlay.visible = false;
        pauseAnim.open = false;
        pauseAnim.closing = false;
        if (canvasEl && !(charOverlay && charOverlay.visible)) canvasEl.style.pointerEvents = 'none';
      }
    }
    if (charOverlay && charOverlay.visible) {
      const step = charAnim.closing ? -(dtMs / 130) : (dtMs / 180);
      charAnim.progress = Math.max(0, Math.min(1, charAnim.progress + step));
      const e = charAnim.closing ? charAnim.progress : easeOutBack(charAnim.progress);
      charOverlay.alpha = charAnim.progress;
      if (charBox) {
        charBox.position.set(Math.round(W / 2), Math.round(H / 2));
        charBox.scale.set(0.90 + 0.10 * e);
      }
      if (charAnim.closing && charAnim.progress <= 0.001) {
        charOverlay.visible = false;
        charAnim.open = false;
        charAnim.closing = false;
        if (canvasEl && !(pauseOverlay && pauseOverlay.visible)) canvasEl.style.pointerEvents = 'none';
      }
    }
  }

  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function getWheelMetrics(n) {
    const innerR = 42;
    const outerR = n >= 7 ? 130 : (n >= 5 ? 122 : 116);
    const nodeR = n >= 7 ? 87 : (n >= 5 ? 82 : 79);
    return { innerR, outerR, nodeR };
  }

  function drawWheelBase(n, selectedIdx, progress) {
    if (!wheelRingGfx) return;
    wheelRingGfx.clear();
    const { innerR, outerR } = getWheelMetrics(n);
    // Sombra exterior sutil para separar la rueda del terreno brillante
    wheelRingGfx.circle(0, 0, outerR + 3).fill({ color: 0x000000, alpha: 0.34 * progress });
    // Fondo anillo translúcido
    wheelRingGfx.circle(0, 0, outerR).fill({ color: C.slateDark, alpha: 0.86 * progress });
    wheelRingGfx.circle(0, 0, innerR).cut();
    wheelRingGfx.circle(0, 0, outerR).stroke({ color: C.bronze, width: 1.45, alpha: 0.86 * progress });
    wheelRingGfx.circle(0, 0, outerR - 2.4).stroke({ color: C.bronzeDark, width: 0.75, alpha: 0.44 * progress });
    wheelRingGfx.circle(0, 0, innerR).stroke({ color: C.bronzeDark, width: 1.15, alpha: 0.80 * progress });

    if (n <= 0) return;
    const step = (Math.PI * 2) / n;
    const startOffset = -Math.PI / 2 - step / 2;
    for (let i = 0; i < n; i++) {
      const a0 = startOffset + i * step;
      const a1 = a0 + step;
      const opt = wheelState.options[i] || {};
      const isSelected = i === selectedIdx;
      if (isSelected) {
        const isDanger = !!opt.danger;
        const isCancel = opt.id === 'cancel' || opt.icon === 'close';
        const sectorFill = isDanger ? 0x5c2320 : (isCancel ? 0x3b2a22 : C.btnBlue);
        const sectorStroke = isDanger ? 0xf29f95 : (isCancel ? 0xd9a082 : C.goldBright);
        wheelRingGfx
          .moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR)
          .arc(0, 0, outerR - 1, a0, a1)
          .lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR)
          .arc(0, 0, innerR, a1, a0, true)
          .closePath()
          .fill({ color: sectorFill, alpha: 0.82 * progress })
          .stroke({ color: sectorStroke, width: 1.6, alpha: 0.96 * progress });
        // Arco luminoso fino en el borde exterior del sector activo
        wheelRingGfx
          .arc(0, 0, outerR + 0.4, a0 + 0.04, a1 - 0.04)
          .stroke({ color: sectorStroke, width: 2.2, alpha: 0.88 * progress, cap: 'round' });
      }
      // Divisores radiales sutiles
      wheelRingGfx
        .moveTo(Math.cos(a0) * (innerR + 2), Math.sin(a0) * (innerR + 2))
        .lineTo(Math.cos(a0) * (outerR - 2), Math.sin(a0) * (outerR - 2))
        .stroke({ color: C.bronzeDark, width: 0.9, alpha: 0.52 * progress });
    }
  }

  function updateWheelTick(dtMs) {
    if (!wheelContainer || (!wheelState.open && !wheelState.closing)) return;
    const speed = wheelState.closing ? (dtMs / 130) : (dtMs / 190);
    if (wheelState.closing) {
      wheelState.progress = Math.max(0, wheelState.progress - speed);
      if (wheelState.progress <= 0.001) {
        wheelState.closing = false;
        wheelState.open = false;
        wheelContainer.visible = false;
        wheelNodes.forEach((n) => n.c.parent && n.c.parent.removeChild(n.c));
        wheelNodes = [];
        return;
      }
    } else {
      wheelState.progress = Math.min(1, wheelState.progress + speed);
    }

    // Posición en tiempo real sobre la entidad (con margen dinámico)
    const { outerR, nodeR } = getWheelMetrics(wheelState.options.length);
    const pad = outerR + 14;
    if (typeof wheelState.getScreenCenter === 'function') {
      try {
        const pos = wheelState.getScreenCenter();
        if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
          const W = window.innerWidth || 1280;
          const H = window.innerHeight || 720;
          wheelState.cx = Math.max(pad, Math.min(W - pad, pos.x));
          wheelState.cy = Math.max(pad + 6, Math.min(H - pad, pos.y));
        }
      } catch (e) {}
    }
    wheelContainer.position.set(wheelState.cx, wheelState.cy);
    wheelContainer.alpha = wheelState.progress;

    const pEase = wheelState.closing ? wheelState.progress : easeOutBack(wheelState.progress);
    const ringScale = 0.65 + 0.35 * pEase;
    wheelRingGfx.scale.set(ringScale);

    // Interpolar ángulo de puntero suavemente
    let diff = wheelState.pointerAngle - wheelState.smoothAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    wheelState.smoothAngle += diff * Math.min(1, dtMs * 0.025);

    if (wheelPointerArc) {
      wheelPointerArc.clear();
      if (wheelState.selectedIdx >= 0) {
        const a = wheelState.smoothAngle;
        const selOpt = wheelState.options[wheelState.selectedIdx] || {};
        const arcColor = selOpt.danger ? 0xf29f95 : (selOpt.id === 'cancel' ? C.bronze : C.goldBright);
        wheelPointerArc
          .arc(0, 0, 41, a - 0.34, a + 0.34)
          .stroke({ color: arcColor, width: 2.8, alpha: 0.94 * wheelState.progress, cap: 'round' });
        wheelPointerArc
          .circle(Math.cos(a) * 41, Math.sin(a) * 41, 2.2)
          .fill({ color: arcColor, alpha: 0.95 * wheelState.progress });
      }
    }

    drawWheelBase(wheelState.options.length, wheelState.selectedIdx, wheelState.progress);

    // Animar nodos con ligero stagger y hover scale
    const n = wheelNodes.length;
    const step = n > 0 ? (Math.PI * 2) / n : 0;
    const now = performance.now();
    wheelNodes.forEach((node, i) => {
      const delay = wheelState.closing ? 0 : i * 20;
      const localP = wheelState.closing
        ? wheelState.progress
        : Math.max(0, Math.min(1, (now - wheelState.openedAt - delay) / 175));
      const e = wheelState.closing ? localP : easeOutBack(localP);
      const ang = -Math.PI / 2 + i * step;
      const rad = nodeR * (0.4 + 0.6 * e);
      node.c.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad);
      const isSel = i === wheelState.selectedIdx;
      node.targetScale += ((isSel ? 1.13 : 1.0) - node.targetScale) * Math.min(1, dtMs * 0.02);
      const sc = Math.max(0.01, e * node.targetScale);
      node.c.scale.set(sc);
      node.c.alpha = localP;
      node.badge.visible = isSel;
    });

    if (wheelCenterTitle && wheelCenterSub) {
      if (wheelState.selectedIdx >= 0 && wheelState.options[wheelState.selectedIdx]) {
        const selOpt = wheelState.options[wheelState.selectedIdx];
        wheelCenterTitle.text = selOpt.label;
        wheelCenterSub.text = (selOpt.id === 'cancel' || selOpt.icon === 'close') ? 'Cancelar' : 'Suelta aquí';
      } else {
        wheelCenterTitle.text = wheelState.title || 'Entidad';
        wheelCenterSub.text = wheelState.subtitle || 'Elige opción';
      }
      // Ajuste dinámico para que títulos de 2 líneas nunca pisen el subtítulo
      const th = wheelCenterTitle.height || 12;
      if (th > 16) {
        wheelCenterTitle.position.set(0, -8);
        wheelCenterSub.position.set(0, Math.min(20, -8 + th * 0.5 + 7));
      } else {
        wheelCenterTitle.position.set(0, -6);
        wheelCenterSub.position.set(0, 10);
      }
    }
  }

  function openEntityWheel(opts = {}) {
    if (!active || !wheelContainer) return false;
    const options = Array.isArray(opts.options) ? opts.options : [];
    if (options.length === 0) return false;

    wheelNodes.forEach((n) => n.c.parent && n.c.parent.removeChild(n.c));
    wheelNodes = [];

    wheelState.open = true;
    wheelState.closing = false;
    wheelState.progress = 0.01;
    wheelState.openedAt = performance.now();
    wheelState.selectedIdx = -1;
    wheelState.title = opts.title || 'Entidad';
    wheelState.subtitle = opts.subtitle || 'Suelta en centro: cancelar';
    wheelState.getScreenCenter = opts.getScreenCenter || null;
    wheelState.options = options;

    if (typeof wheelState.getScreenCenter === 'function') {
      const pos = wheelState.getScreenCenter();
      if (pos) { wheelState.cx = pos.x; wheelState.cy = pos.y; }
    } else {
      wheelState.cx = opts.x || (window.innerWidth || 1280) / 2;
      wheelState.cy = opts.y || (window.innerHeight || 720) / 2;
    }

    options.forEach((opt) => {
      const c = new PIXI.Container();
      const isDanger = !!opt.danger;
      const isCancel = opt.id === 'cancel' || opt.icon === 'close';
      const badgeFill = isDanger ? 0xd6534f : (isCancel ? C.bronze : C.gold);
      const badgeStroke = isDanger ? 0xf29f95 : (isCancel ? C.dim : C.goldBright);
      const iconColor = isDanger ? 0xffb8b0 : (isCancel ? C.dim : C.goldBright);
      const badge = new PIXI.Graphics()
        .circle(0, 0, 22)
        .fill({ color: badgeFill, alpha: 0.16 })
        .stroke({ color: badgeStroke, width: 1.25, alpha: 0.85 });
      badge.visible = false;
      const ico = drawIcon(opt.icon || 'eye', iconColor);
      ico.position.set(0, -6);
      const lbl = new PIXI.Text({
        text: opt.label || '',
        style: {
          fontFamily: FONT,
          fontSize: options.length >= 7 ? 8.3 : 9,
          fontWeight: '700',
          fill: isCancel ? C.dim : C.ink,
          align: 'center',
          wordWrap: true,
          wordWrapWidth: 56,
          lineHeight: 9.5
        }
      });
      lbl.anchor.set(0.5, 0);
      lbl.position.set(0, 5.5);
      c.addChild(badge, ico, lbl);
      wheelContainer.addChild(c);
      wheelNodes.push({ c, badge, targetScale: 1 });
    });

    wheelContainer.visible = true;
    updateWheelTick(16);
    return true;
  }

  function updateEntityWheelPointer(px, py) {
    if (!wheelState.open || wheelState.closing) return -1;
    wheelState.pointerX = px;
    wheelState.pointerY = py;
    const dx = px - wheelState.cx;
    const dy = py - wheelState.cy;
    const dist = Math.hypot(dx, dy);
    const { outerR } = getWheelMetrics(wheelState.options.length);
    if (dist < 32 || dist > outerR + 68 || wheelState.options.length === 0) {
      wheelState.selectedIdx = -1;
      return -1;
    }
    const ang = Math.atan2(dy, dx);
    wheelState.pointerAngle = ang;
    const n = wheelState.options.length;
    const step = (Math.PI * 2) / n;
    const norm = (ang + Math.PI / 2 + step / 2 + Math.PI * 2) % (Math.PI * 2);
    wheelState.selectedIdx = Math.floor(norm / step) % n;
    return wheelState.selectedIdx;
  }

  function closeEntityWheel(immediate = false) {
    if (!wheelState.open && !wheelState.closing) return;
    if (immediate) {
      wheelState.open = false;
      wheelState.closing = false;
      wheelState.progress = 0;
      if (wheelContainer) wheelContainer.visible = false;
      wheelNodes.forEach((n) => n.c.parent && n.c.parent.removeChild(n.c));
      wheelNodes = [];
    } else {
      wheelState.closing = true;
    }
  }

  function confirmEntityWheel() {
    if (!wheelState.open || wheelState.closing) return false;
    const idx = wheelState.selectedIdx;
    const opt = (idx >= 0 && wheelState.options[idx]) ? wheelState.options[idx] : null;
    closeEntityWheel(false);
    if (opt && typeof opt.run === 'function') {
      try { opt.run(); } catch (e) {}
      return true;
    }
    return false;
  }

  function isEntityWheelOpen() {
    return !!(wheelState.open && !wheelState.closing);
  }

  function layout() {
    if (!app || !root) return;
    const W = window.innerWidth || 1280;
    const H = window.innerHeight || 720;

    if (topStripBg) {
      topStripBg.clear();
      topStripBg.rect(0, 0, W, 30).fill({ color: C.slateDark, alpha: 0.82 });
      topStripBg.moveTo(0, 29.5).lineTo(W, 29.5).stroke({ color: C.bronze, width: 1.2, alpha: 0.78 });
    }
    if (vitalsGroup) {
      vitalsGroup.position.set(Math.max(310, W - 348), 0);
    }
    if (centerBanner) {
      centerBanner.position.set(Math.round(W / 2), 30);
    }
    if (objectivesWin) {
      objectivesWin.position.set(W - 274, 40);
    }
    if (bottomDock) {
      const dockW = 392;
      const y = hotbarCollapsed ? H : (H - 68);
      bottomDock.position.set(Math.round(W / 2 - dockW / 2), y);
    }
    refreshHitRects();
  }

  function refreshHitRects() {
    interactiveBounds.length = 0;
    if (!root || !root.visible) return;
    const W = window.innerWidth || 1280;
    const H = window.innerHeight || 720;
    const add = (x, y, w, h) => interactiveBounds.push({ x, y, w, h });
    // Franja superior y columna izquierda
    add(0, 0, W, 30);
    add(8, 38, 38, 152);
    // Ventana Objetivos
    add(W - 274, 40, 264, objectivesCollapsed ? 28 : 146);
    // Dock inferior
    if (hotbarCollapsed) {
      add(Math.round(W / 2 - 28), H - 17, 56, 17);
    } else {
      add(Math.round(W / 2 - 196), H - 85, 392, 85);
    }
  }

  function attachPointerPassThrough() {
    window.addEventListener('pointermove', (ev) => {
      if ((pauseOverlay && pauseOverlay.visible) || (charOverlay && charOverlay.visible)) {
        if (canvasEl) canvasEl.style.pointerEvents = 'auto';
        return;
      }
      if (!canvasEl || !active || !root || !root.visible) {
        if (canvasEl) canvasEl.style.pointerEvents = 'none';
        return;
      }
      refreshHitRects();
      const x = ev.clientX;
      const y = ev.clientY;
      const hit = interactiveBounds.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
      canvasEl.style.pointerEvents = hit ? 'auto' : 'none';
    }, { passive: true });
    window.addEventListener('resize', layout);
  }

  async function init(callbacks = {}) {
    currentCallbacks = callbacks;
    if (active || initializing || failed) return active;
    initializing = true;
    try {
      if (!window.PIXI) {
        await loadScript(PIXI_URL);
        await loadScript(PIXI_UNSAFE_URL);
      }
      if (!window.TWEEN) await loadScript(TWEEDLE_URL);
      if (!window.PIXI || !window.PIXI.ui) await loadScript(PIXI_UI_URL);
      if (!window.PIXI || !window.PIXI.ui) throw new Error('@pixi/ui no disponible');

      canvasEl = document.createElement('canvas');
      canvasEl.id = 'pixi-hud-canvas';
      Object.assign(canvasEl.style, {
        position: 'fixed',
        inset: '0',
        width: '100vw',
        height: '100vh',
        zIndex: '1500',
        pointerEvents: 'none'
      });
      document.body.appendChild(canvasEl);

      app = new PIXI.Application();
      await app.init({
        canvas: canvasEl,
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        resizeTo: window
      });
      app.ticker.add((ticker) => {
        try {
          if (window.TWEEN && window.TWEEN.Group && window.TWEEN.Group.shared) {
            window.TWEEN.Group.shared.update();
          }
          const dt = ticker ? ticker.deltaMS : 16.6;
          updateWheelTick(dt);
          updateModalTick(dt);
        } catch (e) {}
      });

      buildUI();
      attachPointerPassThrough();
      active = true;
      document.body.classList.add('pixi-hud-active');
      return true;
    } catch (err) {
      failed = true;
      console.warn('[pixi-hud] No se pudo inicializar PixiUI.', err);
      if (canvasEl && canvasEl.parentNode) canvasEl.parentNode.removeChild(canvasEl);
      return false;
    } finally {
      initializing = false;
    }
  }

  function sync(state) {
    if (!active || !root || !state) return;
    root.visible = !!state.visible;
    if (!root.visible) {
      if (canvasEl) canvasEl.style.pointerEvents = 'none';
      return;
    }
    root.alpha = state.alpha != null ? state.alpha : 1;

    const hpPct = Math.max(0, Math.min(100, Math.round(state.hpPct || 0)));
    if (hpBar) hpBar.progress = hpPct;
    if (hpVal) hpVal.text = String(Math.round(state.hp || 0));

    const hPct = Math.max(0, Math.min(100, Math.round(state.hungerPct || 0)));
    if (hungerBar) hungerBar.progress = hPct;
    if (hungerVal) hungerVal.text = String(hPct);

    const tPct = Math.max(0, Math.min(100, Math.round(state.thirstPct || 0)));
    if (thirstBar) thirstBar.progress = tPct;
    if (thirstVal) thirstVal.text = String(tPct);

    if (infectGroup) {
      infectGroup.visible = !!state.infected;
      if (state.infected) {
        if (infectBar) infectBar.progress = Math.max(0, Math.min(100, state.infectPct || 0));
        if (infectVal) infectVal.text = (state.infectSec || 0) + 's';
      }
    }

    if (resBricksVal) resBricksVal.text = String(state.bricks != null ? state.bricks : 0);
    if (resWheatVal) resWheatVal.text = String(state.wheat != null ? state.wheat : 0);
    if (resPopVal) resPopVal.text = String(state.popLabel || '0/0');

    if (clockText) clockText.text = state.timeStr || '00:00';
    if (dayText) dayText.text = String(state.dayLabel || 'DÍA 1').toUpperCase();
    if (dayRing && state.dayPct != null) dayRing.progress = Math.max(0, Math.min(100, state.dayPct));
    if (hitoText) hitoText.text = String(state.hito || 'ALDEA').toUpperCase();
    if (weatherText) weatherText.text = String(state.weather || '').toUpperCase();

    if (nextNameText) nextNameText.text = String(state.nextName || 'Siguiente');
    if (nextCountText) nextCountText.text = String(state.nextCount || '');
    if (colonyBar) colonyBar.progress = Math.max(0, Math.min(100, state.colonyPct || 0));
    if (objTitleText) objTitleText.text = String(state.objectiveTitle || '');
    if (objSubText) objSubText.text = String(state.objectiveSub || '');

    if (equipValText) equipValText.text = String(state.equippedLabel || 'Mano');
    const chopSlot = abilityButtons.find((b) => b.def.contextual);
    if (chopSlot) chopSlot.btn.visible = !!state.canChopTree;
  }

  window.MESO_PIXI_HUD = {
    init,
    sync,
    isActive: () => active,
    openEntityWheel,
    updateEntityWheelPointer,
    confirmEntityWheel,
    closeEntityWheel,
    isEntityWheelOpen,
    openPauseModal,
    closePauseModal,
    isPauseOpen: () => !!(pauseOverlay && pauseOverlay.visible && !pauseAnim.closing),
    openCharModal,
    closeCharModal,
    isCharOpen: () => !!(charOverlay && charOverlay.visible && !charAnim.closing)
  };
})();
