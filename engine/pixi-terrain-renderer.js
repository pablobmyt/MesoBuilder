const PIXI_MODULE_URL = '../node_modules/pixi.js/dist/pixi.min.js';
const PIXI_UNSAFE_EVAL_URL = '../node_modules/pixi.js/dist/packages/unsafe-eval.min.js';
const ENABLED_QUERY = new URLSearchParams(window.location.search).get('pixiTerrain');

let enabled = ENABLED_QUERY === null
  ? localStorage.getItem('meso.renderer.pixiTerrain') !== '0'
  : ENABLED_QUERY === '1';
let app = null;
let PIXI = null;
let initializing = false;
let failed = false;
let frameTerrain = [];
let terrainContainer = null;
let skySprite = null;
let foregroundSprite = null;
let foregroundCanvas = null;
let previousForegroundSprite = null;
let previousForegroundCanvas = null;
let foregroundCrossfadeUntil = 0;
let previousSnapshotAt = 0;
let fullTerrainCanvas = null;
let fullTerrainRevision = 0;
const fullTerrainSprites = new Map();
const FULL_TERRAIN_TILE_SIZE = 1024;
let lastSkyKey = '';
const chunkSprites = new Map();
const CHUNK_SPRITE_CACHE = 256;
const skyCanvas = document.createElement('canvas');
skyCanvas.width = 2;
skyCanvas.height = 256;
const skyContext = skyCanvas.getContext('2d');

function loadClassicScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

function canUse(options = {}) {
  return enabled &&
    !failed &&
    !!app &&
    options.interior !== true &&
    options.overlay !== true;
}

function beginFrame(options) {
  if (!canUse(options)) return false;
  frameTerrain = [];
  for (const record of chunkSprites.values()) record.sprite.visible = false;
  for (const record of fullTerrainSprites.values()) record.sprite.visible = false;
  return true;
}

function syncCanvasClass(active, allRenders = false) {
  document.body.classList.toggle('pixi-terrain-active', active);
  document.body.classList.toggle('pixi-all-renders-active', active && allRenders);
}

function suspend() {
  if (foregroundSprite) foregroundSprite.visible = false;
  if (previousForegroundSprite) previousForegroundSprite.visible = false;
  foregroundCrossfadeUntil = 0;
  syncCanvasClass(false);
}

async function initialize() {
  if (failed || app || initializing) return;
  initializing = true;
  try {
    await loadClassicScript(PIXI_MODULE_URL);
    PIXI = window.PIXI;
    if (!PIXI) throw new Error('PixiJS no publicó su API global');
    await loadClassicScript(PIXI_UNSAFE_EVAL_URL);
    app = new PIXI.Application();
    await app.init({
      width: 1,
      height: 1,
      resolution: 1,
      antialias: false,
      autoDensity: false,
      autoStart: false,
      backgroundAlpha: 0,
      preference: 'webgl'
    });
    app.ticker.stop();

    const view = app.canvas;
    view.id = 'pixi-terrain-canvas';
    view.setAttribute('aria-hidden', 'true');
    view.tabIndex = -1;
    const main = document.getElementById('main');
    const gameCanvas = document.getElementById('gameCanvas');
    if (!main || !gameCanvas) throw new Error('No se encontró el contenedor del juego');
    main.insertBefore(view, gameCanvas);

    const stage = new PIXI.Container();
    skySprite = new PIXI.Sprite(PIXI.Texture.from(skyCanvas));
    terrainContainer = new PIXI.Container();
    foregroundSprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
    foregroundSprite.visible = false;
    previousForegroundSprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
    previousForegroundSprite.visible = false;
    previousForegroundCanvas = document.createElement('canvas');
    skySprite.texture.source.scaleMode = 'linear';
    foregroundSprite.texture.source.scaleMode = 'nearest';
    stage.addChild(skySprite, terrainContainer, previousForegroundSprite, foregroundSprite);
    app.stage = stage;
    console.info('[pixi] Renderizador WebGL del terreno disponible');
  } catch (error) {
    failed = true;
    app = null;
    console.warn('[pixi] No se pudo inicializar WebGL; se mantiene Canvas 2D', error);
    syncCanvasClass(false);
  } finally {
    initializing = false;
  }
}

function setEnabled(value) {
  enabled = !!value;
  try {
    localStorage.setItem('meso.renderer.pixiTerrain', enabled ? '1' : '0');
  } catch (e) {}
  if (enabled) initialize();
  else syncCanvasClass(false);
  return enabled;
}

