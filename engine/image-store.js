const imageByUrl = new Map();
const pendingByUrl = new Map();
const criticalQueue = [];
const backgroundQueue = [];

let activeLoads = 0;
let maxConcurrentLoads = 3;
let loadSequence = 0;

function assetUrl(url) {
  if (window.__mesoPreload && window.__mesoPreload.isElectron &&
      !/^[a-z][a-z0-9+.-]*:/i.test(url)) {
    return 'meso-local://' + url;
  }
  return url;
}

function pumpQueue() {
  while (activeLoads < maxConcurrentLoads) {
    const job = criticalQueue.shift() || backgroundQueue.shift();
    if (!job) break;
    activeLoads++;
    job().finally(() => {
      activeLoads--;
      pumpQueue();
    });
  }
}

function imageUrl(blob) {
  return URL.createObjectURL(blob);
}

async function fetchAndDecode(url, signal) {
  const response = await fetch(assetUrl(url), {
    signal,
    cache: 'force-cache',
    priority: 'high'
  });

  if (!response.ok) {
    throw new Error(`No se pudo cargar ${url}: HTTP ${response.status}`);
  }

  const blob = await response.blob();
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob, {
        imageOrientation: 'none',
        premultiplyAlpha: 'default'
      });
    } catch (bitmapError) {
      console.warn('[images] createImageBitmap falló, se usa Image:', url, bitmapError);
    }
  }

  const objectUrl = imageUrl(blob);
  const image = new Image();
  image.decoding = 'async';
  image.crossOrigin = 'anonymous';
  image.src = objectUrl;

  try {
    if (typeof image.decode === 'function') await image.decode();
    else await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
    });
    return image;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function configureImageStore(maxConcurrent = 3) {
  maxConcurrentLoads = Math.max(1, Math.min(8, maxConcurrent | 0));
  pumpQueue();
}

export function peekImage(url) {
  return imageByUrl.get(url) || null;
}

export function loadImage(url, { critical = false, force = false, signal } = {}) {
  if (!url || typeof url !== 'string') {
    return Promise.reject(new TypeError('La URL de imagen no es válida'));
  }

  if (force) {
    releaseImage(url);
    pendingByUrl.delete(url);
  } else {
    if (imageByUrl.has(url)) return Promise.resolve(imageByUrl.get(url));
    if (pendingByUrl.has(url)) return pendingByUrl.get(url);
  }

  const measureId = `meso-image-${++loadSequence}`;
  performance.mark(`${measureId}:start`);

  let runTask;
  const queued = new Promise((resolve, reject) => {
    runTask = async () => {
      try {
        const image = await fetchAndDecode(url, signal);
        imageByUrl.set(url, image);
        performance.mark(`${measureId}:end`);
        performance.measure(url, `${measureId}:start`, `${measureId}:end`);
        resolve(image);
      } catch (error) {
        performance.mark(`${measureId}:error`);
        reject(error);
      } finally {
        pendingByUrl.delete(url);
      }
    };
  });

  pendingByUrl.set(url, queued);
  (critical ? criticalQueue : backgroundQueue).push(runTask);
  pumpQueue();
  return queued;
}

export async function loadImages(urls, options = {}) {
  return Promise.all(urls.map(url => loadImage(url, options)));
}

export function releaseImage(url) {
  const image = imageByUrl.get(url);
  if (image && typeof image.close === 'function') image.close();
  imageByUrl.delete(url);
}

export function clearImageStore() {
  for (const url of imageByUrl.keys()) releaseImage(url);
  criticalQueue.length = 0;
  backgroundQueue.length = 0;
}

export function imageStoreStats() {
  let bytes = 0;
  let bitmaps = 0;
  for (const image of imageByUrl.values()) {
    if (typeof image.width === 'number' && typeof image.height === 'number') {
      bytes += image.width * image.height * 4;
    }
    if (typeof image.close === 'function') bitmaps++;
  }
  return {
    loaded: imageByUrl.size,
    bitmaps,
    pending: pendingByUrl.size,
    queued: criticalQueue.length + backgroundQueue.length,
    active: activeLoads,
    estimatedDecodedBytes: bytes
  };
}

try {
  window.MESO_IMAGE_STORE = { stats: imageStoreStats, clear: clearImageStore };
} catch (error) {
  // El módulo también debe poder importarse en herramientas sin DOM.
}
