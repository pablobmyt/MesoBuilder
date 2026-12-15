// Lightweight spatial grid for fast entity queries and simple culling
(function(){
  const SceneManager = {
    _grid: Object.create(null),
    _cellSize: 1.0, // in world tiles
    _builtForCount: -1,
    _lastRebuildAt: 0,
    _rebuildCooldownMs: 250,
    _entries: new WeakMap(),
    _allEntries: new Set(),
    _indexedEntities: [],
    _syncCursor: 0,
    _syncBudget: 1536,
    _entitiesRef: null,
    _dynamicKinds: new Set(['player', 'npc', 'pet', 'horse', 'livestock', 'rabbit', 'fox', 'enemy', 'ambient']),
    init(cellSize) {
      this._cellSize = Math.max(0.5, cellSize || 1);
      this._grid = Object.create(null);
      this._entries = new WeakMap();
      this._allEntries = new Set();
      this._indexedEntities = [];
      this._builtForCount = -1;
      this._syncCursor = 0;
      this._entitiesRef = null;
    },
    ensureInit(cellSize) {
      try {
        const cs = Math.max(0.5, cellSize || this._cellSize);
        if (Math.abs(cs - this._cellSize) > 0.0001) this.init(cs);
      } catch (e) {}
    },
    _keyFor(col, row) { return col + ',' + row; },
    ensureBuilt(entities, opts) {
      opts = opts || {};
      try {
        const list = Array.isArray(entities) ? entities : [];
        if (opts.force || this._entitiesRef !== list || this._builtForCount !== list.length) {
          this.rebuild(list);
          return;
        }
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          if (this._indexedEntities[i] !== item) {
            this.rebuild(list);
            return;
          }
          // Las entidades móviles se sincronizan en CADA frame para que nunca
          // desaparezcan al cruzar una celda de la rejilla espacial.
          if (item && this._dynamicKinds.has(item.kind)) {
            this.update(item);
          }
        }
        const end = Math.min(list.length, this._syncCursor + this._syncBudget);
        for (; this._syncCursor < end; this._syncCursor++) {
          this.update(list[this._syncCursor]);
        }
        if (this._syncCursor >= list.length) this._syncCursor = 0;
      } catch (e) { this._grid = Object.create(null); this._builtForCount = -1; }
    },
    rebuild(entities) {
      const list = Array.isArray(entities) ? entities : [];
      this._grid = Object.create(null);
      this._entries = new WeakMap();
      this._allEntries = new Set();
      this._syncCursor = 0;
      this._indexedEntities = list.slice();
      for (let i = 0; i < list.length; i++) {
        this.update(list[i]);
      }
      this._entitiesRef = list;
      this._builtForCount = list.length;
    },
    update(ent) {
      if (!ent || (typeof ent !== 'object' && typeof ent !== 'function')) return;
      const x = (typeof ent.x === 'number') ? ent.x : (typeof ent.col === 'number' ? ent.col : null);
      const y = (typeof ent.y === 'number') ? ent.y : (typeof ent.row === 'number' ? ent.row : null);
      if (x === null || y === null) {
        this.remove(ent);
        return;
      }
      const key = this._keyFor(Math.floor(x / this._cellSize), Math.floor(y / this._cellSize));
      const oldKey = this._entries.get(ent);
      if (oldKey === key) return;
      if (oldKey) this.remove(ent);
      let bucket = this._grid[key];
      if (!bucket) this._grid[key] = bucket = [];
      bucket.push(ent);
      this._entries.set(ent, key);
      this._allEntries.add(ent);
    },
    remove(ent) {
      if (!ent || (typeof ent !== 'object' && typeof ent !== 'function')) return;
      const key = this._entries.get(ent);
      if (!key) return;
      const bucket = this._grid[key];
      if (bucket) {
        const index = bucket.indexOf(ent);
        if (index >= 0) bucket.splice(index, 1);
        if (!bucket.length) delete this._grid[key];
      }
      this._entries.delete(ent);
      this._allEntries.delete(ent);
    },
    queryRect(minX, minY, maxX, maxY, output) {
      try {
        if (this._builtForCount < 0) return null;
        minX = Number(minX); minY = Number(minY); maxX = Number(maxX); maxY = Number(maxY);
        if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) return null;
        const minCol = Math.min(minX, maxX), maxCol = Math.max(minX, maxX);
        const minRow = Math.min(minY, maxY), maxRow = Math.max(minY, maxY);
        const left = Math.floor(minCol / this._cellSize);
        const right = Math.floor(maxCol / this._cellSize);
        const top = Math.floor(minRow / this._cellSize);
        const bottom = Math.floor(maxRow / this._cellSize);
        const out = Array.isArray(output) ? output : [];
        out.length = 0;
        const cells = (right - left + 1) * (bottom - top + 1);
        if (cells > this._allEntries.size * 2) {
          for (const ent of this._allEntries) {
            const x = (typeof ent.x === 'number') ? ent.x : (typeof ent.col === 'number' ? ent.col : null);
            const y = (typeof ent.y === 'number') ? ent.y : (typeof ent.row === 'number' ? ent.row : null);
            if (!Number.isFinite(x) || !Number.isFinite(y) || x < minCol || x > maxCol || y < minRow || y > maxRow) continue;
            out.push(ent);
          }
          return out;
        }
        const found = new Set();
        for (let row = top; row <= bottom; row++) {
          for (let col = left; col <= right; col++) {
            const bucket = this._grid[this._keyFor(col, row)];
            if (!bucket) continue;
            for (let i = 0; i < bucket.length; i++) {
              const ent = bucket[i];
              if (!ent || found.has(ent)) continue;
              const x = (typeof ent.x === 'number') ? ent.x : (typeof ent.col === 'number' ? ent.col : null);
              const y = (typeof ent.y === 'number') ? ent.y : (typeof ent.row === 'number' ? ent.row : null);
              if (x === null || y === null || x < minCol || x > maxCol || y < minRow || y > maxRow) continue;
              found.add(ent);
              out.push(ent);
            }
          }
        }
        return out;
      } catch (e) { return null; }
    },
    _collectNeighborhood(col, row, radius) {
      const out = [];
      for (let ry = row - radius; ry <= row + radius; ry++) {
        for (let cx = col - radius; cx <= col + radius; cx++) {
          const s = this._grid[this._keyFor(cx, ry)]; if (!s) continue;
          for (let i = 0; i < s.length; i++) out.push(s[i]);
        }
      }
      return out;
    },
    queryNearby(x, y, radiusTiles) {
      try {
        const gx = Math.floor(x / this._cellSize);
        const gy = Math.floor(y / this._cellSize);
        const rad = Math.max(0, Math.ceil((radiusTiles || 1) / Math.max(1, this._cellSize)));
        const list = this._collectNeighborhood(gx, gy, rad);
        return list;
      } catch (e) { return []; }
    },
    // find top-most candidate at point using a small search radius; callback used by engine
    findAtPoint(x,y, opts) {
      opts = opts || {};
      const radius = opts.radius || 0.8;
      const cand = this.queryNearby(x, y, Math.max(1, Math.ceil(radius)));
      if (!cand || cand.length === 0) return null;
      const skip = typeof opts.filter === 'function' ? opts.filter : null;
      // evaluate distance against sprite center and return closest within threshold
      let best = null; let bestD = Infinity;
      for (let i = 0; i < cand.length; i++) {
        const ent = cand[i]; if (!ent) continue;
        if (ent.nonInteractive || ent.kind === 'ambient') continue;
        if (skip && !skip(ent)) continue;
        const ex = (typeof ent.x === 'number') ? (ent.x + 0.5) : (typeof ent.col === 'number' ? (ent.col + 0.5) : null);
        const ey = (typeof ent.y === 'number') ? (ent.y + 0.55) : (typeof ent.row === 'number' ? (ent.row + 0.55) : null);
        if (ex === null || ey === null) continue;
        const dx = ex - x, dy = ey - y; const d = Math.hypot(dx, dy);
        const sizeFactor = Math.max(0.65, (ent.size || 1));
        const hitRadius = (ent.kind === 'pet' ? 0.85 : 0.65) * sizeFactor;
        if (d < hitRadius && d < bestD) { best = ent; bestD = d; }
      }
      return best;
    }
  };
  // expose globally so legacy code can call without changing many files
  try { window.SceneManager = SceneManager; } catch (e) { /* ignore */ }
})();
