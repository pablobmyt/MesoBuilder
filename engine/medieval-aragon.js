// ── Corona de Aragón · Reyes Católicos (1479–1491, vísperas de 1492) ────────
// Módulo autocontenido con:
//   · Configuración histórica (ciudades, nombres, atmósfera, cronología).
//   · Biomas y detalles de terreno propios del Valle del Ebro y el Mediterráneo.
//   · 8 roles de personajes pixel-art en 8 direcciones (rejilla uniforme 24×24).
//   · 8 mockups arquitectónicos mudéjares y góticos (compatibles ortho e iso).

export const MEDIEVAL_DIR8_LIST = ['e', 'ne', 'n', 'nw', 'w', 'sw', 's', 'se'];

export const MEDIEVAL_ARAGON_CONFIG = {
  epochId: 'medieval',
  title: 'Corona de Aragón',
  subtitle: 'Reinados de Fernando II e Isabel I · 1479–1491',
  yearRange: [1479, 1491],
  settlements: [
    { id: 'zaragoza',   name: 'Zaragoza',   role: 'capital',   desc: 'Corte y palacio de la Aljafería junto al Ebro.' },
    { id: 'valencia',   name: 'Valencia',   role: 'trade',     desc: 'Huerta fértil y gran Lonja de la Seda.' },
    { id: 'barcelona',  name: 'Barcelona',  role: 'port',      desc: 'Astilleros reales y Consulado del Mar.' },
    { id: 'teruel',     name: 'Teruel',     role: 'mudejar',   desc: 'Torres mudéjares de ladrillo y cerámica vidriada.' },
    { id: 'huesca',     name: 'Huesca',     role: 'highland',  desc: 'Puerta de la sierra y del Camino de Santiago.' },
    { id: 'tarragona',  name: 'Tarragona',  role: 'coast',     desc: 'Murallas antiguas sobre el Mediterráneo.' },
    { id: 'palma',      name: 'Palma',      role: 'island',    desc: 'Encrucijada comercial hacia oriente y poniente.' }
  ],
  npcNames: {
    male: [
      'Berenguer', 'Guillem', 'Ximeno', 'Ramiro', 'Martí', 'Ausiàs', 'Alfonso',
      'Sancho', 'Pere', 'Jaume', 'Lope', 'Ferran', 'Arnau', 'Blasco', 'Iñigo', 'Mateu'
    ],
    female: [
      'Sancha', 'Violant', 'Elionor', 'Beatriz', 'Aldonza', 'Teresa', 'Juana',
      'Leonor', 'Caterina', 'Margarida', 'Urraca', 'Constanza', 'Blanca', 'Isabel'
    ],
    surnames: [
      'de Luna', 'de Urrea', 'de Heredia', 'd’Entença', 'Martorell', 'Santángel',
      'de la Caballería', 'de Híjar', 'Zurita', 'de Borja', 'Muntaner', 'del Ebro'
    ]
  },
  resources: {
    wheat: 'Trigo',
    brick: 'Sillar y ladrillo',
    wood: 'Madera de pino',
    stone: 'Piedra caliza',
    wool: 'Lana',
    silk: 'Seda',
    olive_oil: 'Aceite de oliva',
    wine: 'Vino',
    iron: 'Hierro'
  }
};

// ── BIOMAS DE LA CORONA DE ARAGÓN ───────────────────────────────────────────
export const MEDIEVAL_ARAGON_BIOMES = {
  secano:       { base: '#C79F6B', detail: [['ripple', 'rgba(130,86,46,0.18)'], ['pebble', '#9D7B52'], ['tuft', '#9E9356']] },
  huerta:       { base: '#6D9A4C', detail: [['tuft', '#4E7C36'], ['tuft', '#82B05B'], ['flower', '#E9CF64'], ['flower', '#E28C68']] },
  olivar:       { base: '#8FA068', detail: [['tuft', '#6D7F4F'], ['pebble', '#B8B09A'], ['tuft', '#A4B27D']] },
  sierra:       { base: '#8C8578', detail: [['rock', '#686258'], ['rock', '#AEA79A'], ['crack', 'rgba(42,38,34,0.28)']] },
  ebro:         { base: '#346E8A', detail: [['ripple', 'rgba(200,235,248,0.25)']] },
  mediterraneo: { base: '#215B8C', detail: [['ripple', 'rgba(180,225,250,0.28)']] },
  calzada:      { base: '#9B8F7C', detail: [['pebble', '#7E7262'], ['pebble', '#BEB3A0']] },
  plaza_mayor:  { base: '#C8B89A', detail: [['pebble', '#A6967A'], ['crack', 'rgba(84,72,54,0.22)']] }
};

export function medievalBiomeColor(biome) {
  const map = {
    water: MEDIEVAL_ARAGON_BIOMES.ebro.base,
    deep_water: MEDIEVAL_ARAGON_BIOMES.mediterraneo.base,
    oasis_water: MEDIEVAL_ARAGON_BIOMES.ebro.base,
    sand: MEDIEVAL_ARAGON_BIOMES.secano.base,
    deep_desert: '#D2AA72',
    steppe: '#B5965E',
    alluvial: '#A89462',
    grass: MEDIEVAL_ARAGON_BIOMES.huerta.base,
    riparian: '#588940',
    forest: '#456E38',
    oasis: MEDIEVAL_ARAGON_BIOMES.huerta.base,
    marsh: '#4E6E58',
    saline: '#D8D4C6',
    hills: MEDIEVAL_ARAGON_BIOMES.sierra.base,
    badlands: '#7E5E48',
    road: MEDIEVAL_ARAGON_BIOMES.calzada.base,
    concrete_road: MEDIEVAL_ARAGON_BIOMES.plaza_mayor.base,
    canal_road: '#AE9D80'
  };
  return map[biome] || MEDIEVAL_ARAGON_BIOMES.secano.base;
}

