import { getTextureLodInfo, observeCanvasMutations, textureLods } from './texture-lod.js';
import { MegaAtlas } from './mega-atlas.js';
import { RenderSoABuffer } from './render-soa-buffer.js';
import { createInstancedSpritePass } from './instanced-sprite-pass.js';

// Images stay resident on the GPU. Canvas-only drawing is inserted between
// sprites in the same order, rather than composited over the entire world.
export function createPixiSpriteRenderer(PIXI, app, onError = error => { throw error; }) {
  const container = new PIXI.Container();
  container.visible = false;
  container.sortableChildren = true;
  app.stage.addChild(container);
  const sprites = [];
  const layers = [];
  const sources = new Map();
  const ellipses = new Map();
  const immutable = new WeakSet();
  const watched = new WeakSet();
  const megaAtlas = new MegaAtlas(PIXI, 4096);
  const pixelMegaAtlas = new MegaAtlas(PIXI, 2048);
  pixelMegaAtlas._useNearest = true;
  const soaBuffer = new RenderSoABuffer(8192);
  const instancedPasses = [];
  const supportsInstancing = !!(PIXI.Mesh && PIXI.GlProgram && PIXI.Buffer && PIXI.Geometry && PIXI.Shader);
  let instancedUsed = 0;
  let instancedCount = 0;
  let activeInstancedTexture = null;
  let drawOrder = 0;
  let native = null;
  let state = null;
  let matrix = null;
  let dash = [];
  const states = [];
  const statePool = [];
  const EMPTY_ARRAY = Object.freeze([]);
  const scratchMatrix = new PIXI.Matrix();
  const ELLIPSE_TEX_SIZE = 64;
  const styleCache = new Map();
  let active = false;
  let frame = 0;
  let used = 0;
  let layerCount = 0;
  let imageCount = 0;
  let lodCount = 0;
  let rasterPixels = 0;
  let dirty = null;
  let pathBounds = null;
  let ellipse = null;
  let clipped = false;
  let clipPaths = [];
  let pathCommands = [];
  let commands = [];
  let commandState = null;
  let commandDepth = 0;
  let copyNative = false;
  const clips = [];
  const styles = [
    'fillStyle', 'strokeStyle', 'globalAlpha', 'globalCompositeOperation',
    'shadowColor', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY',
    'lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'lineDashOffset',
    'font', 'textAlign', 'textBaseline', 'direction', 'imageSmoothingEnabled',
    'imageSmoothingQuality', 'filter', 'fontKerning', 'fontStretch', 'fontVariantCaps',
    'letterSpacing', 'wordSpacing', 'textRendering'
  ];
  const stateMethods = new Set([
    'save', 'restore', 'translate', 'scale', 'rotate', 'transform', 'setTransform',
    'resetTransform', 'setLineDash', 'beginPath', 'moveTo', 'lineTo', 'rect',
    'roundRect', 'arc', 'arcTo', 'ellipse', 'bezierCurveTo', 'quadraticCurveTo',
    'closePath', 'clip'
  ]);
  const styleKeys = new Set(styles);

  // Keep hot sprite transforms and save/restore out of the native Canvas pipeline.
  function readState() {
    state = {};
    for (const key of styles) state[key] = native[key];
    const m = native.getTransform();
    matrix = { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f };
    dash = native.getLineDash();
  }

  function copyState(dst, src) {
    for (let i = 0; i < styles.length; i++) {
      const k = styles[i];
      dst[k] = src[k];
    }
    return dst;
  }

  function copyMatrix(dst, src) {
    dst.a = src.a; dst.b = src.b; dst.c = src.c;
    dst.d = src.d; dst.e = src.e; dst.f = src.f;
    return dst;
  }

  function syncState() {
    Object.assign(native, state);
    native.setLineDash(dash);
    native.beginPath();
    for (const entry of pathCommands) {
      const m = entry.matrix;
      native.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
      native[entry.key](...entry.args);
    }
    native.setTransform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  }

  function multiply(a, b, c, d, e, f) {
    [a, b, c, d, e, f] = [a, b, c, d, e, f].map(Number);
    if (![a, b, c, d, e, f].every(Number.isFinite)) return;
    const m = matrix;
    matrix = {
      a: m.a * a + m.c * b, b: m.b * a + m.d * b,
      c: m.a * c + m.c * d, d: m.b * c + m.d * d,
      e: m.a * e + m.c * f + m.e, f: m.b * e + m.d * f + m.f
    };
  }
  const budget = 128 * 1024 * 1024;
  let bytes = 0;

  function extend(bounds) {
    if (!bounds) return;
    if (!dirty) dirty = bounds.slice();
    else {
      dirty[0] = Math.min(dirty[0], bounds[0]);
      dirty[1] = Math.min(dirty[1], bounds[1]);
      dirty[2] = Math.max(dirty[2], bounds[2]);
      dirty[3] = Math.max(dirty[3], bounds[3]);
    }
  }

  function rectBounds(x, y, w, h, padding = 0, m = matrix) {
    const xw = x + w, yh = y + h;
    const x0 = m.a * x + m.c * y + m.e,   y0 = m.b * x + m.d * y + m.f;
    const x1 = m.a * xw + m.c * y + m.e,  y1 = m.b * xw + m.d * y + m.f;
    const x2 = m.a * x + m.c * yh + m.e,  y2 = m.b * x + m.d * yh + m.f;
    const x3 = m.a * xw + m.c * yh + m.e, y3 = m.b * xw + m.d * yh + m.f;
    const pad = 2 + padding * Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)) +
      state.shadowBlur * 2 + Math.abs(state.shadowOffsetX) + Math.abs(state.shadowOffsetY);
    const minX = x0 < x1 ? (x0 < x2 ? (x0 < x3 ? x0 : x3) : (x2 < x3 ? x2 : x3)) : (x1 < x2 ? (x1 < x3 ? x1 : x3) : (x2 < x3 ? x2 : x3));
    const maxX = x0 > x1 ? (x0 > x2 ? (x0 > x3 ? x0 : x3) : (x2 > x3 ? x2 : x3)) : (x1 > x2 ? (x1 > x3 ? x1 : x3) : (x2 > x3 ? x2 : x3));
    const minY = y0 < y1 ? (y0 < y2 ? (y0 < y3 ? y0 : y3) : (y2 < y3 ? y2 : y3)) : (y1 < y2 ? (y1 < y3 ? y1 : y3) : (y2 < y3 ? y2 : y3));
    const maxY = y0 > y1 ? (y0 > y2 ? (y0 > y3 ? y0 : y3) : (y2 > y3 ? y2 : y3)) : (y1 > y2 ? (y1 > y3 ? y1 : y3) : (y2 > y3 ? y2 : y3));
    return [minX - pad, minY - pad, maxX + pad, maxY + pad];
  }

  function fullBounds() {
    return [0, 0, native.canvas.width, native.canvas.height];
  }

  function addPath(bounds) {
    if (!pathBounds) pathBounds = bounds;
    else {
      pathBounds[0] = Math.min(pathBounds[0], bounds[0]);
      pathBounds[1] = Math.min(pathBounds[1], bounds[1]);
      pathBounds[2] = Math.max(pathBounds[2], bounds[2]);
      pathBounds[3] = Math.max(pathBounds[3], bounds[3]);
    }
  }

  function includeEllipseBounds() {
    if (!ellipse) return;
    const [x, y, rx, ry, m] = ellipse;
    const radius = Math.max(rx, ry);
    addPath(rectBounds(x - radius, y - radius, radius * 2, radius * 2,
      state.lineWidth * state.miterLimit, m));
  }

  function snapshot(image) {
    const copy = document.createElement('canvas');
    copy.width = image.width;
    copy.height = image.height;
    copy.getContext('2d').drawImage(image, 0, 0);
    return copy;
  }

  function fail(error) {
    active = false;
    container.visible = false;
    onError(error);
    throw error;
  }

  function watchCanvas(image) {
    if (watched.has(image) || immutable.has(image) || typeof image.getContext !== 'function') return;
    watched.add(image);
    const beforeMutation = () => {
      if (!active) return;
      const record = sources.get(image);
      if (!record || record.frame !== frame) return;
      try {
        // A procedural buffer can be repainted for another entity before upload.
        const copy = snapshot(image);
        for (const variant of record.variants.values()) {
          if (!variant.texture) continue;
          variant.texture.source.resource = copy;
          variant.texture.source.update();
        }
        sources.delete(image);
        record.transient = true;
        sources.set(copy, record);
      } catch (error) {
        fail(error);
      }
    };
    observeCanvasMutations(image, beforeMutation);
  }

  function tryPackAtlas(image, sx, sy, sw, sh, smooth) {
    const atlas = smooth ? megaAtlas : pixelMegaAtlas;
    return atlas.getOrPack(image, sx, sy, sw, sh);
  }

  function textureFor(image, sx, sy, sw, sh, smooth) {
    const isMutableCanvas = typeof image.getContext === 'function' && !immutable.has(image);
    if (!isMutableCanvas) {
      const packed = tryPackAtlas(image, sx, sy, sw, sh, smooth);
      if (packed) {
        if (!packed.pixiTex) {
          packed.pixiTex = new PIXI.Texture({
            source: packed.texture.source,
            frame: new PIXI.Rectangle(packed.x, packed.y, packed.w, packed.h)
          });
        }
        return packed.pixiTex;
      }
    }
    if (isMutableCanvas) watchCanvas(image);
    let record = sources.get(image);
    if (!record) {
      record = { variants: new Map(), frame: -1, bytes: 0 };
      sources.set(image, record);
    }
    let variant = record.variants.get(smooth);
    if (!variant) {
      variant = { texture: null, fullTexture: null, frames: new Map(), crops: new Map(), frame: -1 };
      record.variants.set(smooth, variant);
    }
    if (variant.texture && variant.frame !== frame && isMutableCanvas) {
      variant.texture.source.update();
    }
    record.frame = frame;
    variant.frame = frame;
    const isFull = sx === 0 && sy === 0 && sw === image.width && sh === image.height;
    if (isFull) {
      if (!variant.fullTexture) {
        if (!variant.texture) {
          variant.texture = PIXI.Texture.from({ resource: image, autoGenerateMipmaps: smooth }, true);
          variant.texture.source.scaleMode = smooth ? 'linear' : 'nearest';
          const size = Math.ceil(image.width * image.height * 4 * (smooth ? 4 / 3 : 1));
          record.bytes += size;
          bytes += size;
        }
        variant.fullTexture = variant.texture;
      }
      return variant.fullTexture;
    }
    const key = sx + ',' + sy + ',' + sw + ',' + sh;
    let texture = variant.frames.get(key);
    if (!texture) {
      if (smooth) {
        // Atlas neighbours must not contribute to a frame's minification filter.
        const crop = document.createElement('canvas');
        crop.width = sw;
        crop.height = sh;
        crop.getContext('2d').drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
        texture = PIXI.Texture.from({ resource: crop, autoGenerateMipmaps: true }, true);
        texture.source.scaleMode = 'linear';
        variant.crops.set(key, { canvas: crop, frame });
        const size = Math.ceil(sw * sh * 4 * 4 / 3);
        record.bytes += size;
        bytes += size;
      } else {
        if (!variant.texture) {
          variant.texture = PIXI.Texture.from({ resource: image, autoGenerateMipmaps: smooth }, true);
          variant.texture.source.scaleMode = smooth ? 'linear' : 'nearest';
          const size = Math.ceil(image.width * image.height * 4 * (smooth ? 4 / 3 : 1));
          record.bytes += size;
          bytes += size;
        }
        texture = new PIXI.Texture({
          source: variant.texture.source,
          frame: new PIXI.Rectangle(sx, sy, sw, sh)
        });
      }
      variant.frames.set(key, texture);
    }
    if (isMutableCanvas && variant.crops.size) {
      const crop = variant.crops.get(key);
      if (crop && crop.frame !== frame) {
        const g = crop.canvas.getContext('2d');
        g.clearRect(0, 0, sw, sh);
        g.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
        texture.source.update();
      }
      if (crop) crop.frame = frame;
    }
    return texture;
  }

  function flushInstancedBatch() {
    if (soaBuffer.count === 0 || !activeInstancedTexture) return;
    let pass = instancedPasses[instancedUsed];
    if (!pass) {
      pass = createInstancedSpritePass(PIXI, container, 4096);
      instancedPasses.push(pass);
    }
    instancedUsed++;
    pass.mesh.zIndex = drawOrder++;
    pass.renderBatch(activeInstancedTexture, soaBuffer.data, soaBuffer.count);
    soaBuffer.reset();
    activeInstancedTexture = null;
  }

  function pushInstancedQuad(packed, dx, dy, dw, dh, matrix, alpha) {
    let x, y, w, h, rot = 0;
    let u0 = packed.u0, v0 = packed.v0, u1 = packed.u1, v1 = packed.v1;

    if (matrix.b === 0 && matrix.c === 0) {
      x = matrix.a * dx + matrix.e;
      y = matrix.d * dy + matrix.f;
      w = matrix.a * dw;
      h = matrix.d * dh;
      if (w < 0) { x += w; w = -w; const t = u0; u0 = u1; u1 = t; }
      if (h < 0) { y += h; h = -h; const t = v0; v0 = v1; v1 = t; }
    } else {
      // Pure rotation + scale (orthogonal basis vectors): keep inside GPU instancing pass.
      const ux = matrix.a * dw, uy = matrix.b * dw;
      const vx = matrix.c * dh, vy = matrix.d * dh;
      w = Math.hypot(ux, uy);
      h = Math.hypot(vx, vy);
      if (w < 1e-4 || h < 1e-4) return true;
      const dot = Math.abs(ux * vx + uy * vy);
      if (dot > 1e-3 * w * h) return false;
      const cross = ux * vy - uy * vx;
      if (cross < 0) {
        const t = v0; v0 = v1; v1 = t;
      }
      rot = Math.atan2(uy, ux);
      const cx = matrix.a * (dx + dw * 0.5) + matrix.c * (dy + dh * 0.5) + matrix.e;
      const cy = matrix.b * (dx + dw * 0.5) + matrix.d * (dy + dh * 0.5) + matrix.f;
      x = cx - w * 0.5;
      y = cy - h * 0.5;
    }

    if (activeInstancedTexture && activeInstancedTexture !== packed.texture) {
      flushInstancedBatch();
    }
    activeInstancedTexture = packed.texture;
    soaBuffer.push(x, y, w, h, u0, v0, u1, v1, alpha, 0, rot, packed.pageIndex, 0);
    instancedCount++;
    return true;
  }

  function enqueue(image, sx, sy, sw, sh, dx, dy, dw, dh, matrix, alpha, smooth) {
    const isMutableCanvas = typeof image.getContext === 'function' && !immutable.has(image);
    if (supportsInstancing && !isMutableCanvas) {
      const packed = tryPackAtlas(image, sx, sy, sw, sh, smooth);
      if (packed && pushInstancedQuad(packed, dx, dy, dw, dh, matrix, alpha)) {
        return;
      }
    }
    const resolution = app.renderer.resolution;
    const lod = textureLods.get(image, sx, sy, sw, sh,
      Math.abs(dw) * Math.hypot(matrix.a * container.scale.x, matrix.b * container.scale.y) * resolution,
      Math.abs(dh) * Math.hypot(matrix.c * container.scale.x, matrix.d * container.scale.y) * resolution);
    if (lod) {
      image = lod.image;
      sx = sy = 0;
      sw = lod.width;
      sh = lod.height;
    }
    if (getTextureLodInfo(image)) {
      immutable.add(image);
      lodCount++;
    }
    if (soaBuffer.count > 0) flushInstancedBatch();
    const texture = textureFor(image, sx, sy, sw, sh, smooth);
    let sprite = sprites[used];
    if (!sprite) {
      sprite = new PIXI.Sprite(texture);
      sprites.push(sprite);
      container.addChild(sprite);
    }
    used++;
    sprite.zIndex = drawOrder++;
    sprite.texture = texture;
    sprite.visible = true;
    sprite.alpha = alpha;
    const kx = dw / sw, ky = dh / sh;
    const x = matrix.a * dx + matrix.c * dy + matrix.e;
    const y = matrix.b * dx + matrix.d * dy + matrix.f;
    if (matrix.b === 0 && matrix.c === 0) {
      sprite.position.set(x, y);
      sprite.scale.set(matrix.a * kx, matrix.d * ky);
      sprite.rotation = 0;
      sprite.skew.set(0, 0);
    } else {
      scratchMatrix.set(
        matrix.a * kx, matrix.b * kx, matrix.c * ky, matrix.d * ky, x, y
      );
      sprite.setFromMatrix(scratchMatrix);
    }
  }

  function clearNative(x, y, width, height) {
    native.save();
    native.resetTransform();
    native.clearRect(x, y, width, height);
    native.restore();
  }

  function recordDraw(key, args) {
    if (key === 'drawImage' && typeof args[0].getContext === 'function' && !immutable.has(args[0])) {
      args = [snapshot(args[0]), ...args.slice(1)];
    }
    if (!commandState) {
      commandState = {
        state: { ...state }, matrix: { ...matrix }, dash: dash.slice(),
        path: pathCommands.slice(), clips: clipPaths.slice()
      };
      commandDepth = 0;
    }
    commands.push({ key, args });
  }

  function replay(g, x, y) {
    const transform = m => g.setTransform(m.a, m.b, m.c, m.d, m.e - x, m.f - y);
    const path = entries => {
      g.beginPath();
      for (const entry of entries) {
        transform(entry.matrix);
        g[entry.key](...entry.args);
      }
    };
    if (!commandState) return;
    g.save();
    for (const clip of commandState.clips) {
      if (clip.path) path(clip.path);
      transform(clip.matrix);
      g.clip(...clip.args);
    }
    Object.assign(g, commandState.state);
    g.setLineDash(commandState.dash);
    path(commandState.path);
    transform(commandState.matrix);
    for (const command of commands) {
      if (command.key === 'set') {
        g[command.args[0]] = command.args[1];
      } else if (command.key === 'setTransform') {
        const args = command.args;
        transform(args.length === 1 ? args[0] :
          { a: args[0], b: args[1], c: args[2], d: args[3], e: args[4], f: args[5] });
      } else if (command.key === 'resetTransform') {
        g.setTransform(1, 0, 0, 1, -x, -y);
      } else {
        g[command.key](...command.args);
      }
    }
    for (let i = 0; i < commandDepth; i++) g.restore();
    g.restore();
    commands.length = 0;
    commandState = null;
  }

  function flush() {
    if (!dirty) return;
    const x = Math.max(0, Math.floor(dirty[0]));
    const y = Math.max(0, Math.floor(dirty[1]));
    const w = Math.min(native.canvas.width, Math.ceil(dirty[2])) - x;
    const h = Math.min(native.canvas.height, Math.ceil(dirty[3])) - y;
    dirty = null;
    if (w <= 0 || h <= 0) { commands.length = 0; commandState = null; return; }
    let layer = layers[layerCount];
    if (!layer) {
      layer = document.createElement('canvas');
      layers.push(layer);
    }
    layerCount++;
    rasterPixels += w * h;
    const width = Math.ceil(w / 16) * 16, height = Math.ceil(h / 16) * 16;
    if (layer.width !== width || layer.height !== height) {
      releaseSource(layer);
      layer.width = width;
      layer.height = height;
    }
    const g = layer.getContext('2d', { willReadFrequently: true });
    g.clearRect(0, 0, width, height);
    if (copyNative) g.drawImage(native.canvas, x, y, w, h, 0, 0, w, h);
    replay(g, x, y);
    enqueue(layer, 0, 0, w, h, x, y, w, h, { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, 1, false);
    if (copyNative) clearNative(x, y, w, h);
    copyNative = false;
  }

  function releaseSource(image) {
    const record = sources.get(image);
    if (!record) return;
    for (const variant of record.variants.values()) {
      for (const [key, texture] of variant.frames) texture.destroy(variant.crops.has(key));
      if (variant.texture) variant.texture.destroy(true);
    }
    sources.delete(image);
    bytes -= record.bytes;
  }

  function begin(context, width, height, options = {}) {
    native = context;
    readState();
    states.length = 0;
    frame++;
    used = layerCount = imageCount = lodCount = instancedUsed = instancedCount = drawOrder = 0;
    soaBuffer.reset();
    activeInstancedTexture = null;
    rasterPixels = 0;
    dirty = pathBounds = ellipse = null;
    clipped = false;
    clipPaths = [];
    pathCommands = [];
    commands = [];
    commandState = null;
    clips.length = 0;
    if (state.globalCompositeOperation !== 'source-over' || state.filter !== 'none') {
      active = false;
      container.visible = false;
      return false;
    }
    container.visible = true;
    container.scale.set(width / native.canvas.width, height / native.canvas.height);
    active = true;
    copyNative = options.copyNative !== false;
    if (copyNative) {
      extend(fullBounds());
      flush();
    } else {
      dirty = null;
    }
    return true;
  }

  function end() {
    if (!active) return;
    flush();
    let appliedClips = 0;
    const applyClips = entries => {
      for (const clip of entries.slice(appliedClips)) {
        if (clip.path) {
          native.beginPath();
          for (const entry of clip.path) {
            const m = entry.matrix;
            native.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
            native[entry.key](...entry.args);
          }
        }
        const m = clip.matrix;
        native.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
        native.clip(...clip.args);
      }
      appliedClips = entries.length;
    };
    for (let i = 0; i < states.length; i++) {
      const saved = states[i];
      applyClips(clips[i]);
      Object.assign(native, saved.state);
      native.setLineDash(saved.dash);
      const m = saved.matrix;
      native.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
      native.save();
    }
    applyClips(clipPaths);
    syncState();
    active = false;
    megaAtlas.flushDirty();
    pixelMegaAtlas.flushDirty();
    flushInstancedBatch();
    for (let i = used; i < sprites.length; i++) sprites[i].visible = false;
    for (let i = instancedUsed; i < instancedPasses.length; i++) instancedPasses[i].hide();
    for (const [image, record] of sources) {
      if (record.frame === frame) continue;
      const lod = getTextureLodInfo(image);
      if (record.transient || (lod && !lod.active) || bytes > budget || frame - record.frame > 120) releaseSource(image);
    }
    for (const [key, image] of ellipses) {
      if (!sources.has(image)) ellipses.delete(key);
    }
    while (layers.length > layerCount) {
      const layer = layers.pop();
      releaseSource(layer);
      layer.width = layer.height = 1;
    }
  }

  // Readbacks, pixel filters and destination compositing need the whole scene.
  // Flatten only for these operations; normal sprites never take this route.
  function flatten() {
    if (!active) return;
    end();
    app.renderer.render(app.stage);
    native.save();
    native.resetTransform();
    native.globalAlpha = 1;
    native.globalCompositeOperation = 'destination-over';
    native.drawImage(app.canvas, 0, 0, native.canvas.width, native.canvas.height);
    native.restore();
    container.visible = false;
  }

  function drawImage(image, ...args) {
    if (!active) return native.drawImage(image, ...args);
    if (image === native.canvas) {
      flatten();
      return native.drawImage(image, ...args);
    }
    let sx = 0, sy = 0, sw = image.width, sh = image.height;
    let dx, dy, dw = sw, dh = sh;
    if (args.length === 2) [dx, dy] = args;
    else if (args.length === 4) [dx, dy, dw, dh] = args;
    else [sx, sy, sw, sh, dx, dy, dw, dh] = args;
    if (!Number.isFinite(sx) || !Number.isFinite(sy) || !Number.isFinite(sw) || !Number.isFinite(sh) ||
        !Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dw) || !Number.isFinite(dh) ||
        !sw || !sh || !dw || !dh) {
      flatten();
      return native.drawImage(image, ...args);
    }
    if (sw < 0) { sx += sw; sw = -sw; }
    if (sh < 0) { sy += sh; sh = -sh; }
    if (dw < 0) { dx += dw; dw = -dw; }
    if (dh < 0) { dy += dh; dh = -dh; }
    if (clipped || state.shadowBlur || state.shadowColor !== 'rgba(0, 0, 0, 0)' ||
        state.filter !== 'none' || sx < 0 || sy < 0 || sx + sw > image.width || sy + sh > image.height ||
        (state.imageSmoothingEnabled && ![sx, sy, sw, sh].every(Number.isInteger))) {
      extend(rectBounds(dx, dy, dw, dh));
      recordDraw('drawImage', [image, ...args]);
      return;
    }
    flush();
    enqueue(image, sx, sy, sw, sh, dx, dy, dw, dh, matrix,
      state.globalAlpha, state.imageSmoothingEnabled);
    imageCount++;
  }

  function fillEllipse() {
    if (!ellipse || clipped || typeof state.fillStyle !== 'string' || state.shadowBlur ||
        state.shadowColor !== 'rgba(0, 0, 0, 0)' || state.filter !== 'none') return false;
    const [x, y, rx, ry, m] = ellipse;
    const key = state.fillStyle;
    let image = ellipses.get(key);
    if (!image) {
      image = document.createElement('canvas');
      image.width = ELLIPSE_TEX_SIZE + 2;
      image.height = ELLIPSE_TEX_SIZE + 2;
      const g = image.getContext('2d');
      g.fillStyle = key;
      g.beginPath();
      const half = ELLIPSE_TEX_SIZE * 0.5;
      g.ellipse(1 + half, 1 + half, half, half, 0, 0, Math.PI * 2);
      g.fill();
      immutable.add(image);
      ellipses.set(key, image);
    }
    flush();
    const kx = (rx * 2) / ELLIPSE_TEX_SIZE;
    const ky = (ry * 2) / ELLIPSE_TEX_SIZE;
    enqueue(image, 0, 0, image.width, image.height,
      x - rx - kx, y - ry - ky, image.width * kx, image.height * ky,
      m, state.globalAlpha, true);
    return true;
  }

  function wrap(context) {
    const methods = new Map();
    return new Proxy(context, {
      get(target, key) {
        if (active && styleKeys.has(key)) return state[key];
        const value = Reflect.get(target, key, target);
        if (typeof value !== 'function') return value;
        if (methods.has(key)) return methods.get(key);
        const invoke = (...args) => {
          if (!active) return value.apply(target, args);
          if (key === 'drawImage') return drawImage(...args);
          if (['getImageData', 'putImageData', 'clearRect', 'reset'].includes(key)) {
            flatten();
            return value.apply(target, args);
          }
          if (key === 'getTransform') return new DOMMatrix([matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f]);
          if (key === 'getLineDash') return dash.slice();
          if (key === 'restore' && commandState && commandDepth === 0) flush();
          if (commandState && stateMethods.has(key)) {
            commands.push({ key, args });
            if (key === 'save') commandDepth++;
            if (key === 'restore') commandDepth--;
          }
          if (key === 'save') {
            clips.push(clipPaths.length ? clipPaths.slice() : EMPTY_ARRAY);
            let slot = statePool.pop();
            if (!slot) {
              slot = { state: {}, matrix: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, dash: EMPTY_ARRAY };
            }
            copyState(slot.state, state);
            copyMatrix(slot.matrix, matrix);
            slot.dash = dash.length ? dash.slice() : EMPTY_ARRAY;
            states.push(slot);
          } else if (key === 'restore') {
            if (clips.length) {
              const savedClips = clips.pop();
              clipPaths = savedClips === EMPTY_ARRAY ? [] : savedClips;
            }
            clipped = clipPaths.length > 0;
            if (states.length) {
              const saved = states.pop();
              copyState(state, saved.state);
              copyMatrix(matrix, saved.matrix);
              dash = saved.dash === EMPTY_ARRAY ? [] : saved.dash;
              statePool.push(saved);
            } else {
              target.restore();
              readState();
            }
          } else if (key === 'clip') {
            clipped = true;
            clipPaths.push({
              path: args[0] && typeof args[0] === 'object' ? null : pathCommands.slice(),
              args, matrix: { ...matrix }
            });
          } else if (key === 'beginPath') { pathBounds = null; ellipse = null; pathCommands = []; }
          else if (key === 'ellipse' || key === 'arc') {
            const [x, y, rx] = args;
            const ry = key === 'arc' ? rx : args[3];
            if (rx < 0 || ry < 0) return value.apply(target, args);
            const start = args[key === 'arc' ? 3 : 5], end = args[key === 'arc' ? 4 : 6];
            const counterclockwise = args[key === 'arc' ? 5 : 7] === true;
            const simple = !pathCommands.length && (key === 'arc' || args[4] === 0) &&
              (counterclockwise ? start - end >= Math.PI * 2 : end - start >= Math.PI * 2);
            if (!simple) {
              includeEllipseBounds();
              const radius = Math.max(rx, ry);
              addPath(rectBounds(x - radius, y - radius, radius * 2, radius * 2, state.lineWidth * state.miterLimit));
            }
            ellipse = simple ? [x, y, rx, ry, { ...matrix }] : null;
          } else if (['rect', 'roundRect'].includes(key)) {
            includeEllipseBounds();
            ellipse = null;
            addPath(rectBounds(...args.slice(0, 4), state.lineWidth * state.miterLimit));
          } else if (['moveTo', 'lineTo', 'bezierCurveTo', 'quadraticCurveTo'].includes(key)) {
            includeEllipseBounds();
            ellipse = null;
            for (let i = 0; i < args.length; i += 2) {
              addPath(rectBounds(args[i], args[i + 1], 0, 0, state.lineWidth * state.miterLimit));
            }
          } else if (key === 'arcTo') {
            ellipse = null;
            pathBounds = fullBounds();
          } else if (key === 'fill' || key === 'stroke') {
            if (key === 'fill' && !args.length && fillEllipse()) return;
            includeEllipseBounds();
            const bounds = args[0] && typeof args[0] === 'object' ? fullBounds() : (pathBounds || fullBounds());
            const pad = state.shadowBlur * 2 + Math.abs(state.shadowOffsetX) + Math.abs(state.shadowOffsetY) +
              (key === 'stroke' ? state.lineWidth * state.miterLimit * Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d)) : 0);
            extend([bounds[0] - pad, bounds[1] - pad, bounds[2] + pad, bounds[3] + pad]);
          } else if (key === 'fillRect' || key === 'strokeRect') {
            extend(rectBounds(...args, key === 'strokeRect' ? state.lineWidth * state.miterLimit : 0));
          } else if (key === 'fillText' || key === 'strokeText') {
            const [text, x, y, maxWidth] = args;
            target.font = state.font;
            target.textAlign = state.textAlign;
            target.textBaseline = state.textBaseline;
            target.direction = state.direction;
            for (const style of ['fontKerning', 'fontStretch', 'fontVariantCaps', 'letterSpacing', 'wordSpacing', 'textRendering']) {
              if (style in target) target[style] = state[style];
            }
            const metrics = target.measureText(text);
            const scale = maxWidth > 0 && maxWidth < metrics.width ? maxWidth / metrics.width : 1;
            extend(rectBounds(
              x - metrics.actualBoundingBoxLeft * scale, y - metrics.actualBoundingBoxAscent,
              (metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight) * scale,
              metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent,
              key === 'strokeText' ? state.lineWidth * state.miterLimit : 0
            ));
          }
          if (['moveTo', 'lineTo', 'rect', 'roundRect', 'arc', 'arcTo', 'ellipse',
            'bezierCurveTo', 'quadraticCurveTo', 'closePath'].includes(key)) {
            pathCommands.push({ key, args, matrix: { ...matrix } });
          }
          if (['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText'].includes(key)) {
            recordDraw(key, args);
            return;
          }
          if (key === 'translate') multiply(1, 0, 0, 1, args[0], args[1]);
          else if (key === 'scale') multiply(args[0], 0, 0, args[1], 0, 0);
          else if (key === 'rotate') {
            const c = Math.cos(args[0]), s = Math.sin(args[0]);
            multiply(c, s, -s, c, 0, 0);
          } else if (key === 'transform') multiply(...args);
          else if (key === 'setTransform') {
            target.setTransform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
            target.setTransform(...args);
            const m = target.getTransform();
            matrix = { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f };
            if (commandState) commands[commands.length - 1].args = [m.a, m.b, m.c, m.d, m.e, m.f];
          } else if (key === 'resetTransform') matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
          else if (key === 'setLineDash') {
            target.setLineDash(...args);
            dash = target.getLineDash();
          }
          if (stateMethods.has(key)) return;
          if (active) syncState();
          return value.apply(target, args);
        };
        const fn = (...args) => {
          try {
            return invoke(...args);
          } catch (error) {
            fail(error);
          }
        };
        methods.set(key, fn);
        return fn;
      },
      set(target, key, value) {
        if (active && ((key === 'globalCompositeOperation' && value !== 'source-over') ||
            (key === 'filter' && value !== 'none'))) flatten();
        if (active && commandState && styles.includes(key)) commands.push({ key: 'set', args: [key, value] });
        if (active && styleKeys.has(key)) {
          if (key === 'globalAlpha') {
            if (Number.isFinite(Number(value)) && value >= 0 && value <= 1) state[key] = Number(value);
          } else if (key === 'imageSmoothingEnabled') state[key] = !!value;
          else {
            let cache = styleCache.get(key);
            if (!cache) { cache = new Map(); styleCache.set(key, cache); }
            if (cache.has(value)) state[key] = cache.get(value);
            else {
              target[key] = state[key];
              target[key] = value;
              const normalized = target[key];
              if (normalized !== state[key]) {
                if (cache.size >= 256) cache.clear();
                cache.set(value, normalized);
              }
              state[key] = normalized;
            }
          }
          return true;
        }
        return Reflect.set(target, key, value, target);
      }
    });
  }

  return {
    container, begin, end, flatten, wrap,
    reset() { active = false; container.visible = false; },
    status: () => ({ gpu: container.visible, sprites: imageCount,
      instancedSprites: instancedCount, fallbackSprites: used, instancedBatches: instancedUsed,
      atlas: { smooth: { ...megaAtlas.stats }, pixel: { ...pixelMegaAtlas.stats } },
      lodSprites: lodCount,
      lods: textureLods.status(), canvasLayers: layerCount, rasterPixels, textures: sources.size, textureBytes: bytes })
  };
}

