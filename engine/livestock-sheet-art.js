const SHEETS = {
  cow: { url: 'data/sheets/Vacas.png', image: null },
  pig: { url: 'data/sheets/Cerdos.png', image: null }
};

const CLIPS = {
  cow: {
    idle: [
      [13, 25, 84, 57], [105, 25, 85, 57],
      [200, 25, 83, 57], [293, 25, 84, 57]
    ],
    walk: [
      [13, 116, 87, 54], [100, 116, 79, 54], [178, 116, 78, 54],
      [255, 116, 77, 54], [327, 116, 79, 54], [404, 116, 84, 54]
    ],
    run: [
      [12, 212, 88, 52], [95, 212, 84, 53], [172, 212, 86, 53],
      [257, 212, 79, 53], [329, 212, 85, 53], [405, 212, 87, 53]
    ]
  },
  pig: {
    idle: [
      [17, 30, 73, 55], [110, 30, 73, 55],
      [203, 28, 72, 57], [295, 28, 73, 57]
    ],
    walk: [
      [20, 119, 72, 57], [101, 120, 71, 56], [180, 120, 70, 56],
      [257, 120, 69, 57], [333, 120, 72, 56], [414, 119, 71, 57]
    ],
    run: [
      [17, 216, 73, 57], [100, 216, 72, 57], [180, 216, 71, 57],
      [256, 216, 76, 57], [335, 216, 78, 54], [421, 213, 74, 61]
    ]
  }
};

function assetUrl(path) {
  return window.__mesoPreload && window.__mesoPreload.isElectron
    ? 'meso-local://' + path
    : path;
}

function removeBackground(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = pixels.data;
  const width = canvas.width;
  const height = canvas.height;
  const background = new Uint8Array(width * height);
  const queue = [];
  const isBackground = (x, y) => {
    const i = (y * width + x) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    return Math.max(r, g, b) - Math.min(r, g, b) < 9 && r > 226 && g > 226 && b > 226;
  };
  const add = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const p = y * width + x;
    if (background[p] || !isBackground(x, y)) return;
    background[p] = 1;
    queue.push(p);
  };
  for (let x = 0; x < width; x++) { add(x, 0); add(x, height - 1); }
  for (let y = 0; y < height; y++) { add(0, y); add(width - 1, y); }
  for (let q = 0; q < queue.length; q++) {
    const p = queue[q];
    const x = p % width;
    const y = Math.floor(p / width);
    add(x - 1, y); add(x + 1, y); add(x, y - 1); add(x, y + 1);
  }
  for (let p = 0; p < background.length; p++) {
    if (background[p]) data[p * 4 + 3] = 0;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

function ensureSheet(kind) {
  const sheet = SHEETS[kind];
  if (!sheet || sheet.image || sheet.loading) return sheet;
  sheet.loading = true;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    sheet.image = removeBackground(img);
    sheet.loading = false;
  };
  img.onerror = () => { sheet.loading = false; };
  img.src = assetUrl(sheet.url);
  return sheet;
}

export function initLivestockSheets() {
  ensureSheet('cow');
  ensureSheet('pig');
}

export function drawLivestockFrame(ctx, kind, centerX, baseY, width, opts = {}) {
  const sheet = ensureSheet(kind);
  if (!sheet || !sheet.image) return false;
  const set = CLIPS[kind] || null;
  if (!set) return false;
  const state = set[opts.state] ? opts.state : (opts.state === 'run' ? 'walk' : 'idle');
  const frames = set[state];
  const count = frames.length;
  const fps = state === 'run' ? 10 : (state === 'walk' ? 7 : 2.4);
  const phase = Number(opts.phase) || 0;
  const frame = Math.floor((((opts.now || Date.now()) / 1000) + phase) * fps) % count;
  const [sourceX, sourceY, sourceW, sourceH] = frames[frame];
  const scale = width / 96;
  const drawW = sourceW * scale;
  const drawH = sourceH * scale;
  const flip = opts.dir === 'left' || opts.flip;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(centerX), Math.round(baseY));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sheet.image, sourceX, sourceY, sourceW, sourceH, -drawW * 0.5, -drawH, drawW, drawH);
  ctx.restore();
  return true;
}
