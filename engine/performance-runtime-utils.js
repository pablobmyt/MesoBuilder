export class ObjectPool {
  constructor(create, reset, maxSize = 512) {
    if (typeof create !== 'function' || typeof reset !== 'function') {
      throw new TypeError('ObjectPool requires create and reset functions');
    }
    this._create = create;
    this._reset = reset;
    this._maxSize = Math.max(0, maxSize | 0);
    this._items = [];
  }

  acquire() {
    return this._items.length ? this._items.pop() : this._create();
  }

  release(item) {
    if (!item) return;
    this._reset(item);
    if (this._items.length < this._maxSize) this._items.push(item);
  }

  get size() {
    return this._items.length;
  }

  clear() {
    this._items.length = 0;
  }
}

export function removeSwap(list, index, onRemove) {
  const lastIndex = list.length - 1;
  if (index < 0 || index > lastIndex) return false;
  const item = list[index];
  const last = list[lastIndex];
  list[index] = last;
  list.pop();
  if (item !== last) list[index] = last;
  if (onRemove) onRemove(item);
  return true;
}

export function pointIntersectsRect(x, y, width, height, padding, pointX, pointY) {
  const p = Number.isFinite(padding) ? padding : 0;
  return pointX >= x - p &&
    pointX <= x + width + p &&
    pointY >= y - p &&
    pointY <= y + height + p;
}

export function createFrameClock(maxDeltaSeconds = 0.05) {
  let previous = 0;
  let initialized = false;

  return {
    reset(timestamp) {
      previous = Number.isFinite(timestamp) ? timestamp : 0;
      initialized = previous > 0;
    },
    tick(timestamp, epochNow = Date.now()) {
      const current = Number.isFinite(timestamp) ? timestamp : performance.now();
      const elapsed = initialized ? Math.max(0, (current - previous) / 1000) : (1 / 60);
      previous = current;
      initialized = true;
      const realDt = Math.min(maxDeltaSeconds, elapsed);
      return { now: epochNow, timestamp: current, realDt };
    }
  };
}

export function createCanvasSurface(width, height) {
  const w = Math.max(1, Math.ceil(width));
  const h = Math.max(1, Math.ceil(height));
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
