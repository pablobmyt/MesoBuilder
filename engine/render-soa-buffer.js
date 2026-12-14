// Data-Oriented Memory Manager (SoA / Interleaved Float32Array) + Allocation-free LSD Radix Sort.
// Designed for zero-GC per-frame sprite batching and depth sorting.

export const INSTANCE_STRIDE = 12; // floats per instance (48 bytes)
// Layout per instance:
// [0] x, [1] y, [2] w, [3] h
// [4] u0, [5] v0, [6] u1, [7] v1
// [8] alpha, [9] shear, [10] rotation, [11] pageIndex

export class RenderSoABuffer {
  constructor(initialCapacity = 16384) {
    this.capacity = Math.max(256, initialCapacity | 0);
    this.count = 0;
    this.data = new Float32Array(this.capacity * INSTANCE_STRIDE);
    this.sortKeys = new Uint32Array(this.capacity);
    this.sortOrder = new Uint32Array(this.capacity);
    this._scratchKeys = new Uint32Array(this.capacity);
    this._scratchOrder = new Uint32Array(this.capacity);
    this._radixCounts = new Uint32Array(256);
    this._radixOffsets = new Uint32Array(256);
    this.sortedData = new Float32Array(this.capacity * INSTANCE_STRIDE);
  }

  reset() {
    this.count = 0;
  }

  _grow() {
    const nextCap = this.capacity * 2;
    const nextData = new Float32Array(nextCap * INSTANCE_STRIDE);
    nextData.set(this.data);
    this.data = nextData;

    const nextKeys = new Uint32Array(nextCap);
    nextKeys.set(this.sortKeys);
    this.sortKeys = nextKeys;

    const nextOrder = new Uint32Array(nextCap);
    nextOrder.set(this.sortOrder);
    this.sortOrder = nextOrder;

    this._scratchKeys = new Uint32Array(nextCap);
    this._scratchOrder = new Uint32Array(nextCap);
    this.sortedData = new Float32Array(nextCap * INSTANCE_STRIDE);
    this.capacity = nextCap;
  }

  push(x, y, w, h, u0, v0, u1, v1, alpha, shear, rotation, pageIndex, depthKey) {
    if (this.count >= this.capacity) {
      this._grow();
    }
    const idx = this.count;
    const base = idx * INSTANCE_STRIDE;
    const d = this.data;
    d[base] = x;
    d[base + 1] = y;
    d[base + 2] = w;
    d[base + 3] = h;
    d[base + 4] = u0;
    d[base + 5] = v0;
    d[base + 6] = u1;
    d[base + 7] = v1;
    d[base + 8] = alpha;
    d[base + 9] = shear;
    d[base + 10] = rotation;
    d[base + 11] = pageIndex;

    // Map signed/float depth to sortable 32-bit unsigned integer
    this.sortKeys[idx] = ((depthKey * 256) + 2147483648) >>> 0;
    this.sortOrder[idx] = idx;
    this.count = idx + 1;
    return idx;
  }