function skyColors(hour) {
  const phases = [
    [0, '#020A1A', '#041030', '#030813'],
    [5.5, '#1A1040', '#603020', '#C07040'],
    [7, '#5080C8', '#E8985A', '#E8C070'],
    [10, '#5BA3D8', '#A8C8E8', '#E8D090'],
    [14, '#87CEEB', '#D0E8F8', '#E8D5A3'],
    [17.5, '#4870C0', '#D06030', '#E09050'],
    [19, '#200830', '#7A2818', '#401008'],
    [21, '#070418', '#060A1A', '#020510'],
    [24, '#020A1A', '#041030', '#030813']
  ];
  let index = 0;
  for (let i = 0; i < phases.length - 1; i++) {
    if (hour >= phases[i][0] && hour < phases[i + 1][0]) {
      index = i;
      break;
    }
  }
  const from = phases[index];
  const to = phases[index + 1];
  const mix = (a, b, t) => {
    const parse = (color) => [
      parseInt(color.slice(1, 3), 16),
      parseInt(color.slice(3, 5), 16),
      parseInt(color.slice(5, 7), 16)
    ];
    const aa = parse(a);
    const bb = parse(b);
    return `rgb(${aa.map((value, channel) =>
      Math.round(value + (bb[channel] - value) * t)).join(',')})`;
  };
  const amount = (hour - from[0]) / (to[0] - from[0]);
  return [mix(from[1], to[1], amount), mix(from[2], to[2], amount), mix(from[3], to[3], amount)];
}

