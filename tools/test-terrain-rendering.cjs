const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const engine = path.join(__dirname, '..', 'engine');

function testPuddles() {
  const paths = [];
  class TestPath {
    constructor() { this.commands = []; paths.push(this.commands); }
    moveTo(...args) { this.commands.push(['move', ...args]); }
    ellipse(...args) { this.commands.push(['ellipse', ...args]); }
    closePath() { this.commands.push(['close']); }
  }
  const context = { Path2D: TestPath };
  const source = fs.readFileSync(path.join(engine, 'weather-system.js'), 'utf8');
  vm.runInNewContext(source.replace('export function ', 'function ') +
    '\nthis.weather = createWeatherSystem({ random: () => 0.5 });', context);
  context.weather.restore({
    id: 'rain', remaining: 100, elapsed: 3,
    puddles: [
      { c: 2, r: 2, amount: 0.6, seed: 0.2 },
      { c: 12, r: 8, amount: 0.8, seed: 0.7 },
      { c: -100, r: -100, amount: 1, seed: 0.5 }
    ]
  });
  const ctx = { save() {}, restore() {}, fill() {}, stroke() {} };
  for (const iso of [false, true]) {
    context.weather.drawGround(ctx, 600, 400, (c, r) => ({ x: c * 32, y: r * 32 }), 32, iso);
    const commands = paths.at(-1);
    assert.deepEqual(commands.map(command => command[0]),
      ['move', 'ellipse', 'close', 'move', 'ellipse', 'close']);
    for (let i = 0; i < commands.length; i += 3) {
      const [, x, y, radiusX, , rotation] = commands[i + 1];
      assert.equal(commands[i][1], x + Math.cos(rotation) * radiusX);
      assert.equal(commands[i][2], y + Math.sin(rotation) * radiusX);
    }
  }
}

