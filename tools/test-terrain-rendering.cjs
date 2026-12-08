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
  const source = fs.readFileSync(path.join(engine, 'pixi-terrain-renderer.js'), 'utf8');
  vm.runInNewContext(source.slice(0, source.lastIndexOf('export {')), context);
  await context.initialize();
  context.window.MESO_PIXI.enable();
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
  assert.ok(context.status().fullTerrainTiles <= 24, 'La caché GPU debe estar acotada');
  assert.ok(sprites.every(sprite => sprite.texture.source.resource.width <= 1024 &&
    sprite.texture.source.resource.height <= 1024));
  context.stageTerrain([], 0, 0, 1);
  assert.equal(context.status().fullTerrainTiles, 0);
  assert.equal(context.status().terrainMode, 'pending');
  assert.ok(first.destroyed);
}

async function main() {
  testPuddles();
  await testTerrainTextures();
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
  assert.match(engineSource,
    /fitMapToViewSmooth\(360\)/,
    'Alejar por debajo del umbral debe activar el encuadre completo');
  console.log('Terreno: charcos independientes, texturas parciales y caché GPU verificadas.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