// ── ROLES Y PERSONAJES EN 8 DIRECCIONES (24×24, estilo propio del juego) ────
export const MEDIEVAL_ARAGON_ROLES = {
  guardia: {
    label: 'Guardia de la Corona',
    pal: {
      O: '#24160E', S: '#E8B892', s: '#C9956E', H: '#3B281B',
      C: '#C82824', T: '#E8B832', // Señal Real de Aragón: barras de gules y oro
      A: '#8D959E', a: '#5D646E', // Acero (morrión y brigantina)
      B: '#4A311D', K: '#2A1D15', E: '#150F0B'
    },
    helmet: true,
    tabardBars: true,
    cape: true,
    hat: 'morrion'
  },
  noble: {
    label: 'Infanzón aragonés',
    pal: {
      O: '#24160E', S: '#ECC09A', s: '#CC9A72', H: '#4A301F',
      C: '#6B2138', T: '#DAA520', A: '#F2EBE0', a: '#CBBFA8',
      B: '#3E2228', K: '#241612', E: '#150F0B'
    },
    cape: true,
    ruff: true,
    hat: 'beret'
  },
  campesino: {
    label: 'Labrador de la huerta',
    pal: {
      O: '#24160E', S: '#DEA980', s: '#BA845C', H: '#543A26',
      C: '#8C6A44', T: '#B5382A', A: '#D4C5A6', a: '#A99878',
      B: '#5D442B', K: '#38271A', E: '#150F0B'
    },
    hat: 'straw'
  },
  fraile: {
    label: 'Fraile mendicante',
    pal: {
      O: '#24160E', S: '#E4B58D', s: '#C08E68', H: '#4D3826',
      C: '#5E442F', T: '#E8DEC8', A: '#7A5B40', a: '#463222',
      B: '#3D2B1D', K: '#2B1F16', E: '#150F0B'
    },
    tonsure: true,
    robe: true
  },
  mercader: {
    label: 'Mercader del Consulado',
    pal: {
      O: '#24160E', S: '#E6B78E', s: '#C4926B', H: '#3D2B1E',
      C: '#2C4E78', T: '#DAA520', A: '#E8DFCC', a: '#A8B5C4',
      B: '#5A3A1E', K: '#2D2016', E: '#150F0B'
    },
    cape: true,
    hat: 'wide'
  },
  notario: {
    label: 'Notario real',
    pal: {
      O: '#24160E', S: '#E8BA94', s: '#C4936E', H: '#6E665E',
      C: '#2D3036', T: '#B8362C', A: '#EFE7D4', a: '#CFC2A6',
      B: '#3D2E22', K: '#1E1814', E: '#150F0B'
    },
    robe: true,
    hat: 'biretta'
  },
  herrero: {
    label: 'Maestro herrero',
    pal: {
      O: '#24160E', S: '#D69E74', s: '#B07A54', H: '#2B1E16',
      C: '#4E392C', T: '#8B5A32', A: '#CFC4AE', a: '#756C64',
      B: '#3B281B', K: '#221712', E: '#150F0B'
    },
    apron: true
  },
  dama: {
    label: 'Dama aragonesa',
    pal: {
      O: '#24160E', S: '#F0C7A4', s: '#D2A27E', H: '#4A2E1B',
      C: '#82283A', T: '#E0B446', A: '#F2EADE', a: '#CBBFA6',
      B: '#5E202C', K: '#331A1D', E: '#150F0B'
    },
    robe: true,
    hat: 'coif'
  }
};

const CHAR_CACHE = new Map();
const MAX_CHAR_CACHE = 512;

function makeBuf(w, h) {
  const grid = Array.from({ length: h }, () => new Array(w).fill(null));
  const set = (x, y, ch) => {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix >= 0 && ix < w && iy >= 0 && iy < h && ch) grid[iy][ix] = ch;
  };
  return { w, h, grid, set };
}

function outline(buf, ch) {
  const { w, h, grid } = buf;
  const pts = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x]) continue;
      if ((x > 0 && grid[y][x - 1]) || (x < w - 1 && grid[y][x + 1]) || (y > 0 && grid[y - 1][x]) || (y < h - 1 && grid[y + 1][x])) pts.push([x, y]);
    }
  }
  for (const [x, y] of pts) grid[y][x] = ch;
}

