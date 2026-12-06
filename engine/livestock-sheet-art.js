const SHEETS = {
  cow: { url: 'data/sheets/Vacas.png', image: null },
  pig: { url: 'data/sheets/Cerdos.png', image: null },
  locust: { url: 'data/sheets/Langostas.png', image: null }
};

const CLIPS = {
  cow: {
    idle: cowClip([[40, 63, 103, 70], [168, 63, 103, 70], [296, 63, 103, 70], [423, 62, 104, 71]], [[701, 63, 48, 71], [807, 64, 45, 70], [894, 63, 102, 71]], 2.4),
    walk: cowClip([[33, 170, 108, 72], [156, 172, 102, 70], [261, 174, 99, 69], [363, 174, 100, 69], [466, 174, 100, 68], [571, 174, 100, 69]], [[702, 171, 47, 72], [806, 171, 46, 72], [894, 171, 102, 72]], 7),
    run: cowClip([[36, 280, 108, 69], [149, 284, 102, 65], [248, 283, 103, 69], [355, 284, 94, 66], [451, 281, 108, 71], [563, 283, 107, 69]], [[702, 280, 47, 72], [806, 281, 46, 71], [895, 282, 103, 70]], 10),
    eat: cowClip([[39, 400, 107, 60], [158, 401, 100, 59], [270, 400, 107, 60], [392, 400, 108, 60], [522, 399, 110, 61]], [[698, 395, 55, 66], [800, 394, 58, 67], [885, 395, 110, 64]], 3.2),
    sniff: cowClip([[36, 499, 105, 71], [153, 501, 100, 69], [274, 499, 109, 71], [409, 499, 108, 71], [542, 501, 104, 69]], [[702, 502, 47, 70], [806, 501, 46, 71], [894, 499, 103, 73]], 4),
    wallow: cowClip([[36, 607, 104, 77], [163, 607, 106, 77], [290, 608, 109, 76], [440, 607, 106, 77]], [[702, 607, 47, 75], [807, 608, 45, 74], [894, 608, 103, 76]], 5, false),
    sleep: cowClip([[36, 724, 113, 73], [155, 730, 104, 67], [270, 727, 106, 70], [388, 745, 92, 47], [524, 750, 99, 42]], [[702, 729, 47, 71], [806, 729, 46, 71], [899, 750, 97, 42]], 1.25, false),
    wake: cowClip([[39, 861, 102, 44], [163, 842, 105, 63], [281, 831, 102, 74], [399, 830, 106, 76], [525, 830, 111, 76]], [[702, 838, 47, 68], [807, 835, 44, 71], [894, 836, 103, 70]], 5, false)
  },
  pig: {
    idle: livestockClip([[19, 48, 80, 50], [119, 45, 78, 53], [215, 45, 80, 53], [311, 47, 78, 51]], [[522, 45, 43, 53], [601, 43, 37, 55], [669, 46, 79, 52]], 2.4, true, 84),
    walk: livestockClip([[19, 135, 80, 52], [113, 134, 81, 53], [196, 135, 81, 52], [277, 136, 81, 52], [356, 137, 78, 51], [435, 138, 76, 50]], [[522, 134, 44, 53], [601, 133, 37, 54], [669, 135, 79, 52]], 7, true, 84),
    run: livestockClip([[19, 223, 85, 54], [111, 222, 81, 55], [192, 223, 79, 56], [267, 224, 77, 52], [343, 223, 80, 55], [421, 223, 80, 56]], [[522, 224, 44, 53], [600, 221, 38, 56], [667, 226, 79, 53]], 10, true, 84),
    eat: livestockClip([[19, 316, 79, 48], [113, 316, 79, 48], [207, 315, 81, 49], [302, 315, 80, 49], [399, 316, 83, 48]], [[518, 310, 51, 54], [596, 309, 47, 55], [666, 315, 78, 49]], 3.2, true, 84),
    sniff: livestockClip([[20, 399, 75, 55], [116, 398, 74, 56], [211, 398, 72, 56], [307, 394, 75, 60], [399, 397, 75, 57]], [[522, 401, 44, 53], [600, 395, 38, 59], [671, 402, 77, 52]], 4, true, 84),
    wallow: livestockClip([[18, 498, 80, 52], [110, 504, 87, 51], [200, 505, 96, 52], [304, 509, 99, 48], [411, 491, 88, 65]], [[517, 492, 54, 63], [592, 493, 55, 61], [668, 494, 83, 62]], 5, false, 84),
    sleep: livestockClip([[19, 610, 78, 39], [113, 609, 76, 40], [208, 613, 75, 36], [304, 615, 75, 34], [386, 612, 78, 37]], [[518, 614, 46, 38], [598, 608, 42, 44], [666, 613, 82, 36]], 1.25, false, 84),
    wake: livestockClip([[19, 700, 77, 40], [114, 690, 79, 50], [207, 681, 78, 58], [300, 681, 78, 58], [394, 682, 80, 57]], [[522, 684, 44, 54], [600, 682, 38, 57], [669, 685, 80, 54]], 5, false, 84)
  },
  locust: {
    idle: livestockClip(
      [[18, 35, 90, 62], [108, 35, 90, 62], [198, 35, 90, 62], [288, 35, 90, 62], [378, 35, 94, 62]],
      [[522, 35, 58, 62], [600, 35, 48, 62], [664, 35, 88, 62]],
      6, true, 90
    ),
    fly: livestockClip(
      [[16, 126, 92, 68], [106, 126, 92, 68], [196, 126, 92, 68], [286, 126, 92, 68], [376, 126, 92, 68]],
      [[522, 126, 58, 68], [600, 126, 48, 68], [664, 126, 88, 68]],
      12, true, 90
    ),
    eat: livestockClip(
      [[18, 306, 90, 62], [108, 306, 90, 62], [198, 306, 90, 62], [288, 306, 90, 62], [378, 306, 92, 62]],
      [[522, 306, 58, 62], [600, 306, 48, 62], [664, 306, 88, 62]],
      7, true, 90
    )
  }
};

