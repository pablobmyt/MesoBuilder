const fs = require('node:fs');
const path = require('node:path');

async function checkSprites(source, pixiSource, lodSource) {
  (0, eval)(pixiSource);
  const lodUrl = URL.createObjectURL(new Blob([lodSource], { type: 'text/javascript' }));
  const { createTextureLodCache, getTextureLodInfo, textureLodLevel } = await import(lodUrl);
  source = source.replace("'./texture-lod.js'", JSON.stringify(lodUrl));
  const { createPixiSpriteRenderer } = await import(URL.createObjectURL(
    new Blob([source], { type: 'text/javascript' })));
  const app = new PIXI.Application();
  await app.init({ width: 64, height: 64, autoStart: false, preference: 'webgl', backgroundAlpha: 0 });
  app.ticker.stop();
  const renderer = createPixiSpriteRenderer(PIXI, app);
  const makeCanvas = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    return canvas;
  };
  const image = makeCanvas();
  const paint = image.getContext('2d');
  paint.fillStyle = '#f00';
  paint.fillRect(0, 0, 32, 64);
  paint.fillStyle = '#0f0';
  paint.fillRect(32, 0, 32, 64);
  const results = [];
  function check(name, draw, samples, after = () => {}) {
    const expected = makeCanvas(), native = makeCanvas(), actual = makeCanvas();
    const expectedContext = expected.getContext('2d', { willReadFrequently: true });
    const nativeContext = native.getContext('2d', { willReadFrequently: true });
    expectedContext.imageSmoothingEnabled = nativeContext.imageSmoothingEnabled = false;
    draw(expectedContext);
    renderer.begin(nativeContext, 64, 64);
    draw(renderer.wrap(nativeContext));
    renderer.end();
    renderer.end();
    after(expectedContext);
    after(nativeContext);
    for (const property of ['globalAlpha', 'fillStyle', 'font', 'imageSmoothingEnabled']) {
      if (typeof expectedContext[property] === 'object') continue;
      if (expectedContext[property] !== nativeContext[property]) throw new Error(`${name}: state ${property} lost`);
    }
    app.renderer.render(app.stage);
    const output = actual.getContext('2d', { willReadFrequently: true });
    output.drawImage(app.canvas, 0, 0);
    output.drawImage(native, 0, 0);
    for (const [x, y] of samples) {
      const want = expectedContext.getImageData(x, y, 1, 1).data;
      const got = output.getImageData(x, y, 1, 1).data;
      if (want.some((value, i) => Math.abs(value - got[i]) > 3)) {
        throw new Error(`${name} at ${x},${y}: ${got} != ${want}`);
      }
    }
    results.push(name);
  }
  check('crop, transform, alpha and flip', ctx => {
    ctx.globalAlpha = 0.5;
    ctx.translate(48, 4);
    ctx.scale(-1, 1);
    ctx.drawImage(image, 32, 0, 32, 64, 0, 0, 32, 32);
  }, [[20, 10], [40, 20], [5, 5]]);
  check('GPU/vector/GPU order and trailing vectors', ctx => {
    ctx.drawImage(image, 0, 0);
    ctx.fillStyle = '#00f';
    ctx.fillRect(8, 8, 40, 40);
    ctx.drawImage(image, 32, 0, 32, 64, 24, 24, 32, 32);
    ctx.fillStyle = '#ff0';
    ctx.fillRect(40, 40, 8, 8);
  }, [[4, 4], [12, 12], [30, 30], [44, 44]]);
  check('clip restoration', ctx => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(8, 8, 16, 16);
    ctx.clip();
    ctx.drawImage(image, 0, 0);
    ctx.restore();
    ctx.drawImage(image, 32, 0, 32, 64, 32, 0, 32, 64);
  }, [[0, 0], [12, 12], [28, 12], [40, 12]]);
  check('cached ellipse and image ordering', ctx => {
    ctx.fillStyle = '#00f';
    ctx.beginPath();
    ctx.ellipse(32, 32, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(image, 32, 0, 32, 64, 24, 24, 8, 8);
  }, [[16, 32], [28, 28], [0, 0]]);
  check('ellipse retains its path transform', ctx => {
    ctx.fillStyle = '#00f';
    ctx.beginPath();
    ctx.ellipse(32, 32, 20, 8, 0, 0, Math.PI * 2);
    ctx.translate(20, 20);
    ctx.fill();
    ctx.resetTransform();
    ctx.drawImage(image, 0, 0, 8, 8);
  }, [[16, 32], [32, 32], [52, 52]]);
  check('rotated sprites', ctx => {
    ctx.translate(32, 32);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(image, 0, 0, 16, 16);
  }, [[20, 36], [20, 44], [40, 40]]);
  check('bounded text and image shadows', ctx => {
    ctx.shadowColor = '#00f';
    ctx.shadowOffsetX = 12;
    ctx.drawImage(image, 0, 0, 8, 8);
    ctx.shadowColor = 'transparent';
    ctx.font = '20px monospace';
    ctx.fillStyle = '#00f';
    ctx.fillText('M', 20, 30);
    ctx.drawImage(image, 48, 48, 8, 8);
  }, [[4, 4], [16, 4], [22, 16], [25, 28], [52, 52]]);
  check('gradient and nested vector state', ctx => {
    const gradient = ctx.createLinearGradient(0, 0, 64, 0);
    gradient.addColorStop(0, '#f00');
    gradient.addColorStop(1, '#00f');
    ctx.fillStyle = gradient;
    ctx.fillRect(8, 8, 40, 40);
    ctx.save();
    ctx.translate(4, 4);
    ctx.fillStyle = '#0f0';
    ctx.fillRect(16, 16, 8, 8);
    ctx.restore();
    ctx.fillRect(8, 48, 40, 8);
    ctx.drawImage(image, 56, 56, 8, 8);
  }, [[12, 12], [24, 24], [40, 40], [12, 52], [40, 52]]);
  check('save and clip survive the GPU/Canvas boundary', ctx => {
    ctx.save();
    ctx.translate(8, 8);
    ctx.fillStyle = '#00f';
    ctx.beginPath();
    ctx.rect(0, 0, 16, 16);
    ctx.clip();
    ctx.drawImage(image, 0, 0);
  }, [[12, 12], [28, 12], [44, 44]], ctx => {
    ctx.restore();
    ctx.fillRect(40, 40, 8, 8);
  });
  check('readback flattening', ctx => {
    ctx.drawImage(image, 0, 0);
    if (ctx.getImageData(4, 4, 1, 1).data[0] !== 255) throw new Error('Readback lost GPU image');
    ctx.fillStyle = '#00f';
    ctx.fillRect(8, 8, 8, 8);
  }, [[4, 4], [12, 12], [40, 40]]);
  check('pixel writes can clear previous GPU pixels', ctx => {
    ctx.drawImage(image, 0, 0);
    ctx.putImageData(new ImageData(8, 8), 8, 8);
  }, [[4, 4], [12, 12], [40, 40]]);
  check('destination compositing fallback', ctx => {
    ctx.drawImage(image, 0, 0, 16, 16);
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#00f';
    ctx.fillRect(0, 0, 32, 32);
    ctx.globalCompositeOperation = 'source-over';
  }, [[4, 4], [20, 20], [40, 40]]);
  check('new frame removes previous sprites', ctx => {
    ctx.drawImage(image, 0, 0, 8, 8);
  }, [[4, 4], [20, 20], [40, 40]]);
  const count = renderer.status().textures;
  check('shared source is reused', ctx => ctx.drawImage(image, 0, 0, 8, 8), [[4, 4]]);
  if (renderer.status().textures !== count) throw new Error('Source texture was duplicated');
  check('independent smooth and pixel-art sampling', ctx => {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0, 16, 16);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(image, 24, 0, 16, 16);
  }, [[4, 4], [28, 4]]);
  const imageSprites = renderer.container.children.filter(sprite =>
    sprite.visible && getTextureLodInfo(sprite.texture.source.resource));
  if (imageSprites.length !== 2 || imageSprites[0].texture.source.scaleMode !== 'nearest' ||
      imageSprites[1].texture.source.scaleMode !== 'linear' ||
      !imageSprites[1].texture.source.autoGenerateMipmaps) {
    throw new Error('Sampling quality leaked between sprites');
  }
  const large = document.createElement('canvas');
  large.width = 256;
  large.height = 128;
  const largePaint = large.getContext('2d');
  largePaint.fillStyle = '#f00';
  largePaint.fillRect(0, 0, 128, 128);
  largePaint.fillStyle = '#0f0';
  largePaint.fillRect(128, 0, 128, 128);
  check('far sprites upload a smaller texture, not the original', ctx => {
    ctx.drawImage(large, 0, 0, 8, 4);
  }, [[1, 1], [6, 1]]);
  const far = renderer.container.children.find(sprite =>
    sprite.visible && getTextureLodInfo(sprite.texture.source.resource));
  const farImage = far.texture.source.resource;
  if (farImage.width !== 16 || farImage.height !== 8 || far.width !== 8 || far.height !== 4 ||
      renderer.container.children.some(sprite => sprite.texture.source.resource === large)) {
    throw new Error('LOD did not reduce the uploaded sprite texture by 256x without changing geometry');
  }
  check('the reduced texture is reused on the next frame', ctx => ctx.drawImage(large, 0, 0, 8, 4), [[1, 1]]);
  if (!renderer.container.children.some(sprite => sprite.visible && sprite.texture.source.resource === farImage)) {
    throw new Error('A cached LOD was regenerated');
  }
  check('zooming in restores the original texture', ctx => ctx.drawImage(large, 0, 0), [[4, 4]]);
  if (!renderer.container.children.some(sprite => sprite.visible && sprite.texture.source.resource === large)) {
    throw new Error('Zooming in retained a low-resolution texture');
  }
  if (textureLodLevel(256, 128, 8, 4) !== 4 || textureLodLevel(256, 128, 16, 8) !== 3 ||
      textureLodLevel(256, 128, 256, 128) !== 0) throw new Error('LOD pixel-density selection is incorrect');
  const bounded = createTextureLodCache(256);
  const firstLod = bounded.get(image, 0, 0, 64, 64, 4, 4);
  if (bounded.get(image, 0, 0, 64, 64, 4, 4) !== firstLod || bounded.status().generated !== 1) {
    throw new Error('LOD cache missed an identical request');
  }
  bounded.get(makeCanvas(), 0, 0, 64, 64, 4, 4);
  if (bounded.status().bytes > 256 || bounded.status().entries !== 1 || getTextureLodInfo(firstLod.image).active) {
    throw new Error('LOD cache did not evict the least recently used level within budget');
  }
  results.push('LOD memory budget and physical pixel density');
  const canvasLods = createTextureLodCache();
  const canvasOutput = makeCanvas().getContext('2d');
  canvasOutput.scale(2, 2);
  canvasLods.drawImage(canvasOutput, large, 0, 0, 256, 128, 4, 4, 8, 4);
  const canvasLevel = canvasLods.get(large, 0, 0, 256, 128, 16, 8);
  if (canvasLevel.width !== 32 || canvasLevel.height !== 16 || canvasLods.status().generated !== 1 ||
      canvasOutput.getImageData(12, 12, 1, 1).data[0] !== 255 ||
      canvasOutput.getImageData(20, 12, 1, 1).data[1] !== 255 ||
      canvasOutput.getImageData(4, 4, 1, 1).data[3] !== 0) {
    throw new Error('Canvas LOD did not preserve crop, placement and physical resolution');
  }
  if (canvasLods.get(large, 0, 0, 256, 128, 256, 128) !== null) {
    throw new Error('Canvas close-up did not select the original');
  }
  results.push('Canvas LOD placement and HiDPI resolution');
  const reloadCache = createTextureLodCache();
  const reloaded = new Image();
  if (reloadCache.get(reloaded, 0, 0, 64, 64, 4, 4) !== null || reloadCache.status().failed) {
    throw new Error('An undecoded image poisoned the LOD cache');
  }
  const loadImage = canvas => new Promise((resolve, reject) => {
    reloaded.onload = resolve;
    reloaded.onerror = () => reject(new Error('LOD image fixture failed to load'));
    reloaded.src = canvas.toDataURL();
  });
  await loadImage(large);
  const oldLevel = reloadCache.get(reloaded, 0, 0, 64, 64, 4, 4);
  const blue = makeCanvas();
  blue.getContext('2d').fillStyle = '#00f';
  blue.getContext('2d').fillRect(0, 0, 64, 64);
  await loadImage(blue);
  const newLevel = reloadCache.get(reloaded, 0, 0, 64, 64, 4, 4);
  if (newLevel === oldLevel || getTextureLodInfo(oldLevel.image).active ||
      newLevel.image.getContext('2d').getImageData(4, 4, 1, 1).data[2] !== 255) {
    throw new Error(`Reloading an image retained stale LOD pixels: ${JSON.stringify({
      reused: newLevel === oldLevel, old: getTextureLodInfo(oldLevel.image),
      pixel: [...newLevel.image.getContext('2d').getImageData(4, 4, 1, 1).data],
      cache: reloadCache.status()
    })}`);
  }
  results.push('unloaded and replaced image sources');
  check('minified atlas frames do not bleed into adjacent sprites', ctx => {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, 32, 64, 16, 16, 1, 1);
  }, [[16, 16]]);
  paint.fillStyle = '#00f';
  paint.fillRect(0, 0, 64, 64);
  check('mutable Canvas sources update on the GPU', ctx => ctx.drawImage(image, 0, 0, 16, 16), [[4, 4]]);
  check('mutable atlas crops update on the GPU', ctx => {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(image, 0, 0, 32, 64, 16, 16, 1, 1);
  }, [[16, 16]]);
  check('a reused Canvas keeps each draw-time image', ctx => {
    paint.fillStyle = '#f00';
    paint.fillRect(0, 0, 64, 64);
    ctx.drawImage(image, 0, 0, 16, 16);
    paint.fillStyle = '#00f';
    paint.fillRect(0, 0, 64, 64);
    ctx.drawImage(image, 24, 0, 16, 16);
  }, [[4, 4], [28, 4]]);
  check('a resized Canvas preserves its already queued image', ctx => {
    image.width = 64;
    paint.fillStyle = '#f00';
    paint.fillRect(0, 0, 64, 64);
    ctx.drawImage(image, 0, 0, 16, 16);
    image.width = 32;
    paint.fillStyle = '#00f';
    paint.fillRect(0, 0, 32, 64);
    ctx.drawImage(image, 24, 0, 16, 16);
  }, [[4, 4], [28, 4]]);
  const errors = [];
  const failing = createPixiSpriteRenderer(PIXI, app, error => errors.push(error));
  const failureContext = makeCanvas().getContext('2d');
  failing.begin(failureContext, 64, 64);
  const originalFrom = PIXI.Texture.from;
  const failure = new Error('test texture upload failure');
  let caught;
  try {
    PIXI.Texture.from = () => { throw failure; };
    failing.wrap(failureContext).drawImage(makeCanvas(), 0, 0);
  } catch (error) {
    caught = error;
  } finally {
    PIXI.Texture.from = originalFrom;
  }
  if (caught !== failure || errors[0] !== failure || errors.length !== 1 || failing.status().gpu) {
    throw new Error('GPU failure was not surfaced and disabled');
  }
  results.push('GPU failures are surfaced');
  app.destroy(true);
  return results;
}