function buildMedievalChar(roleKey, dir8, state, f) {
  const role = MEDIEVAL_ARAGON_ROLES[roleKey] || MEDIEVAL_ARAGON_ROLES.campesino;
  const d = MEDIEVAL_DIR8_LIST.includes(dir8) ? dir8 : 's';
  const key = `${roleKey}|${d}|${state}|${f}`;
  const hit = CHAR_CACHE.get(key);
  if (hit) return hit;

  const W = 24, H = 24;
  const buf = makeBuf(W, H);
  const ph = (f / 6) * Math.PI * 2;
  const walking = state === 'walk' || state === 'run';
  const isWave = state === 'wave';
  const bob = walking ? -Math.abs(Math.sin(ph)) * 0.9 : (Math.sin(ph) > 0.5 ? 0.35 : 0);
  const flip = d === 'w' || d === 'nw' || d === 'sw';
  const isBack = d === 'n' || d === 'ne' || d === 'nw';
  const isSide = d === 'e' || d === 'w';
  const cx = 11.5;

  // Piernas / botas o túnica larga
  const stride = walking ? Math.sin(ph) * 1.4 : 0;
  if (role.robe) {
    for (let y = 15; y <= 20; y++) {
      const half = 4.0 + (y - 15) * 0.25;
      for (let x = cx - half; x <= cx + half; x++) {
        buf.set(x, y + bob * 0.5, (y === 20 || Math.abs(x - cx) < 0.8) ? (role.tabardBars ? 'T' : 'B') : 'C');
      }
    }
    buf.set(cx - 2 + stride * 0.4, 21, 'K');
    buf.set(cx + 2 - stride * 0.4, 21, 'K');
  } else {
    for (let y = 16; y <= 20; y++) {
      const sL = y >= 18 ? stride * 0.7 : 0;
      const sR = y >= 18 ? -stride * 0.7 : 0;
      buf.set(cx - 2 + sL, y, y >= 20 ? 'K' : 'B');
      buf.set(cx - 1 + sL, y, y >= 20 ? 'K' : 'B');
      buf.set(cx + 1 + sR, y, y >= 20 ? 'K' : 'B');
      buf.set(cx + 2 + sR, y, y >= 20 ? 'K' : 'B');
    }
  }

  // Capa / manto por detrás
  if (role.cape) {
    for (let y = 9; y <= 17; y++) {
      for (let x = cx - 4.5; x <= cx + 4.5; x++) {
        buf.set(x, y + bob, isBack ? 'C' : 'B');
      }
    }
  }

  // Torso (con barras de Aragón oro/gules en la guardia!)
  for (let y = 9; y <= 15; y++) {
    for (let x = cx - 3.5; x <= cx + 3.5; x++) {
      let ch = 'C';
      if (role.tabardBars && !isSide) {
        ch = (Math.round(x - (cx - 3)) % 2 === 0) ? 'C' : 'T';
      } else if (role.apron && y >= 10 && Math.abs(x - cx) <= 2.4) {
        ch = 'T';
      } else if (y === 14) {
        ch = 'T'; // cinturón / fajín
      } else if (role.ruff && y === 9) {
        ch = 'A'; // gorguera blanca
      }
      buf.set(x, y + bob, ch);
    }
  }

  // Brazos (balanceo o saludo)
  const armWave = walking ? Math.sin(ph) * 1.1 : 0;
  for (let y = 10; y <= 13; y++) {
    buf.set(cx - 4.5, y + bob + armWave * 0.5, y >= 13 ? 'S' : 'C');
    const ry = isWave ? (11 - (y - 10) * 1.1) : (y + bob - armWave * 0.5);
    buf.set(cx + 4.5, ry, y >= 13 ? 'S' : 'C');
  }

  // Cabeza
  for (let y = 3; y <= 8; y++) {
    for (let x = cx - 2.8; x <= cx + 2.8; x++) {
      let ch = isBack ? 'H' : (y <= 4 ? 'H' : 'S');
      if (role.tonsure && y === 3 && Math.abs(x - cx) <= 1.2) ch = 'S';
      buf.set(x, y + bob, ch);
    }
  }
  if (!isBack) {
    const exOff = isSide ? 1.0 : 0;
    buf.set(cx - 1.2 + exOff, 6 + bob, 'E');
    if (!isSide) buf.set(cx + 1.2, 6 + bob, 'E');
    buf.set(cx + exOff, 7.5 + bob, 's');
  }

  // Tocados y cascos históricos
  if (role.hat === 'morrion') {
    for (let x = cx - 3.6; x <= cx + 3.6; x++) buf.set(x, 3 + bob, 'a');
    for (let x = cx - 2.6; x <= cx + 2.6; x++) buf.set(x, 2 + bob, 'A');
    buf.set(cx, 1 + bob, 'A');
    buf.set(cx + 0.8, 1 + bob, 'T'); // penacho dorado
  } else if (role.hat === 'beret') {
    for (let x = cx - 3.5; x <= cx + 3.5; x++) buf.set(x, 2.5 + bob, 'C');
    buf.set(cx + 2, 1.8 + bob, 'T');
  } else if (role.hat === 'straw') {
    for (let x = cx - 4.5; x <= cx + 4.5; x++) buf.set(x, 3 + bob, 'A');
    for (let x = cx - 2.5; x <= cx + 2.5; x++) buf.set(x, 2 + bob, 'A');
  } else if (role.hat === 'wide') {
    for (let x = cx - 4.2; x <= cx + 4.2; x++) buf.set(x, 3 + bob, 'B');
    for (let x = cx - 2.2; x <= cx + 2.2; x++) buf.set(x, 2 + bob, 'C');
  } else if (role.hat === 'biretta') {
    for (let x = cx - 3; x <= cx + 3; x++) buf.set(x, 2.5 + bob, 'C');
    buf.set(cx, 1.5 + bob, 'T');
  } else if (role.hat === 'coif') {
    for (let x = cx - 3.2; x <= cx + 3.2; x++) buf.set(x, 2.5 + bob, 'T');
    buf.set(cx - 2.8, 4 + bob, 'A');
    buf.set(cx + 2.8, 4 + bob, 'A');
  }

  outline(buf, 'O');

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ch = buf.grid[y][x];
      if (!ch || !role.pal[ch]) continue;
      c.fillStyle = role.pal[ch];
      c.fillRect(flip ? (W - 1 - x) : x, y, 1, 1);
    }
  }
  const bmp = { canvas: cv, w: W, h: H };
  if (CHAR_CACHE.size >= MAX_CHAR_CACHE) {
    const first = CHAR_CACHE.keys().next();
    if (!first.done) CHAR_CACHE.delete(first.value);
  }
  CHAR_CACHE.set(key, bmp);
  return bmp;
}

export function drawMedievalCharacter(ctx, roleKey, x, yBase, sizePx, opts = {}) {
  const dir8 = (opts.dir8 && MEDIEVAL_DIR8_LIST.includes(opts.dir8)) ? opts.dir8 : 's';
  const state = opts.state || 'idle';
  const now = opts.now || Date.now();
  const ph01 = (typeof opts.phase01 === 'number') ? (((opts.phase01 % 1) + 1) % 1) : ((now * (state === 'walk' ? 0.004 : 0.0014)) % 1);
  const f = Math.floor(ph01 * 6) % 6;
  const bmp = buildMedievalChar(roleKey, dir8, state, f);
  const sz = Math.max(10, Math.round(sizePx));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bmp.canvas, Math.round(x - sz / 2), Math.round(yBase - sz), sz, sz);
  ctx.restore();
  return { w: sz, h: sz };
}

