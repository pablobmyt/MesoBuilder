const mutations = new WeakMap();
const lodImages = new WeakMap();

export function observeCanvasMutations(image, callback) {
  if (typeof image.getContext !== 'function' || lodImages.has(image)) return false;
  const existing = mutations.get(image);
  if (existing) { existing.add(callback); return true; }
  const g = image.getContext('2d');
  if (!g) return false;
  const callbacks = new Set([callback]);
  mutations.set(image, callbacks);
  const beforeMutation = () => { for (const listener of callbacks) listener(); };
  for (const key of ['clearRect', 'fillRect', 'strokeRect', 'drawImage', 'fill', 'stroke',
    'fillText', 'strokeText', 'putImageData', 'reset']) {
    const method = g[key];
    if (typeof method !== 'function') continue;
    g[key] = function(...args) {
      beforeMutation();
      return method.apply(this, args);
    };
  }
  for (const key of ['width', 'height']) {
    let owner = image;
    let descriptor;
    while (owner && !descriptor) {
      descriptor = Object.getOwnPropertyDescriptor(owner, key);
      owner = Object.getPrototypeOf(owner);
    }
    if (!descriptor || !descriptor.get || !descriptor.set) continue;
    Object.defineProperty(image, key, {
      configurable: true, enumerable: descriptor.enumerable,
      get() { return descriptor.get.call(this); },
      set(value) { beforeMutation(); descriptor.set.call(this, value); }
    });
  }
  return true;
}

export function getTextureLodInfo(image) {
  return lodImages.get(image);
}

export function textureLodLevel(width, height, pixelWidth, pixelHeight) {
  if (![width, height, pixelWidth, pixelHeight].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new RangeError('Texture LOD requires finite dimensions and a positive source size');
  }
  const scale = Math.max(Math.abs(pixelWidth) / width, Math.abs(pixelHeight) / height);
  if (scale === 0 || scale >= 0.5) return 0;
  // Keep at least two texture samples per physical screen pixel.
  return Math.max(0, Math.min(
    Math.floor(Math.log2(1 / (scale * 2))),
    Math.floor(Math.log2(Math.max(width, height) / 2))
  ));
}

export function createTextureLodCache(maxBytes = 32 * 1024 * 1024) {
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) throw new RangeError('Invalid texture LOD cache budget');
  const originals = new WeakMap();
  const entries = new Map();
  let bytes = 0;
  let hits = 0;
  let generated = 0;
  let failed = false;

  function remove(entry) {
    entries.delete(entry);
    entry.owner.delete(entry.key);
    bytes -= entry.bytes;
    lodImages.get(entry.image).active = false;
  }

  function clear() {
    for (const entry of entries.keys()) remove(entry);
  }

  function invalidate(record) {
    for (const entry of record.levels.values()) remove(entry);
  }

  function get(image, sx, sy, sw, sh, pixelWidth, pixelHeight) {
    if (failed) return null;
    if (image.complete === false || image.width === 0 || image.height === 0 ||
        typeof image.videoWidth === 'number') return null;
    const level = textureLodLevel(sw, sh, pixelWidth, pixelHeight);
    if (!level) return null;
    let record = originals.get(image);
    if (!record) {
      record = { levels: new Map(), supported: true, source: image.currentSrc };
      originals.set(image, record);
      const onMutation = () => invalidate(record);
      if (typeof image.getContext === 'function' && !lodImages.has(image)) {
        record.supported = observeCanvasMutations(image, onMutation);
      } else if (typeof image.addEventListener === 'function') image.addEventListener('load', onMutation);
    } else if (record.source !== image.currentSrc) {
      invalidate(record);
      record.source = image.currentSrc;
    }
    if (!record.supported) return null;
    const key = [sx, sy, sw, sh, level].join(',');
    let entry = record.levels.get(key);
    if (entry) {
      hits++;
      entries.delete(entry);
      entries.set(entry, true);
      return entry;
    }
    const divisor = 2 ** level;
    const width = Math.max(1, Math.ceil(sw / divisor));
    const height = Math.max(1, Math.ceil(sh / divisor));
    const size = width * height * 4;
    if (size > maxBytes) return null;
    try {
      const reduced = document.createElement('canvas');
      reduced.width = width;
      reduced.height = height;
      const g = reduced.getContext('2d');
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(image, sx, sy, sw, sh, 0, 0, width, height);
      entry = { image: reduced, width, height, level, bytes: size, key, owner: record.levels };
      lodImages.set(reduced, { level, active: true });
      while (bytes + size > maxBytes && entries.size) remove(entries.keys().next().value);
      record.levels.set(key, entry);
      entries.set(entry, true);
      bytes += size;
      generated++;
      return entry;
    } catch (error) {
      failed = true;
      clear();
      console.warn('[texture-lod] No se pudieron generar los LOD; se conservan las texturas originales', error);
      return null;
    }
  }

  function drawImage(context, image, sx, sy, sw, sh, dx, dy, dw, dh) {
    const m = context.getTransform();
    const lod = get(image, sx, sy, sw, sh,
      Math.abs(dw) * Math.hypot(m.a, m.b), Math.abs(dh) * Math.hypot(m.c, m.d));
    if (lod) context.drawImage(lod.image, 0, 0, lod.width, lod.height, dx, dy, dw, dh);
    else context.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  return {
    get, drawImage, clear,
    status: () => ({ entries: entries.size, bytes, maxBytes, hits, generated, failed })
  };
}

export const textureLods = createTextureLodCache();