if (process.versions.electron) {
  const { app, BrowserWindow } = require('electron');
  app.whenReady().then(async () => {
    const window = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
    try {
      await window.loadURL('data:text/html,<html><body></body></html>');
      const root = path.join(__dirname, '..');
      const source = fs.readFileSync(path.join(root, 'engine', 'pixi-sprite-renderer.js'), 'utf8');
      const lod = fs.readFileSync(path.join(root, 'engine', 'texture-lod.js'), 'utf8');
      const pixi = fs.readFileSync(path.join(root, 'node_modules', 'pixi.js', 'dist', 'pixi.min.js'), 'utf8');
      const results = await window.webContents.executeJavaScript(
        `(${checkSprites.toString()})(${JSON.stringify(source)}, ${JSON.stringify(pixi)}, ${JSON.stringify(lod)})`);
      console.log(`Pixi sprites WebGL: ${results.join('; ')}.`);
      app.exit(0);
    } catch (error) {
      console.error(error);
      app.exit(1);
    }
  });
} else {
  const os = require('node:os');
  const { spawnSync } = require('node:child_process');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'meso-pixi-sprites-'));
  try {
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    const result = spawnSync(require('electron'), [__filename, `--user-data-dir=${profile}`],
      { env, stdio: 'inherit', timeout: 60000 });
    if (result.error) throw result.error;
    process.exitCode = result.status === 0 ? 0 : 1;
  } finally {
    fs.rmSync(profile, { recursive: true, force: true });
  }
}