// ── MOCKUPS ARQUITECTÓNICOS MUDÉJARES Y GÓTICOS (ORTHO + ISO) ───────────────
export const MEDIEVAL_ARAGON_BUILDINGS = {
  torre_mudejar:     { name: 'Torre mudéjar',    size: { w: 2, h: 2 }, wall: '#B86A42', trim: '#E8DEC8', accent: '#3D8A6B', roof: '#8E4A2A', desc: 'Torre de ladrillo con cerámica vidriada verde y blanca.' },
  casa_aragon:       { name: 'Casa aragonesa',   size: { w: 3, h: 3 }, wall: '#D6C4A2', trim: '#6E4624', accent: '#444850', roof: '#A65232', desc: 'Vivienda de piedra sillar con alero de madera y teja árabe.' },
  lonja:             { name: 'Lonja de la Seda', size: { w: 5, h: 4 }, wall: '#DFD2B8', trim: '#B8A684', accent: '#C82824', roof: '#8C7A5C', desc: 'Mercado gótico porticado con arcos apuntados.' },
  castillo_alcazaba: { name: 'Castillo',         size: { w: 5, h: 4 }, wall: '#A89B86', trim: '#7A6E5C', accent: '#C82824', roof: '#6A5E4E', desc: 'Fortaleza almenada con el pendón de las cuatro barras.' },
  molino_harinero:   { name: 'Molino harinero',  size: { w: 3, h: 3 }, wall: '#CFC0A6', trim: '#6E4A2B', accent: '#E8DEC8', roof: '#9C4D2E', desc: 'Molino de piedra con aspas giratorias.' },
  iglesia_gotica:    { name: 'Iglesia',          size: { w: 4, h: 4 }, wall: '#DACCB2', trim: '#8E806A', accent: '#366A9E', roof: '#94482D', desc: 'Parroquia gótico-mudéjar con rosetón vidriado.' },
  posada_meson:      { name: 'Mesón',            size: { w: 3, h: 2 }, wall: '#D4BE9A', trim: '#5E3D22', accent: '#DAA520', roof: '#9E4E2E', desc: 'Posada para mercaderes y viajeros.' },
  fuente_plaza:      { name: 'Fuente gótica',    size: { w: 2, h: 2 }, wall: '#C4B69C', trim: '#8E826E', accent: '#4AA8C8', roof: '#A89A82', desc: 'Pilón octogonal de piedra en la plaza mayor.' }
};

export const MEDIEVAL_ARAGON_SPRITES = {
  casa_aragon:       { ortho: 'data/sheets/Aragon_casa.png',          iso: 'data/sheets/Aragon_casa_iso.png' },
  torre_mudejar:     { ortho: 'data/sheets/Aragon_torre_mudejar.png', iso: 'data/sheets/Aragon_torre_mudejar_iso.png' },
  castillo_alcazaba: { ortho: 'data/sheets/Aragon_castillo.png',      iso: 'data/sheets/Aragon_castillo_iso.png' },
  lonja:             { ortho: 'data/sheets/Aragon_lonja.png',         iso: 'data/sheets/Aragon_lonja_iso.png' },
  molino_harinero:   { ortho: 'data/sheets/Aragon_molino.png',        iso: 'data/sheets/Aragon_molino_iso.png' },
  iglesia_gotica:    { ortho: 'data/sheets/Aragon_iglesia.png',       iso: 'data/sheets/Aragon_iglesia_iso.png' },
  posada_meson:      { ortho: 'data/sheets/Aragon_posada.png',        iso: 'data/sheets/Aragon_posada_iso.png' },
  fuente_plaza:      { ortho: 'data/sheets/Aragon_fuente.png',        iso: 'data/sheets/Aragon_fuente_iso.png' }
};

const _ARAGON_IMG_CACHE = new Map();
function _getAragonBuildingImg(type, iso) {
  if (typeof Image === 'undefined') return null;
  const entry = MEDIEVAL_ARAGON_SPRITES[type];
  if (!entry) return null;
  const url = (iso && entry.iso) ? entry.iso : entry.ortho;
  if (!url) return null;
  let im = _ARAGON_IMG_CACHE.get(url);
  if (!im) {
    im = new Image();
    im.src = url;
    _ARAGON_IMG_CACHE.set(url, im);
  }
  return (im.complete && im.naturalWidth > 0) ? im : null;
}

