// Dynamic Mega-Atlas packer (2048x2048 pages with 2px mipmap padding).
// Eliminates texture switches and batch breaks across static sprite sheets and crops.

const DEFAULT_PAGE_SIZE = 2048;
const PADDING = 2;

export class MegaAtlas {
  constructor(PIXI, pageSize = DEFAULT_PAGE_SIZE) {
    this.PIXI = PIXI;
    this.pageSize = pageSize;
    this.pages = [];
    // WeakMap<image, Map<packedKey, entry>>
    this.cache = new WeakMap();
    this.fullCache = new WeakMap();
    this.stats = { entries: 0, pages: 0, overflow: 0 };
  }

  _createPage() {
    const canvas = document.createElement('canvas');
    canvas.width = this.pageSize;
    canvas.height = this.pageSize;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const isNearest = !!this._useNearest;
    const texture = this.PIXI.Texture.from({
      resource: canvas,
      autoGenerateMipmaps: !isNearest
    }, true);
    texture.source.scaleMode = isNearest ? 'nearest' : 'linear';
    const page = {
      index: this.pages.length,
      canvas,
      ctx,
      texture,
      shelfX: PADDING,
      shelfY: PADDING,
      shelfH: 0,
      dirty: false
    };
    this.pages.push(page);
    this.stats.pages = this.pages.length;
    return page;
  }

  _allocateRegion(w, h) {
    const pw = w + PADDING * 2;
    const ph = h + PADDING * 2;
    if (pw > this.pageSize || ph > this.pageSize) return null;

    for (let i = 0; i < this.pages.length; i++) {
      const page = this.pages[i];
      if (page.shelfX + pw <= this.pageSize && page.shelfY + ph <= this.pageSize) {
        const x = page.shelfX + PADDING;
        const y = page.shelfY + PADDING;
        page.shelfX += pw;
        if (ph > page.shelfH) page.shelfH = ph;
        return { page, x, y };
      }
      // Next shelf on this page
      const nextY = page.shelfY + page.shelfH;
      if (nextY + ph <= this.pageSize && pw <= this.pageSize) {
        page.shelfX = PADDING + pw;
        page.shelfY = nextY;
        page.shelfH = ph;
        return { page, x: PADDING * 2, y: nextY + PADDING };
      }
    }

    const page = this._createPage();
    page.shelfX = PADDING + pw;
    page.shelfY = PADDING;
    page.shelfH = ph;
    return { page, x: PADDING * 2, y: PADDING * 2 };
  }

  // Returns { page, pageIndex, x, y, w, h, u0, v0, u1, v1, texture } or null if oversized.
  getOrPack(image, sx, sy, sw, sh) {
    if (!image || sw <= 0 || sh <= 0) return null;
    if (sw > 1024 || sh > 1024) {
      this.stats.overflow++;
      return null;
    }

    const isFull = sx === 0 && sy === 0 && sw === image.width && sh === image.height;
    if (isFull) {
      const hit = this.fullCache.get(image);
      if (hit !== undefined) return hit;
    } else {
      const imgMap = this.cache.get(image);
      if (imgMap) {
        // Pack 16-bit ints if within range for zero-string lookup, else fallback
        const key = (sx < 4096 && sy < 4096 && sw < 4096 && sh < 4096)
          ? ((sx * 16777216) + (sy * 4096) + sw) * 4096 + sh
          : (sx + ',' + sy + ',' + sw + ',' + sh);
        const hit = imgMap.get(key);
        if (hit !== undefined) return hit;
      }
    }

    const slot = this._allocateRegion(sw, sh);
    if (!slot) {
      this.stats.overflow++;
      return null;
    }

    const { page, x, y } = slot;
    page.ctx.clearRect(x - 1, y - 1, sw + 2, sh + 2);
    page.ctx.drawImage(image, sx, sy, sw, sh, x, y, sw, sh);
    page.dirty = true;

    const inv = 1 / this.pageSize;
    const entry = {
      page,
      pageIndex: page.index,
      x,
      y,
      w: sw,
      h: sh,
      u0: x * inv,
      v0: y * inv,
      u1: (x + sw) * inv,
      v1: (y + sh) * inv,
      texture: page.texture
    };

    if (isFull) {
      this.fullCache.set(image, entry);
    } else {
      let imgMap = this.cache.get(image);
      if (!imgMap) {
        imgMap = new Map();
        this.cache.set(image, imgMap);
      }
      const key = (sx < 4096 && sy < 4096 && sw < 4096 && sh < 4096)
        ? ((sx * 16777216) + (sy * 4096) + sw) * 4096 + sh
        : (sx + ',' + sy + ',' + sw + ',' + sh);
      imgMap.set(key, entry);
    }
    this.stats.entries++;
    return entry;
  }

  flushDirty() {
    for (let i = 0; i < this.pages.length; i++) {
      const page = this.pages[i];
      if (page.dirty) {
        page.texture.source.update();
        page.dirty = false;
      }
    }
  }
}