async function testTerrainTextures() {
  const sprites = [];
  function canvas(width = 1, height = 1) {
    const calls = [];
    return {
      width, height, calls,
      getContext: () => ({
        clearRect() {}, fillRect() {},
        drawImage(...args) { calls.push(args); },
        createLinearGradient: () => ({ addColorStop() {} })
      })
    };
  }
  class Container {
    constructor() { this.children = []; }
    addChild(...items) { this.children.push(...items); }
    removeChild(item) { this.children = this.children.filter(child => child !== item); }
  }
  class Sprite {
    constructor(texture) {
      this.texture = texture;
      this.visible = true;
      this.position = { set: (x, y) => { this.x = x; this.y = y; } };
      sprites.push(this);
    }
    destroy() { this.destroyed = true; }
  }
  const pixi = {
    Container, Sprite,
    Texture: {
      EMPTY: { source: { resource: canvas(), update() {} } },
      from: resource => ({
        source: { resource, updates: 0, update() { this.updates++; } }
      })
    },
    Application: class {
      constructor() {
        this.screen = { width: 1, height: 1 };
        this.canvas = { setAttribute() {} };
        this.ticker = { stop() {} };
        this.renderer = {
          type: 1, render() {},
          resize: (width, height) => { this.screen = { width, height }; }
        };
      }
      async init() {}
    }
  };
  const context = {
    URLSearchParams, performance,
    localStorage: { getItem: () => '0' },
    window: { location: { search: '' }, PIXI: pixi },
    document: {
      createElement: tag => tag === 'canvas' ? canvas() : {},
      head: { appendChild: script => queueMicrotask(() => script.onload()) },
      body: { classList: { toggle() {} } },
      getElementById: () => ({ insertBefore() {} })
    },
    console
  };
  let spriteBegins = 0;
  context.createPixiSpriteRenderer = (_, app) => {
    const container = new Container();
    app.stage.addChild(container);
    return {
      reset() {}, end() {}, begin() { spriteBegins++; },
      wrap: native => ({ native }), status: () => ({ sprites: 0 })
    };
  };
  const source = fs.readFileSync(path.join(engine, 'pixi-terrain-renderer.js'), 'utf8');
  vm.runInNewContext(source.slice(0, source.lastIndexOf('export {')).replace(/^import .*;\r?\n/gm, ''), context);
  await context.initialize();
  assert.equal(context.isEnabled(), false);
  context.window.MESO_PIXI.enable();
  assert.equal(context.isEnabled(), true);
  const app = vm.runInNewContext('app', context);
  assert.equal(app.stage.children.length, 4, 'Pixi debe separar cielo, terreno, vista general y sprites, sin capturas antiguas');
  const nativeContext = {};
  assert.equal(context.beginSprites(nativeContext, 800, 600, { zoom: 0.10 }), nativeContext,
    'La vista cercana debe mantener el contexto Canvas original, sin el coste del adaptador');
  assert.equal(spriteBegins, 0);
  const wrappedContext = context.beginSprites(nativeContext, 800, 600, { zoom: 0.09 });
  assert.notEqual(wrappedContext, nativeContext, 'La vista lejana debe activar sprites GPU');
  assert.equal(spriteBegins, 1);
  context.endSprites();
  assert.equal(context.beginSprites(wrappedContext, 800, 600, { zoom: 0.10 }), nativeContext,
    'Al acercarse no debe conservarse el adaptador GPU del frame anterior');
  assert.equal(context.beginSprites(nativeContext, 800, 600, { zoom: 0.02, pixelated: true }), nativeContext);
  assert.equal(context.beginSprites(nativeContext, 800, 600, { zoom: 0.02, interior: true }), nativeContext);
  assert.equal(spriteBegins, 1, 'Los filtros e interiores deben conservar su fallback Canvas');
  vm.runInNewContext('failed = true', context);
  assert.equal(context.isEnabled(), false, 'Un fallo de Pixi debe recuperar el detalle de Canvas');
  vm.runInNewContext('failed = false', context);
  const full = canvas(12000, 6000);
  const stage = (x = 0, y = 0) => {
    context.beginFrame({});
    context.stageFullTerrain(full, x, y, full.width, full.height, false, 800, 600);
  };
  stage();
  const first = sprites.at(-1);
  assert.equal(first.texture.source.resource.width, 1024);
  assert.equal(first.texture.source.resource.calls.length, 1);
  stage();
  assert.equal(first.texture.source.resource.calls.length, 1, 'No debe copiar texturas sin cambios');
  context.invalidateFullTerrain();
  context.compose({ width: 800, height: 600, foregroundCanvas: canvas(800, 600), dayHour: 12 });
  assert.equal(app.stage.children.length, 3, 'Invalidar terreno no debe añadir una copia del fotograma');
  stage();
  assert.equal(first.texture.source.resource.calls.length, 2, 'Debe publicar las celdas nuevas');
  assert.equal(first.texture.source.updates, 2);
  context.beginFrame({});
  assert.equal(first.visible, false, 'El overview no debe conservar terreno de otro frame');
  context.stageFullTerrain(full, -400, -200, 6000, 3000, false, 800, 600);
  const visible = sprites.filter(sprite => sprite !== sprites[0] && sprite.visible && !sprite.destroyed);
  assert.equal(visible.length, 6, 'Debe cubrir la ventana también con una caché escalada');
  assert.ok(visible.every(sprite => sprite.width === 512 && sprite.height === 512));
  assert.ok(visible.some(sprite => sprite.x === 624 && sprite.y === 312));
  for (let y = 0; y < full.height; y += 1024) {
    for (let x = 0; x < full.width; x += 1024) stage(-x, -y);
  }
  assert.ok(context.status().fullTerrainTiles <= 256, 'La caché GPU debe estar acotada');
  assert.ok(sprites.every(sprite => sprite.texture.source.resource.width <= 1024 &&
    sprite.texture.source.resource.height <= 1024));
  context.stageTerrain([], 0, 0, 1);
  assert.equal(context.status().fullTerrainTiles, 0);
  assert.equal(context.status().terrainMode, 'pending');
  assert.ok(first.destroyed);
  context.window.MESO_PIXI.disable();
  assert.equal(context.isEnabled(), false);
}