export function drawMedievalBuildingMockup(ctx, type, x, y, w, h, opts = {}) {
  const def = MEDIEVAL_ARAGON_BUILDINGS[type] || MEDIEVAL_ARAGON_BUILDINGS.casa_aragon;
  const iso = !!opts.iso;
  const now = opts.now || Date.now();
  const bx = Math.round(x), by = Math.round(y), bw = Math.round(w), bh = Math.round(h);
  const cx = bx + Math.round(bw / 2);

  // Si existe sprite PNG transparente generado para este edificio, lo usamos con su proporción real
  const _png = _getAragonBuildingImg(type, iso);
  if (_png) {
    ctx.save();
    ctx.fillStyle = 'rgba(24,18,12,0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, by + bh - 2, bw * 0.46, Math.max(4, bh * (iso ? 0.22 : 0.13)), 0, 0, Math.PI * 2);
    ctx.fill();
    const aspect = _png.naturalWidth / Math.max(1, _png.naturalHeight);
    let drawW = bw * 1.12;
    let drawH = drawW / aspect;
    const maxH = bh * (type === 'torre_mudejar' ? 2.1 : 1.55);
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * aspect;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(_png, Math.round(cx - drawW / 2), Math.round(by + bh - drawH + 2), Math.round(drawW), Math.round(drawH));
    ctx.restore();
    return;
  }

  ctx.save();
  // Sombra base
  ctx.fillStyle = 'rgba(24,18,12,0.24)';
  ctx.beginPath();
  ctx.ellipse(cx, by + bh - 2, bw * 0.48, Math.max(4, bh * (iso ? 0.22 : 0.14)), 0, 0, Math.PI * 2);
  ctx.fill();

  // Cuerpo principal con contorno #24160E
  const bodyH = Math.round(bh * (type === 'torre_mudejar' ? 0.85 : 0.62));
  const bodyY = by + bh - bodyH;
  ctx.fillStyle = '#24160E';
  ctx.fillRect(bx + 1, bodyY - 1, bw - 2, bodyH + 2);
  ctx.fillStyle = def.wall;
  ctx.fillRect(bx + 3, bodyY + 1, bw - 6, bodyH - 2);

  // Tejado de teja árabe / almenas
  if (type === 'castillo_alcazaba' || type === 'lonja') {
    const merlons = Math.max(4, Math.floor(bw / 10));
    const mw = (bw - 6) / merlons;
    for (let i = 0; i < merlons; i += 2) {
      ctx.fillStyle = '#24160E';
      ctx.fillRect(Math.round(bx + 2 + i * mw), bodyY - 8, Math.ceil(mw) + 1, 9);
      ctx.fillStyle = def.trim;
      ctx.fillRect(Math.round(bx + 3 + i * mw), bodyY - 7, Math.ceil(mw) - 1, 7);
    }
    // Pendón de las cuatro barras de Aragón en castillo
    if (type === 'castillo_alcazaba') {
      const wave = Math.sin(now * 0.006) * 2;
      ctx.fillStyle = '#24160E';
      ctx.fillRect(cx - 1, bodyY - 26, 2, 20);
      ctx.fillStyle = '#E8B832';
      ctx.fillRect(cx + 1, bodyY - 25 + wave * 0.3, 14, 9);
      ctx.fillStyle = '#C82824';
      ctx.fillRect(cx + 1, bodyY - 24 + wave * 0.3, 14, 2);
      ctx.fillRect(cx + 1, bodyY - 20 + wave * 0.3, 14, 2);
    }
  } else if (type === 'torre_mudejar') {
    // Franjas mudéjares de cerámica verde vidriada
    ctx.fillStyle = def.accent;
    ctx.fillRect(bx + 3, bodyY + Math.round(bodyH * 0.25), bw - 6, 4);
    ctx.fillRect(bx + 3, bodyY + Math.round(bodyH * 0.55), bw - 6, 4);
    ctx.fillStyle = def.trim;
    ctx.fillRect(bx + 3, bodyY + Math.round(bodyH * 0.25) + 4, bw - 6, 2);
    // Chapitel octogonal
    ctx.fillStyle = '#24160E';
    ctx.beginPath(); ctx.moveTo(cx, by - 4); ctx.lineTo(bx + bw - 3, bodyY + 1); ctx.lineTo(bx + 3, bodyY + 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = def.roof;
    ctx.beginPath(); ctx.moveTo(cx, by - 1); ctx.lineTo(bx + bw - 6, bodyY); ctx.lineTo(bx + 6, bodyY); ctx.closePath(); ctx.fill();
  } else {
    // Tejado a dos aguas de teja árabe
    const roofH = Math.round(bh * 0.36);
    ctx.fillStyle = '#24160E';
    ctx.fillRect(bx - 1, bodyY - roofH, bw + 2, roofH + 2);
    ctx.fillStyle = def.roof;
    ctx.fillRect(bx + 1, bodyY - roofH + 2, bw - 2, roofH - 2);
    ctx.fillStyle = '#C86E42';
    for (let tx = bx + 4; tx < bx + bw - 4; tx += 6) {
      ctx.fillRect(tx, bodyY - roofH + 4, 2, roofH - 6);
    }
  }

  // Alero mudéjar de madera, zócalo de sillar y ventanas cálidas
  ctx.fillStyle = '#4E3119';
  ctx.fillRect(bx + 1, bodyY, bw - 2, 3);
  ctx.fillStyle = '#A89A82';
  ctx.fillRect(bx + 3, by + bh - 6, bw - 6, 5);
  // Friso cerámico mudéjar (toques verdes/crema)
  if (bw >= 36 && type !== 'torre_mudejar') {
    ctx.fillStyle = '#B86A42';
    ctx.fillRect(bx + 3, bodyY + 4, bw - 6, 3);
    for (let fx = bx + 6; fx < bx + bw - 8; fx += 8) {
      ctx.fillStyle = '#3D8A6B';
      ctx.fillRect(fx, bodyY + 5, 3, 2);
      ctx.fillStyle = '#EFE6D0';
      ctx.fillRect(fx + 4, bodyY + 5, 2, 2);
    }
  }
  // Ventanas con luz cálida de candil
  if (bw >= 44 && type !== 'molino_harinero') {
    const winY = bodyY + Math.round(bodyH * 0.32);
    const winW = Math.max(5, Math.round(bw * 0.1));
    const winH = Math.max(7, Math.round(bodyH * 0.22));
    const leftX = bx + Math.round(bw * 0.18);
    const rightX = bx + bw - Math.round(bw * 0.18) - winW;
    const glow = 0.78 + Math.sin(now * 0.004 + bx) * 0.12;
    for (const wx of [leftX, rightX]) {
      ctx.fillStyle = '#24160E';
      ctx.fillRect(wx - 1, winY - 1, winW + 2, winH + 2);
      ctx.fillStyle = `rgba(244, 198, 102, ${glow.toFixed(2)})`;
      ctx.fillRect(wx, winY, winW, winH);
      ctx.fillStyle = '#5E3D22';
      ctx.fillRect(wx + Math.floor(winW / 2), winY, 1, winH);
    }
  }

  // Puerta en arco / rosetón / aspas de molino
  const doorW = Math.max(8, Math.round(bw * 0.22));
  const doorH = Math.max(10, Math.round(bodyH * 0.42));
  ctx.fillStyle = '#24160E';
  ctx.fillRect(cx - Math.floor(doorW / 2), by + bh - doorH, doorW, doorH);
  ctx.fillStyle = '#5E3D22';
  ctx.fillRect(cx - Math.floor(doorW / 2) + 1, by + bh - doorH + 1, doorW - 2, doorH - 2);
  ctx.fillStyle = '#B8A88A';
  ctx.fillRect(cx - Math.floor(doorW / 2) - 1, by + bh - doorH - 2, doorW + 2, 2);

  if (type === 'iglesia_gotica') {
    // Rosetón vidriado azul y oro
    ctx.fillStyle = '#24160E';
    ctx.beginPath(); ctx.arc(cx, bodyY + Math.round(bodyH * 0.3), Math.max(4, bw * 0.12), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.beginPath(); ctx.arc(cx, bodyY + Math.round(bodyH * 0.3), Math.max(3, bw * 0.095), 0, Math.PI * 2); ctx.fill();
  } else if (type === 'molino_harinero') {
    // Aspas giratorias animadas
    const ang = now * 0.0012;
    const arm = Math.max(12, bw * 0.45);
    ctx.save();
    ctx.translate(cx, bodyY + Math.round(bodyH * 0.32));
    ctx.rotate(ang);
    ctx.fillStyle = '#24160E';
    ctx.fillRect(-arm, -2, arm * 2, 4);
    ctx.fillRect(-2, -arm, 4, arm * 2);
    ctx.fillStyle = '#E8DEC8';
    ctx.fillRect(-arm + 2, -5, arm * 0.65, 3);
    ctx.fillRect(arm * 0.35, 2, arm * 0.65, 3);
    ctx.restore();
  }
  ctx.restore();
}

// ── LUGARES EMBLEMÁTICOS DE LA CORONA DE ARAGÓN (1479–1491) ─────────────────
export const MEDIEVAL_ARAGON_LANDMARKS = [
  { id: 'aljaferia',    name: 'Palacio de la Aljafería', city: 'Zaragoza',  year: 1486, desc: 'Antiguo palacio taifal transformado por los Reyes Católicos y sede del nuevo tribunal.' },
  { id: 'lonja_seda',   name: 'Lonja de la Seda',        city: 'Valencia',  year: 1483, desc: 'Obra maestra del gótico civil alzada por Pere Compte para los mercaderes de la seda.' },
  { id: 'torres_teruel',name: 'Torres mudéjares',        city: 'Teruel',    year: 1480, desc: 'Atalayas de ladrillo y cerámica vidriada verde y blanca.' },
  { id: 'palacio_just', name: 'Casa del Justicia',       city: 'Zaragoza',  year: 1479, desc: 'Sede del Justicia de Aragón, guardián de los Fueros frente a cualquier abuso.' },
  { id: 'consulado_mar',name: 'Consulado del Mar',       city: 'Barcelona', year: 1482, desc: 'Puerto y tribunal mercantil de las rutas mediterráneas.' },
  { id: 'monegros',     name: 'Secano de los Monegros',  city: 'Aragón',    year: 1479, desc: 'Llanuras áridas barridas por el cierzo entre Zaragoza y Huesca.' }
];

// ── NPCs HISTÓRICOS Y DE TRAMA (1479–1491) ──────────────────────────────────
export const MEDIEVAL_ARAGON_NPCS = [
  {
    id: 'luis_santangel',
    name: 'Luis de Santángel',
    role: 'notario',
    city: 'Valencia',
    title: 'Escribano de Ración del Rey',
    bio: 'Financiero converso cercano a Fernando II; guarda en secreto los planos de un marino genovés que sueña con navegar hacia poniente.',
    greeting: '«Habla bajo, viajero. En esta mesa se pesan tanto las rentas del reino como el futuro del océano.»',
    lines: [
      '«Un marino genovés habla de llegar a las Indias por poniente. Todos le llaman loco… yo solo veo cuentas y coraje.»',
      '«Los Reyes dudan por la guerra de Granada, pero si el mapa cuadra, la Corona de Aragón no puede quedarse atrás.»',
      '«Si logras traerme las cartas náuticas de Barcelona, quizá adelante el dinero de mi propia bolsa.»'
    ],
    questId: 'cartas_de_poniente'
  },
  {
    id: 'pere_compte',
    name: 'Pere Compte',
    role: 'herrero',
    city: 'Valencia',
    title: 'Maestro de la Lonja de la Seda',
    bio: 'Arquitecto valenciano encargado de levantar la Lonja de los Mercaderes desde 1483.',
    greeting: '«¿Oyes ese cincel? Cada piedra que encajamos hoy hablará de Valencia durante quinientos años.»',
    lines: [
      '«Las columnas helicoidales deben subir limpias hasta la bóveda como palmeras de piedra.»',
      '«Nos falta buena piedra caliza de la sierra. Sin ella, la obra se detendrá antes del invierno.»',
      '«Quien diga que el gótico ya está viejo no ha visto entrar la luz de la tarde en esta sala.»'
    ],
    questId: 'piedra_para_la_lonja'
  },
  {
    id: 'juan_de_lanuza',
    name: 'Justicia de Aragón',
    role: 'noble',
    city: 'Zaragoza',
    title: 'Guardián de los Fueros',
    bio: 'Juez supremo del Reino de Aragón encargado de proteger los Fueros y mediar entre el Rey y las Cortes.',
    greeting: '«Antes que la voluntad de ningún hombre, aquí mandan los Fueros de Aragón.»',
    lines: [
      '«En 1484 intentamos reunir las Cortes en Tarazona; no es fácil conciliar el reino con los intereses del mar.»',
      '«Si algún día te detienen injustamente, invoca la firma de derecho y acude a esta casa.»',
      '«Zaragoza respeta a Fernando II porque jura las leyes de la tierra. Que nadie olvide ese equilibrio.»'
    ],
    questId: 'sello_de_los_fueros'
  },
  {
    id: 'sor_beatriz',
    name: 'Beatriz de Luna',
    role: 'dama',
    city: 'Zaragoza',
    title: 'Cronista de la Aljafería',
    bio: 'Noble ilustrada que guarda ejemplares del recién impreso Tirant lo Blanch (1490) y anota en secreto los cambios del palacio.',
    greeting: '«Traigo conmigo páginas que huelen todavía a tinta de Valencia… ¿has oído hablar de Tirant lo Blanch?»',
    lines: [
      '«Desde que instalaron el tribunal en la Aljafería en 1486, los pasillos del viejo palacio tienen otro silencio.»',
      '«Joanot Martorell escribió en 1490 que un caballero vence tanto con ingenio como con espada.»',
      '«Hay un pergamino sellado en los archivos de la torre. Si cae en malas manos, caerán familias enteras.»'
    ],
    questId: 'sombras_aljaferia'
  },
  {
    id: 'fray_ximeno',
    name: 'Fray Ximeno de Heredia',
    role: 'fraile',
    city: 'Teruel',
    title: 'Cronista de la Sierra',
    bio: 'Fraile mendicante que recorre el secano y lee el tiempo en las campanas mudéjares.',
    greeting: '«El cierzo baja helado del Moncayo, hijo. Dios guarde el trigo antes de la helada.»',
    lines: [
      '«Las torres de ladrillo de Teruel resisten el viento desde hace siglos; los reinos, en cambio, cambian pronto.»',
      '«He visto gentes de Aragón, Valencia y Cataluña cruzar estos caminos con miedo… y con esperanza.»',
      '«Se acerca el año de 1492. Siento que el mundo entero va a hacerse mucho más grande o mucho más duro.»'
    ]
  },
  {
    id: 'berenguer_mar',
    name: 'Berenguer d’Entença',
    role: 'mercader',
    city: 'Barcelona',
    title: 'Patrón del Consulado del Mar',
    bio: 'Comerciante mediterráneo que intenta reflotar el puerto de Barcelona tras la guerra civil catalana.',
    greeting: '«Seda de Valencia, lana de Aragón, especias de Oriente… y ahora todos hablan de un viaje hacia el oeste.»',
    lines: [
      '«Desde la guerra civil catalana el puerto sufrió, pero los hombres de mar nunca nos rendimos.»',
      '«El Consulado del Mar tiene cartas de navegación más precisas que cualquier crónica real.»',
      '«Si llevas un recado de confianza a Luis de Santángel, te presto las mejores cartas del puerto.»'
    ]
  }
];

// ── TRAMA HISTÓRICA EN 3 ACTOS (1479–1491) ──────────────────────────────────
export const MEDIEVAL_ARAGON_STORY = [
  {
    act: 1,
    years: '1479–1484',
    title: 'Los Fueros y la Seda',
    summary: 'Consigue el salvo-conducto del Justicia de Aragón en Zaragoza y ayuda a Pere Compte a levantar la Lonja de la Seda en Valencia.',
    npcs: ['juan_de_lanuza', 'pere_compte']
  },
  {
    act: 2,
    years: '1486–1490',
    title: 'Sombras en la Aljafería',
    summary: 'Protege los pergaminos sellados junto a Beatriz de Luna mientras los pasillos de la Aljafería cambian y se imprime Tirant lo Blanch.',
    npcs: ['sor_beatriz', 'fray_ximeno']
  },
  {
    act: 3,
    years: '1491',
    title: 'Las Cartas de Poniente',
    summary: 'Reúne las cartas náuticas en el Consulado del Mar de Barcelona y entrégalas a Luis de Santángel antes de la gran empresa de 1492.',
    npcs: ['berenguer_mar', 'luis_santangel']
  }
];

// ── RÍOS DE LA CORONA DE ARAGÓN ─────────────────────────────────────────────
export const MEDIEVAL_ARAGON_RIVERS = ['RÍO EBRO', 'RÍO GÁLLEGO', 'RÍO JALÓN', 'RÍO TURIA'];

// ── ARMAS Y HERRAMIENTAS MEDIEVALES (CORONA DE ARAGÓN, 1479–1491) ──────────
export const MEDIEVAL_ARAGON_ITEMS = {
  espada_aragon: { id: 'espada_aragon', name: 'Espada de Aragón', category: 'weapon', damage: 24, desc: 'Espada cruciforme de acero templado con guarda dorada.' },
  alabarda:      { id: 'alabarda',      name: 'Alabarda real',    category: 'weapon', damage: 30, desc: 'Arma de asta de la guardia de las cuatro barras.' },
  ballesta:      { id: 'ballesta',      name: 'Ballesta',         category: 'weapon', damage: 34, desc: 'Ballesta con arco de acero y virotes de fresno.' },
  escudo_aragon: { id: 'escudo_aragon', name: 'Escudo de Aragón', category: 'weapon', defense: 18, desc: 'Escudo apuntado con las cuatro barras rojas y oro.' },
  hacha_hierro:  { id: 'hacha_hierro',  name: 'Hacha de hierro',  category: 'tool',   power: 16, desc: 'Hacha de filo barbado forjada para madera de encina.' },
  pico_hierro:   { id: 'pico_hierro',   name: 'Pico de cantero',  category: 'tool',   power: 16, desc: 'Pico para sillar calizo de la sierra y ladrillo mudéjar.' },
  hoz:           { id: 'hoz',           name: 'Hoz de la huerta', category: 'tool',   power: 10, desc: 'Hoz curva para segar trigo en la ribera del Ebro.' },
  farol:         { id: 'farol',         name: 'Farol de aceite',  category: 'tool',   light: 12, desc: 'Farol de latón para rondar Zaragoza al anochecer.' }
};

export const MEDIEVAL_ARAGON_ITEM_FALLBACK = {
  'stone-sword': 'espada_aragon',
  'sword': 'espada_aragon',
  'stone-axe': 'hacha_hierro',
  'axe': 'hacha_hierro',
  'stone-pick': 'pico_hierro',
  'pickaxe': 'pico_hierro',
  'bow': 'ballesta',
  'crossbow': 'ballesta',
  'shield': 'escudo_aragon',
  'torch': 'farol',
  'lantern': 'farol',
  'sickle': 'hoz',
  'halberd': 'alabarda'
};

export function resolveMedievalItemKey(itemId) {
  if (!itemId || typeof itemId !== 'string') return null;
  if (MEDIEVAL_ARAGON_ITEMS[itemId]) return itemId;
  return MEDIEVAL_ARAGON_ITEM_FALLBACK[itemId] || null;
}

export function drawMedievalItemInHand(ctx, itemId, opts = {}) {
  const key = resolveMedievalItemKey(itemId);
  if (!key) return false;
  const now = opts.now || Date.now();
  ctx.save();
  // Trabajamos en espacio de píxeles del personaje (1 unidad = 1 px de sprite)
  if (key === 'espada_aragon') {
    // Hoja de acero cruciforme con contorno #24160E + guarda dorada
    ctx.fillStyle = '#24160E'; ctx.fillRect(-1, -10, 3, 12); ctx.fillRect(-3, -2, 7, 2);
    ctx.fillStyle = '#C8CED6'; ctx.fillRect(0, -9, 1, 7);
    ctx.fillStyle = '#E8EDF2'; ctx.fillRect(0, -9, 1, 3);
    ctx.fillStyle = '#DAA520'; ctx.fillRect(-2, -2, 5, 1); ctx.fillRect(0, 1, 1, 1);
    ctx.fillStyle = '#5A341C'; ctx.fillRect(0, -1, 1, 2);
  } else if (key === 'alabarda') {
    // Asta larga de fresno + cuchilla + punta
    ctx.fillStyle = '#24160E'; ctx.fillRect(-1, -12, 3, 17); ctx.fillRect(1, -10, 4, 4);
    ctx.fillStyle = '#7A4A24'; ctx.fillRect(0, -9, 1, 13);
    ctx.fillStyle = '#B8C0C8'; ctx.fillRect(0, -11, 1, 3); ctx.fillRect(1, -9, 3, 2);
    ctx.fillStyle = '#C82824'; ctx.fillRect(-1, -8, 1, 2);
  } else if (key === 'ballesta') {
    // Cureña de madera + arco de acero + cuerda + virote
    ctx.fillStyle = '#24160E'; ctx.fillRect(-3, -4, 7, 3); ctx.fillRect(0, -6, 2, 7);
    ctx.fillStyle = '#6E4220'; ctx.fillRect(-2, -3, 5, 1);
    ctx.fillStyle = '#9BA4B0'; ctx.fillRect(0, -5, 1, 5);
    ctx.fillStyle = '#EFE6D0'; ctx.fillRect(-1, -4, 1, 3);
  } else if (key === 'hacha_hierro') {
    ctx.fillStyle = '#24160E'; ctx.fillRect(-1, -6, 3, 11); ctx.fillRect(1, -6, 4, 5);
    ctx.fillStyle = '#7A4A24'; ctx.fillRect(0, -5, 1, 9);
    ctx.fillStyle = '#8A949E'; ctx.fillRect(1, -5, 3, 3);
    ctx.fillStyle = '#D0D6DC'; ctx.fillRect(3, -5, 1, 3);
  } else if (key === 'pico_hierro') {
    ctx.fillStyle = '#24160E'; ctx.fillRect(-1, -5, 3, 10); ctx.fillRect(-4, -6, 9, 3);
    ctx.fillStyle = '#7A4A24'; ctx.fillRect(0, -4, 1, 8);
    ctx.fillStyle = '#7E8790'; ctx.fillRect(-3, -5, 7, 1);
    ctx.fillStyle = '#C0C6CE'; ctx.fillRect(-3, -5, 1, 1); ctx.fillRect(3, -5, 1, 1);
  } else if (key === 'hoz') {
    ctx.fillStyle = '#24160E'; ctx.fillRect(-1, -5, 5, 3); ctx.fillRect(2, -3, 3, 3); ctx.fillRect(0, -1, 2, 5);
    ctx.fillStyle = '#B8C2CC'; ctx.fillRect(0, -4, 3, 1); ctx.fillRect(3, -3, 1, 2);
    ctx.fillStyle = '#7A4A24'; ctx.fillRect(0, 0, 1, 3);
  } else if (key === 'escudo_aragon') {
    // Escudo con las cuatro barras rojas y oro de Aragón
    ctx.fillStyle = '#24160E'; ctx.fillRect(-4, -5, 8, 9); ctx.fillRect(-3, 4, 6, 1); ctx.fillRect(-2, 5, 4, 1);
    ctx.fillStyle = '#F2C12E'; ctx.fillRect(-3, -4, 6, 8);
    ctx.fillStyle = '#C82824'; ctx.fillRect(-2, -4, 1, 8); ctx.fillRect(0, -4, 1, 8); ctx.fillRect(2, -4, 1, 8);
  } else if (key === 'farol') {
    const flick = Math.sin(now * 0.015) > 0 ? '#FFE27A' : '#FFB83A';
    ctx.fillStyle = '#24160E'; ctx.fillRect(-2, -5, 5, 7);
    ctx.fillStyle = '#B8892E'; ctx.fillRect(-1, -4, 3, 1); ctx.fillRect(-1, 0, 3, 1);
    ctx.fillStyle = flick; ctx.fillRect(-1, -3, 3, 3);
  }
  ctx.restore();
  return true;
}