function cowClip(side, directions, fps, loop = true) {
  return livestockClip(side, directions, fps, loop, 112);
}

function livestockClip(side, directions, fps, loop = true, referenceWidth) {
  return {
    side: separateFrames(side),
    front: [...directions[0]],
    back: [...directions[1]],
    right: [...directions[2]],
    fps,
    loop,
    referenceWidth
  };
}

function separateFrames(frames) {
  const separated = frames.map(frame => [...frame]);
  for (let i = 0; i < separated.length - 1; i++) {
    const current = separated[i];
    const next = separated[i + 1];
    const currentEnd = current[0] + current[2];
    if (currentEnd <= next[0]) continue;
    const boundary = Math.floor((currentEnd + next[0]) / 2);
    current[2] = boundary - current[0];
    const nextEnd = next[0] + next[2];
    next[0] = boundary;
    next[2] = nextEnd - boundary;
  }
  return separated;
}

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
    const white = Math.max(r, g, b) - Math.min(r, g, b) < 9 && r > 226 && g > 226 && b > 226;
    const black = Math.max(r, g, b) < 8;
    return data[i + 3] > 0 && (white || black);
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
  sheet.loading = loadImage(sheet.url, { critical: false })
    .then(img => {
      sheet.image = kind === 'cow' ? img : removeBackground(img);
    })
    .catch(error => {
      console.warn(`[ganado] no se pudo cargar ${sheet.url}:`, error);
    })
    .finally(() => {
      sheet.loading = false;
    });
  return sheet;
}

export function initLivestockSheets() {
  ensureSheet('cow');
  ensureSheet('pig');
  ensureSheet('locust');
}

export function drawLivestockFrame(ctx, kind, centerX, baseY, width, opts = {}) {
  const sheet = ensureSheet(kind);
  if (!sheet || !sheet.image) return false;
  const set = CLIPS[kind] || null;
  if (!set) return false;
  const requestedState = opts.state || 'idle';
  const state = set[requestedState] ? requestedState : (requestedState === 'run' ? 'walk' : 'idle');
  const clip = set[state];
  if (clip && !Array.isArray(clip)) {
    return drawLivestockClip(ctx, sheet.image, clip, centerX, baseY, width, opts);
  }
  const frames = clip;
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

function drawLivestockClip(ctx, image, clip, centerX, baseY, width, opts) {
  const direction = opts.direction || opts.dir || 'right';
  let frame = clip.side[Math.floor(((Number(opts.now) || Date.now()) / 1000 + (Number(opts.phase) || 0)) * clip.fps) % clip.side.length];
  let flip = false;
  if (direction === 'front' && clip.front) {
    frame = clip.front;
  } else if (direction === 'back' && clip.back) {
    frame = clip.back;
  } else if (direction === 'left') {
    flip = true;
  } else if (direction === 'right' && clip.right) {
    frame = opts.moving ? clip.side[Math.floor(((Number(opts.now) || Date.now()) / 1000 + (Number(opts.phase) || 0)) * clip.fps) % clip.side.length] : clip.right;
  }
  if (!clip.loop && Number.isFinite(opts.startedAt)) {
    const elapsed = Math.max(0, (Number(opts.now) || Date.now()) - opts.startedAt) / 1000;
    frame = clip.side[Math.min(clip.side.length - 1, Math.floor(elapsed * clip.fps))];
  }
  const [sourceX, sourceY, sourceW, sourceH] = frame;
  const scale = width / clip.referenceWidth;
  const drawW = sourceW * scale;
  const drawH = sourceH * scale;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(centerX), Math.round(baseY));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(image, sourceX, sourceY, sourceW, sourceH, -drawW * 0.5, -drawH, drawW, drawH);
  ctx.restore();
  return true;
}
import { loadImage } from './image-store.js';