function updateSky(width, height, hour) {
  const skyKey = Math.floor(hour * 100) + '|' + width + 'x' + height;
  if (skyKey === lastSkyKey) return;
  lastSkyKey = skyKey;
  const colors = skyColors(hour);
  const gradient = skyContext.createLinearGradient(0, 0, 0, skyCanvas.height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(0.5, colors[1]);
  gradient.addColorStop(1, colors[2]);
  skyContext.fillStyle = gradient;
  skyContext.fillRect(0, 0, skyCanvas.width, skyCanvas.height);
  skySprite.texture.source.update();
  skySprite.width = width;
  skySprite.height = height;
}

function stageTerrain(chunks, cameraX, cameraY, zoom) {
  frameTerrain = chunks;
  clearFullTerrain();
  const live = new Set();
  for (const entry of chunks) {
    const key = entry.key;
    let record = chunkSprites.get(key);
    if (!record || record.canvas !== entry.canvas) {
      if (record) {
        terrainContainer.removeChild(record.sprite);
        record.sprite.destroy({ texture: true, textureSource: true });
      }
      record = {
        canvas: entry.canvas,
        sprite: new PIXI.Sprite(PIXI.Texture.from(entry.canvas)),
        lastSeen: 0
      };
      record.sprite.texture.source.scaleMode = 'nearest';
      record.sprite.roundPixels = true;
      chunkSprites.set(key, record);
      terrainContainer.addChild(record.sprite);
    }
    live.add(key);
    record.lastSeen = performance.now();
    record.sprite.position.set(
      Math.round(cameraX + entry.originC * entry.tileSize * zoom),
      Math.round(cameraY + entry.originR * entry.tileSize * zoom)
    );
    record.sprite.width = entry.canvas.width * zoom;
    record.sprite.height = entry.canvas.height * zoom;
  }
  for (const [key, record] of chunkSprites) {
    if (live.has(key)) {
      record.sprite.visible = true;
      continue;
    }
    record.sprite.visible = false;
  }
  if (chunkSprites.size > CHUNK_SPRITE_CACHE) {
    const stale = [...chunkSprites.entries()]
      .filter(([key]) => !live.has(key))
      .sort((a, b) => a[1].lastSeen - b[1].lastSeen);
    while (chunkSprites.size > CHUNK_SPRITE_CACHE && stale.length) {
      const [key, record] = stale.shift();
      terrainContainer.removeChild(record.sprite);
      record.sprite.destroy({ texture: true, textureSource: true });
      chunkSprites.delete(key);
    }
  }
}

function clearFullTerrain() {
  for (const record of fullTerrainSprites.values()) {
    terrainContainer.removeChild(record.sprite);
    record.sprite.destroy({ texture: true, textureSource: true });
  }
  fullTerrainSprites.clear();
  fullTerrainCanvas = null;
}

function stageFullTerrain(canvas, x, y, width, height, smooth, viewportWidth, viewportHeight) {
  frameTerrain = [];
  if (fullTerrainCanvas !== canvas) {
    clearFullTerrain();
    fullTerrainCanvas = canvas;
  }
  for (const record of chunkSprites.values()) {
    terrainContainer.removeChild(record.sprite);
    record.sprite.destroy({ texture: true, textureSource: true });
  }
  chunkSprites.clear();
  const scaleX = width / canvas.width, scaleY = height / canvas.height;
  const left = Math.max(0, Math.floor(-x / scaleX / FULL_TERRAIN_TILE_SIZE));
  const top = Math.max(0, Math.floor(-y / scaleY / FULL_TERRAIN_TILE_SIZE));
  const right = Math.min(Math.ceil(canvas.width / FULL_TERRAIN_TILE_SIZE) - 1,
    Math.floor((viewportWidth - x) / scaleX / FULL_TERRAIN_TILE_SIZE));
  const bottom = Math.min(Math.ceil(canvas.height / FULL_TERRAIN_TILE_SIZE) - 1,
    Math.floor((viewportHeight - y) / scaleY / FULL_TERRAIN_TILE_SIZE));
  for (const record of fullTerrainSprites.values()) record.sprite.visible = false;
  const scaleMode = smooth ? 'linear' : 'nearest';
  for (let row = top; row <= bottom; row++) {
    for (let col = left; col <= right; col++) {
      const key = col + ',' + row;
      const sx = col * FULL_TERRAIN_TILE_SIZE, sy = row * FULL_TERRAIN_TILE_SIZE;
      let record = fullTerrainSprites.get(key);
      if (!record) {
        const tile = document.createElement('canvas');
        tile.width = Math.min(FULL_TERRAIN_TILE_SIZE, canvas.width - sx);
        tile.height = Math.min(FULL_TERRAIN_TILE_SIZE, canvas.height - sy);
        const sprite = new PIXI.Sprite(PIXI.Texture.from(tile));
        record = { canvas: tile, sprite, revision: -1, lastSeen: 0 };
        fullTerrainSprites.set(key, record);
        terrainContainer.addChild(sprite);
      }
      if (record.revision !== fullTerrainRevision) {
        const g = record.canvas.getContext('2d');
        g.clearRect(0, 0, record.canvas.width, record.canvas.height);
        g.drawImage(canvas, sx, sy, record.canvas.width, record.canvas.height,
          0, 0, record.canvas.width, record.canvas.height);
        record.sprite.texture.source.update();
        record.revision = fullTerrainRevision;
      }
      record.sprite.texture.source.scaleMode = scaleMode;
      record.sprite.position.set(x + sx * scaleX, y + sy * scaleY);
      record.sprite.width = record.canvas.width * scaleX;
      record.sprite.height = record.canvas.height * scaleY;
      record.sprite.visible = true;
      record.lastSeen = performance.now();
    }
  }
  const stale = [...fullTerrainSprites.entries()]
    .filter(([, record]) => !record.sprite.visible)
    .sort((a, b) => a[1].lastSeen - b[1].lastSeen);
  while (fullTerrainSprites.size > CHUNK_SPRITE_CACHE && stale.length) {
    const [key, record] = stale.shift();
    terrainContainer.removeChild(record.sprite);
    record.sprite.destroy({ texture: true, textureSource: true });
    fullTerrainSprites.delete(key);
  }
}

function invalidateFullTerrain() {
  fullTerrainRevision++;
  foregroundCrossfadeUntil = performance.now() + 220;
}

function stageForeground(canvas, width, height) {
  if (!canvas || !foregroundSprite) return false;
  if (foregroundCanvas !== canvas) {
    foregroundCanvas = canvas;
    foregroundSprite.texture = PIXI.Texture.from(canvas);
    foregroundSprite.texture.source.scaleMode = 'nearest';
  }
  foregroundSprite.texture.source.update();
  const cssWidth = Math.max(1, canvas.clientWidth || width);
  const cssHeight = Math.max(1, canvas.clientHeight || height);
  foregroundSprite.position.set(0, 0);
  foregroundSprite.width = cssWidth;
  foregroundSprite.height = cssHeight;
  foregroundSprite.visible = true;
  const view = app.canvas;
  const bounds = {
    left: canvas.offsetLeft + 'px',
    top: canvas.offsetTop + 'px',
    width: canvas.clientWidth + 'px',
    height: canvas.clientHeight + 'px'
  };
  for (const [property, value] of Object.entries(bounds)) {
    if (view.style[property] !== value) view.style[property] = value;
  }
  return true;
}

function compose(options) {
  if (!canUse(options)) {
    suspend();
    return false;
  }
  const { width, height } = options;
  const canvas = options.foregroundCanvas;
  const cssWidth = Math.max(1, canvas && canvas.clientWidth ? canvas.clientWidth : width);
  const cssHeight = Math.max(1, canvas && canvas.clientHeight ? canvas.clientHeight : height);
  if (app.screen.width !== cssWidth || app.screen.height !== cssHeight) {
    app.renderer.resize(cssWidth, cssHeight);
  }
  try {
    // Pixi procesa terreno y cielo; entidades, HUD y efectos siguen en Canvas.
    // Subir el canvas completo a una textura por frame duplicaba 954×442 píxeles
    // y provocaba fotogramas de varios segundos en software/WebGL.
    const allRenders = false;
    if (foregroundSprite) foregroundSprite.visible = false;
    const now = performance.now();
    if (foregroundCrossfadeUntil > now && previousForegroundCanvas && previousForegroundCanvas.width === cssWidth && previousForegroundCanvas.height === cssHeight) {
      if (!previousForegroundSprite.texture || previousForegroundSprite.texture === PIXI.Texture.EMPTY) {
        previousForegroundSprite.texture = PIXI.Texture.from(previousForegroundCanvas);
      }
      previousForegroundSprite.texture.source.scaleMode = 'nearest';
      previousForegroundSprite.texture.source.update();
      previousForegroundSprite.position.set(0, 0);
      previousForegroundSprite.width = cssWidth;
      previousForegroundSprite.height = cssHeight;
      const remaining = Math.max(0, foregroundCrossfadeUntil - now);
      const progress = 1 - remaining / 220;
      previousForegroundSprite.alpha = Math.max(0, 1 - progress);
      previousForegroundSprite.visible = progress < 1;
      foregroundSprite.alpha = Math.max(0.18, progress);
    } else {
      if (previousForegroundSprite) previousForegroundSprite.visible = false;
      if (foregroundSprite) foregroundSprite.alpha = 1;
    }
    if (!allRenders && foregroundSprite) foregroundSprite.visible = false;
    updateSky(width, height, options.dayHour || 12);
    app.renderer.render(app.stage);
    if (canvas && now - previousSnapshotAt > 140) {
      if (previousForegroundCanvas.width !== cssWidth || previousForegroundCanvas.height !== cssHeight) {
        previousForegroundCanvas.width = cssWidth;
        previousForegroundCanvas.height = cssHeight;
      }
      const snapshotContext = previousForegroundCanvas.getContext('2d');
      snapshotContext.clearRect(0, 0, previousForegroundCanvas.width, previousForegroundCanvas.height);
      snapshotContext.drawImage(canvas, 0, 0, cssWidth, cssHeight);
      if (previousForegroundSprite && previousForegroundSprite.texture !== PIXI.Texture.EMPTY) {
        previousForegroundSprite.texture.source.update();
      }
      previousSnapshotAt = now;
    }
    syncCanvasClass(true, allRenders);
    return true;
  } catch (error) {
    failed = true;
    suspend();
    console.warn('[pixi] Fallo al componer el frame; se vuelve a Canvas 2D', error);
    return false;
  }
}

function status() {
  return {
    enabled,
    ready: !!app,
    failed,
    chunks: frameTerrain.length,
    terrainMode: fullTerrainCanvas ? 'full-cache' : (frameTerrain.length ? 'chunks' : 'pending'),
    fullTerrainTiles: fullTerrainSprites.size,
    foreground: !!(foregroundSprite && foregroundSprite.visible),
    spriteCache: chunkSprites.size + fullTerrainSprites.size,
    renderer: app ? app.renderer.type : null,
    canvasSize: app ? [app.screen.width, app.screen.height] : null
  };
}

window.MESO_PIXI = {
  initialize,
  enable: () => setEnabled(true),
  disable: () => setEnabled(false),
  toggle: () => setEnabled(!enabled),
  status
};

if (enabled) initialize();

export {
  beginFrame,
  canUse,
  compose,
  initialize,
  invalidateFullTerrain,
  suspend,
  stageFullTerrain,
  stageTerrain,
  status
};