function testWheelZoom(file) {
  const source = fs.readFileSync(file, 'utf8');
  const start = source.indexOf("canvas.addEventListener('wheel', (ev) => {");
  const end = source.indexOf('}, { passive: false });', start);
  assert.ok(start >= 0 && end >= 0, 'No se encontró el controlador de rueda');
  let wheel;
  const state = {
    canvas: { addEventListener: (_, handler) => { wheel = handler; } },
    document: { getElementById: () => null },
    window: {}, startLocked: false, worldMapOverlayVisible: false,
    observatory: { estaAbierto: () => false }, _focoEntidad: null,
    loadingRevealZoomActive: false, fitTransition: null,
    zoom: 0.85, targetZoom: 0.85, ZOOM_MIN: 0.02, ZOOM_MAX: 4,
    followPlayer: false, targetCam: {}, zoomAnchor: null, camVX: 1, camVY: 1,
    getCanvasPointerPosition: () => ({ x: 120, y: 80 }),
    screenToWorldFloat: () => ({ x: 7, y: 9 }),
    markCameraInput() {}
  };
  vm.runInNewContext(source.slice(start, end + '}, { passive: false });'.length), state);
  const event = { deltaY: 1, preventDefault() {} };
  wheel(event);
  assert.equal(state.zoom, 0.85, 'La rueda no debe cambiar el zoom instantáneamente');
  assert.ok(Math.abs(state.targetZoom - 0.782) < 1e-10, 'Debe cruzar 0,82 gradualmente');
  assert.deepEqual({ ...state.zoomAnchor }, { sx: 120, sy: 80, wx: 7, wy: 9 });
  assert.equal(state.targetCam, null);
  state.zoom = 0.6;
  state.targetZoom = 0.02;
  state.loadingRevealZoomActive = true;
  state.fitTransition = {};
  wheel(event);
  assert.ok(Math.abs(state.targetZoom - 0.552) < 1e-10, 'Debe partir del zoom visible al interrumpir una transición');
  assert.equal(state.loadingRevealZoomActive, false);
  assert.equal(state.fitTransition, null);
}

function testRefactoredSpriteDetail() {
  const file = path.join(engine, 'NewEngine', 'game-engine-refactor', 'game-engine.js');
  const source = fs.readFileSync(file, 'utf8');
  const start = source.indexOf('let zoomLodVeryLow =');
  const end = source.indexOf('function zoomTerrainLowDetailMode()', start);
  assert.ok(start >= 0 && end >= 0, 'No se encontraron los controles de detalle');
  const state = { zoom: 0.2, pixiTerrainRenderer: { isEnabled: () => state.pixi }, pixi: false };
  vm.runInNewContext(source.slice(start, end), state);
  assert.equal(state.zoomLowDetailMode(), true);
  assert.equal(state.zoomVeryLowDetail(), true);
  state.pixi = true;
  assert.equal(state.zoomLowDetailMode(), false);
  assert.equal(state.zoomVeryLowDetail(), false);
  state.pixi = false;
  state.zoom = 0.3;
  assert.equal(state.zoomVeryLowDetail(), true, 'Canvas debe conservar la histéresis');
  state.zoom = 0.6;
  assert.equal(state.zoomLowDetailMode(), false);
  assert.equal(state.zoomVeryLowDetail(), false);
}

function testSpatialQueries() {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(engine, 'scene-manager.js'), 'utf8'), context);
  const scene = context.window.SceneManager;
  const first = { x: 1, y: 1 };
  const second = { col: 30, row: 25 };
  const outside = { x: 300, y: 300 };
  const extra = { x: 12, y: 12 };
  const invalid = { x: NaN, y: 2 };
  scene.init(4);
  scene.rebuild([first, first, second, outside, invalid]);
  scene.update(extra);
  const output = ['old'];
  assert.equal(scene.queryRect(0, 0, 2, 2, output), output);
  assert.deepEqual(output, [first], 'La consulta pequeña no debe duplicar entidades');
  assert.deepEqual(scene.queryRect(-50, -50, 50, 50, output), [first, second, extra],
    'La consulta grande debe devolver cada entidad visible una sola vez');
  outside.x = 45;
  outside.y = 45;
  assert.deepEqual(scene.queryRect(-50, -50, 50, 50, output), [first, second, outside, extra],
    'La consulta grande debe usar la posición actual aunque el índice aún no se haya sincronizado');
  scene.remove(extra);
  assert.deepEqual(scene.queryRect(-50, -50, 50, 50, output), [first, second, outside]);
}