  // Allocation-free 4-pass 8-bit LSD Radix Sort -> writes compacted sortedData
  sortAndCompact() {
    const n = this.count;
    if (n <= 1) {
      if (n === 1) {
        this.sortedData.set(this.data.subarray(0, INSTANCE_STRIDE));
      }
      return this.sortedData;
    }

    let srcKeys = this.sortKeys;
    let srcOrder = this.sortOrder;
    let dstKeys = this._scratchKeys;
    let dstOrder = this._scratchOrder;
    const counts = this._radixCounts;
    const offsets = this._radixOffsets;

    for (let pass = 0; pass < 4; pass++) {
      const shift = pass * 8;
      counts.fill(0);
      for (let i = 0; i < n; i++) {
        counts[(srcKeys[i] >>> shift) & 0xff]++;
      }
      let sum = 0;
      for (let b = 0; b < 256; b++) {
        offsets[b] = sum;
        sum += counts[b];
      }
      for (let i = 0; i < n; i++) {
        const key = srcKeys[i];
        const bucket = (key >>> shift) & 0xff;
        const pos = offsets[bucket]++;
        dstKeys[pos] = key;
        dstOrder[pos] = srcOrder[i];
      }
      const tk = srcKeys; srcKeys = dstKeys; dstKeys = tk;
      const to = srcOrder; srcOrder = dstOrder; dstOrder = to;
    }

    // 4 passes -> result is back in this.sortOrder
    const src = this.data;
    const dst = this.sortedData;
    const order = this.sortOrder;
    for (let i = 0; i < n; i++) {
      const sBase = order[i] * INSTANCE_STRIDE;
      const dBase = i * INSTANCE_STRIDE;
      dst[dBase] = src[sBase];
      dst[dBase + 1] = src[sBase + 1];
      dst[dBase + 2] = src[sBase + 2];
      dst[dBase + 3] = src[sBase + 3];
      dst[dBase + 4] = src[sBase + 4];
      dst[dBase + 5] = src[sBase + 5];
      dst[dBase + 6] = src[sBase + 6];
      dst[dBase + 7] = src[sBase + 7];
      dst[dBase + 8] = src[sBase + 8];
      dst[dBase + 9] = src[sBase + 9];
      dst[dBase + 10] = src[sBase + 10];
      dst[dBase + 11] = src[sBase + 11];
    }
    return dst;
  }
}

// Reusable allocation-free Radix Sort for sorting an external array of entities by numeric float key.
const _extMaxInit = 8192;
let _extCap = _extMaxInit;
let _extKeys = new Uint32Array(_extCap);
let _extOrder = new Uint32Array(_extCap);
let _extScratchKeys = new Uint32Array(_extCap);
let _extScratchOrder = new Uint32Array(_extCap);
const _extCounts = new Uint32Array(256);
const _extOffsets = new Uint32Array(256);
const _extScratchItems = [];

export function radixSortByKey(items, keyFn) {
  const n = items.length;
  if (n <= 1) return items;
  if (n > _extCap) {
    while (_extCap < n) _extCap *= 2;
    _extKeys = new Uint32Array(_extCap);
    _extOrder = new Uint32Array(_extCap);
    _extScratchKeys = new Uint32Array(_extCap);
    _extScratchOrder = new Uint32Array(_extCap);
  }
  for (let i = 0; i < n; i++) {
    const k = keyFn(items[i]);
    _extKeys[i] = ((k * 1024) + 2147483648) >>> 0;
    _extOrder[i] = i;
    _extScratchItems[i] = items[i];
  }
  let srcKeys = _extKeys;
  let srcOrder = _extOrder;
  let dstKeys = _extScratchKeys;
  let dstOrder = _extScratchOrder;
  for (let pass = 0; pass < 4; pass++) {
    const shift = pass * 8;
    _extCounts.fill(0);
    for (let i = 0; i < n; i++) {
      _extCounts[(srcKeys[i] >>> shift) & 0xff]++;
    }
    let sum = 0;
    for (let b = 0; b < 256; b++) {
      _extOffsets[b] = sum;
      sum += _extCounts[b];
    }
    for (let i = 0; i < n; i++) {
      const key = srcKeys[i];
      const bucket = (key >>> shift) & 0xff;
      const pos = _extOffsets[bucket]++;
      dstKeys[pos] = key;
      dstOrder[pos] = srcOrder[i];
    }
    const tk = srcKeys; srcKeys = dstKeys; dstKeys = tk;
    const to = srcOrder; srcOrder = dstOrder; dstOrder = to;
  }
  for (let i = 0; i < n; i++) {
    items[i] = _extScratchItems[_extOrder[i]];
  }
  for (let i = 0; i < n; i++) {
    _extScratchItems[i] = null;
  }
  return items;
}