function testWindScaling() {
  const source = fs.readFileSync(path.join(engine, 'tree-art.js'), 'utf8');
  const match = source.match(/export function scaleSwayForZoom\([^]*?\n\}/);
  assert.ok(match, 'No se encontró el escalado del viento');
  const context = {};
  vm.runInNewContext(match[0].replace('export ', ''), context);
  assert.equal(context.scaleSwayForZoom(2, 0.02, true), 0.04);
  assert.equal(context.scaleSwayForZoom(2, 1, true), 2);
  assert.equal(context.scaleSwayForZoom(2, 2, true), 2);
  assert.equal(context.scaleSwayForZoom(2, 0.02, false), 2);
}

function testNpcSwayIsolation(file) {
  const source = fs.readFileSync(file, 'utf8');
  const start = source.indexOf('spriteSinFiltro(_entitySortKey(ent), function drawNpc() {');
  const end = source.indexOf('\n          });', start);
  assert.ok(start >= 0 && end > start, 'No se encontró el dibujo del aldeano');
  const draw = source.slice(start, end + '\n          });'.length);
  const cases = [
    { type: 'normal', failing: false }, { type: 'normal', failing: true },
    { type: 'custom', failing: true }, { type: 'bottle', failing: true }
  ];
  for (const deferred of [false, true]) for (const { type, failing } of cases) {
    let offset = 10;
    let drawnOffset;
    let pending;
    const stack = [];
    const failure = new Error('NPC drawing failed');
    const context = {
      ent: { id: 'drunk', isDrunk: true, bottleVisible: type === 'bottle' },
      now: 1000, npcCustomSprite: type === 'custom' ? {} : null,
      palette: {}, px: 0, py: 0, scale: 1, dir: 'down', walkFrame: 0, spriteW: 16, spriteH: 16,
      _occlusionSprites: new Map(),
      ctx: {
        save() { stack.push(offset); },
        restore() { offset = stack.pop(); },
        translate(x) { offset += x; },
        drawImage() { drawnOffset = offset; throw failure; },
        fillRect() { throw failure; }
      },
      _entitySortKey: () => 0,
      spriteSinFiltro: (_depth, callback) => { pending = callback; if (!deferred) callback(); },
      characterAnimState: () => ({}),
      drawCharacterPixels() {
        drawnOffset = offset;
        if (failing && type === 'normal') throw failure;
      }
    };
    const render = () => {
      vm.runInNewContext(draw, context);
      if (deferred) {
        assert.equal(context._occlusionSprites.size, 0,
          'Un sprite diferido no debe revelarse antes de dibujarse');
        pending();
      }
    };
    if (failing) assert.throws(render, error => error === failure);
    else render();
    assert.equal(drawnOffset, 10 + Math.sin(1000 * 0.004 + 5) * 1.5,
      'El aldeano debe conservar su balanceo');
    assert.equal(offset, 10, 'El balanceo del aldeano no debe desplazar otros sprites ni el HUD');
    assert.equal(stack.length, 0, 'El dibujo no debe acumular estados del contexto');
    if (!failing) assert.equal(context._occlusionSprites.get(context.ent).draw, pending,
      'La oclusión del aldeano debe usar el mismo dibujo, incluidos sus accesorios');
  }
}

function testAnimalOcclusionCapture(file) {
  const source = fs.readFileSync(file, 'utf8');
  for (const kind of ['horse', 'dog']) {
    const start = source.indexOf(kind === 'horse' ? 'const horseOptions = {' : 'const dogBase =');
    const marker = kind === 'horse'
      ? '_occlusionSprites.set(ent, { ...horseBox, draw: drawHorse });'
      : '_occlusionSprites.set(ent, { ...dogBox, draw: drawDog });';
    const end = source.indexOf(marker, start);
    assert.ok(start >= 0 && end > start, 'No se encontró el dibujo original de ' + kind);
    const calls = [];
    const box = { x: 13, y: 29, w: 47, h: 31 };
    const context = {
      ent: { x: 2, _petHop: 3, moveTarget: { x: 1 } }, now: 1234,
      player: {}, ctx: {}, cxH: 10, cyH: 20, anchoH: 40, dirH: 'up',
      cx: 10, cyBase: 20, baseH: 12, baseW: 14, facingLeft: true,
      _occlusionSprites: new Map(),
      horseStateFor: () => 'trot', horseActPhase: () => 0.25, horseCoatOf: () => 2,
      drawAnimal: (...args) => { calls.push(args); return box; }
    };
    vm.runInNewContext(source.slice(start, end + marker.length), context);
    assert.equal(calls.length, 1);
    const recorded = context._occlusionSprites.get(context.ent);
    assert.deepEqual([recorded.x, recorded.y, recorded.w, recorded.h], [box.x, box.y, box.w, box.h],
      'La caja de oclusión debe ser la devuelta por el sprite real');
    recorded.draw();
    assert.deepEqual(calls[1], calls[0],
      'La revelación debe mantener posición, salto, escala, orientación y fotograma de ' + kind);
    assert.equal(calls[1][5], calls[0][5], 'Las opciones del fotograma deben reutilizarse');
  }
}

function testOcclusionSpriteReuse(file) {
  const source = fs.readFileSync(file, 'utf8');
  const start = source.indexOf('function drawOccludedReveals(rects)');
  const end = source.indexOf('\nfunction isTreeOccludingPlayer', start);
  assert.ok(start >= 0 && end > start, 'No se encontró el pase de oclusión');
  const painted = [];
  const actors = [
    { kind: 'player', x: 1, y: 1 },
    { kind: 'horse', x: 2, y: 1 },
    { kind: 'pet', petType: 'dog', x: 1, y: 2 }
  ];
  const records = new Map(actors.map(ent => [ent, {
    x: 45, y: 50, w: 20, h: 30, draw: () => painted.push(ent.kind)
  }]));
  records.set({ kind: 'horse', x: 2, y: 2 }, {
    x: 300, y: 300, w: 20, h: 30, draw: () => painted.push('not-occluded')
  });
  records.set({ kind: 'player', x: 100, y: 100 }, {
    x: 45, y: 50, w: 20, h: 30, draw: () => painted.push('distant')
  });
  let scanned = 0;
  const context = {
    window: { get entities() { scanned++; return actors; } },
    player: { x: 1, y: 1 }, _playerScreenBox: null, _occlusionSprites: records,
    ctx: {
      save() {}, restore() {}, beginPath() {}, arc() {}, closePath() {}, fill() {}, clip() {},
      createRadialGradient: () => ({ addColorStop() {} })
    },
    getTileSize: () => 24, worldToScreen: () => ({ x: 45, y: 65 }),
    DEFAULT_PALETTE: {}, drawCharacterPixels: () => painted.push('fallback-character'),
    drawAnimal: () => painted.push('fallback-animal'), horseStateFor: () => 'walk', horseCoatOf: () => 0
  };
  vm.runInNewContext(source.slice(start, end) + '\nthis.draw = drawOccludedReveals;', context);
  context.draw([{ x: 35, y: 45, w: 40, h: 50 }]);
  assert.deepEqual(painted, ['player', 'horse', 'pet'],
    'La oclusión debe reutilizar el dibujo exacto de cada personaje, caballo y perro, sin copias alternativas');
  assert.equal(scanned, 0, 'El pase no debe recorrer todas las entidades del mundo');
}

function testHorseRestore(file) {
  const source = fs.readFileSync(file, 'utf8');
  const start = source.indexOf('function ensureHorsesAndPosts()');
  const end = source.indexOf('\n// Postes de amarre', start);
  assert.ok(start >= 0 && end >= 0, 'No se encontró la inicialización de caballos');
  const original = { id: 'horse-1', kind: 'horse', col: 1, row: 1 };
  const context = {
    window: { entities: [original] }, COLS: 10, ROWS: 10,
    grid: Array.from({ length: 10 }, () => Array(10).fill(null)),
    horseList: () => context.window.entities.filter(e => e.kind === 'horse'),
    dedupeEntityArray: list => list,
    findNearbyFreeSpot: (col, row) => ({ col, row }),
    notify() {}
  };
  vm.runInNewContext(source.slice(start, end), context);
  assert.equal(context.ensureHorsesAndPosts(), 1);
  assert.deepEqual(context.window.entities, [original], 'Una partida restaurada no debe crear caballos duplicados');
  assert.equal(context.ensureHorsesAndPosts(), 1);
  context.window = { entities: [] };
  context.window._horsesSpawned = false;
  assert.equal(context.ensureHorsesAndPosts(), 1, 'Una partida nueva debe seguir creando caballos');
  assert.equal(context.window.entities[0].kind, 'horse');
}

function testEntityDedupe(file) {
  const source = fs.readFileSync(file, 'utf8');
  const start = source.indexOf('function dedupeEntityArray(list)');
  const end = source.indexOf('\nfunction validateSavedAppState', start);
  assert.ok(start >= 0 && end > start, 'No se encontró la deduplicación de entidades');
  const context = {};
  vm.runInNewContext(source.slice(start, end) + '\nthis.dedupeEntityArray = dedupeEntityArray;', context);
  const list = [
    { id: 'horse-1', kind: 'horse', x: 10, y: 10 },
    { id: 'horse-1', kind: 'horse', x: 20, y: 20 },
    { id: 'npc-1', kind: 'npc', x: 2, y: 3 },
    { id: 'npc-1', kind: 'npc', x: 9, y: 9 },
    { kind: 'rabbit', x: 4, y: 4 },
    { kind: 'rabbit', x: 4, y: 4 }
  ];
  context.dedupeEntityArray(list);
  assert.equal(list.length, 3, 'Debe quedar una entidad por id y una por coordenada sin id');
  assert.deepEqual(list.map(ent => ent.id || ent.kind), ['horse-1', 'npc-1', 'rabbit']);
}

function testLegacyPreloadRemoval() {
  const classic = fs.readFileSync(path.join(engine, 'game-engine-preload-utils.js'), 'utf8');
  assert.doesNotMatch(classic,
    /await cacheIcons\(p\)|await buildSpritesheet\(p\)|await preRenderEntities\(p,/,
    'El precargador no debe construir otra vez iconos, atlas y entidades placeholder');
  assert.match(classic, /Sprites nuevos/, 'El precargador debe pasar directamente al sistema nuevo');
  for (const file of [
    path.join(engine, 'game-engine-sprite-runtime-utils.js')
  ]) {
    const runtime = fs.readFileSync(file, 'utf8');
    assert.match(runtime, /window\._mesoSpriteGenerationRunning/,
      'Las generaciones concurrentes deben compartir una única operación');
  }
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(index, /window\.__mesoPreload && window\.__mesoPreload\.entityPixels/,
    'Electron no debe descargar entity-pixels una segunda vez desde la página');
}

function testLowZoomStaticOverviewBothEngines(file) {
  const source = fs.readFileSync(file, 'utf8');
  const match = source.match(/const _staticOverviewActive\s*=[^;]+;/);
  assert.ok(match, 'No se encontró la activación del overview estático');
  assert.match(match[0], /zoom\s*<\s*0\.48/,
    'El overview sólo puede activar en vista muy lejana');
}

function testLowZoomActorSprites(file) {
  const source = fs.readFileSync(file, 'utf8');
  const start = source.indexOf('function staticOverviewImageKeyForEntity(ent)');
  const end = source.indexOf('\nfunction paintStaticOverviewSprite', start);
  assert.ok(start >= 0 && end > start, 'No se encontró el mapa de sprites del overview');
  const context = {
    pickForestTreeTemplateIndex: () => 0,
    arteDeArbolPara: key => key,
    hasRegisteredSprite: key => ['character_down','horse','dog','rabbit','fox','cow','pig','sheep'].includes(key)
  };
  vm.runInNewContext(source.slice(start, end) + '\nthis.staticKey = staticOverviewImageKeyForEntity;', context);
  assert.equal(context.staticKey({ kind:'npc', dir:'down' }), 'character_down');
  assert.equal(context.staticKey({ kind:'horse' }), 'horse');
  assert.equal(context.staticKey({ kind:'pet', petType:'dog' }), 'dog');
  assert.equal(context.staticKey({ kind:'rabbit' }), 'rabbit');
  assert.equal(context.staticKey({ kind:'fox' }), 'fox');
  assert.equal(context.staticKey({ kind:'livestock', animalType:'cow' }), 'cow');
  const loop = source.match(/if \(!ent \|\| ent\._flyLoop \|\| ent\.subtype === 'soviet_fighter_jet'\)[^;]*;/);
  assert.ok(loop, 'El atlas lejano debe recorrer todas las entidades visibles');
  assert.doesNotMatch(loop[0], /\!\['tree', 'ambient'\]/,
    'Los personajes y animales ya no deben excluirse del atlas lejano');
  assert.match(source, /paintStaticOverviewFallback/,
    'El registro lejano debe construir una silueta cuando una entidad no tiene clave');
  assert.match(source, /const px = \(x - \(y - 1\)\) \* isoTileW/,
    'El fallback isométrico debe usar las coordenadas de atlas ya calculadas');
}

function testTreeArtSelection(file) {
  const source = fs.readFileSync(file, 'utf8');
  const match = source.match(/function resolveTreeSpriteVariant\([^]*?\n\}/);
  assert.ok(match, 'No se encontró la selección de árboles');
  let newArtReady = true;
  const context = {
    window: {},
    arteDeArbolPara: () => newArtReady ? 'tree2_sup' : null,
    pickForestTreeTemplateIndex: () => 6,
    hasRegisteredSprite: key => key === 'tree0',
    worldTileNoise: () => 0
  };
  vm.runInNewContext(match[0], context);
  assert.equal(context.resolveTreeSpriteVariant('named-tree', 3, 5), 'tree2_sup',
    'Una variante sin plantilla propia debe usar el arte nuevo disponible');
  newArtReady = false;
  assert.equal(context.resolveTreeSpriteVariant('named-tree', 3, 5), 'tree0',
    'Sin arte nuevo se debe conservar el sprite anterior, no ocultar el árbol');
  newArtReady = true;
  assert.equal(context.resolveTreeSpriteVariant('named-tree', 3, 5), 'tree2_sup',
    'La selección debe actualizarse cuando termina el recorte diferido');
}

async function main() {
  testPuddles();
  await testTerrainTextures();
  testRefactoredSpriteDetail();
  testSpatialQueries();
  testWindScaling();
  testNpcSwayIsolation(path.join(engine, 'game-engine.js'));
  testNpcSwayIsolation(path.join(engine, 'NewEngine', 'game-engine-refactor', 'game-engine.js'));
  testOcclusionSpriteReuse(path.join(engine, 'game-engine.js'));
  testOcclusionSpriteReuse(path.join(engine, 'NewEngine', 'game-engine-refactor', 'game-engine.js'));
  testAnimalOcclusionCapture(path.join(engine, 'game-engine.js'));
  testAnimalOcclusionCapture(path.join(engine, 'NewEngine', 'game-engine-refactor', 'game-engine.js'));
  testTreeArtSelection(path.join(engine, 'game-engine.js'));
  testTreeArtSelection(path.join(engine, 'NewEngine', 'game-engine-refactor', 'game-engine.js'));
  testHorseRestore(path.join(engine, 'game-engine.js'));
  testHorseRestore(path.join(engine, 'NewEngine', 'game-engine-refactor', 'game-engine.js'));
  testEntityDedupe(path.join(engine, 'game-engine.js'));
  testEntityDedupe(path.join(engine, 'NewEngine', 'game-engine-refactor', 'game-engine.js'));
  testLegacyPreloadRemoval();
  testLowZoomStaticOverviewBothEngines(path.join(engine, 'game-engine.js'));
  testLowZoomStaticOverviewBothEngines(path.join(engine, 'NewEngine', 'game-engine-refactor', 'game-engine.js'));
  testLowZoomActorSprites(path.join(engine, 'game-engine.js'));
  testLowZoomActorSprites(path.join(engine, 'NewEngine', 'game-engine-refactor', 'game-engine.js'));
  testWheelZoom(path.join(engine, 'game-engine.js'));
  testWheelZoom(path.join(engine, 'NewEngine', 'game-engine-refactor', 'game-engine.js'));
  const engineSource = fs.readFileSync(path.join(engine, 'game-engine.js'), 'utf8');
  assert.match(engineSource,
    /let _terrainCached = zoom >= 0\.82 && !_overviewTerrain/,
    'El zoom lejano no debe conservar ni mostrar cachés rectangulares');
  assert.match(engineSource,
    /if \(zoom >= 0\.82 && !_overviewTerrain\) for/,
    'El pintado por celdas debe desactivarse mientras se usa el overview');
  assert.match(engineSource,
    /const ZOOM_MIN = 0\.02/,
    'El zoom mínimo debe permitir encajar el mapa completo');
  console.log('Terreno y zoom: caché GPU, rueda, balanceo aislado y oclusión sin sprites alternativos verificados.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
