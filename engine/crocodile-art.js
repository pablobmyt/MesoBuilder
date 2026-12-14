// engine/crocodile-art.js
// ─────────────────────────────────────────────────────────────────────────────
// Cocodrilo de río y orilla en pixel-art de 8 direcciones ('n','ne','e','se',
// 's','sw','w','nw') — versión pulida V2:
//   · Perfil E/W (34×12): hocico largo proyectado limpiamente delante del pecho,
//     vientre crema-ocre, ceja elevada con ojo dorado y brillo, sonrisa dentada,
//     cresta dorsal serrada y 4 patas bien separadas (+ fauces abiertas en 'snap').
//   · Vistas cenitales S/N (18×28) y diagonales SE/SW/NE/NW (26×22) con cuello
//     estrechado, cráneo ancho, motas dorsales arena, ojos con brillo sólo en
//     vistas frontales/diagonales frontales y coleteo en S animado.
//   · Contorno verde bosque oscuro (#1A2616) legible sobre río azul y arena.
// ─────────────────────────────────────────────────────────────────────────────

export const CROC_DIRS = Object.freeze(['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']);

const PAL = {
  '.': null,
  'O': '#1A2616',  // contorno verde bosque oscuro
  'K': '#2E4625',  // osteodermos / sombra oliva profunda
  'D': '#4A6B3A',  // oliva medio / patas traseras / bandas
  'M': '#6F9355',  // verde musgo base
  'L': '#97B876',  // luz solar en lomo / ceja / hocico
  'T': '#C4BA7E',  // motas dorsales arena
  'B': '#D4CA92',  // vientre crema-ocre
  'b': '#A69D6C',  // borde sombreado del vientre
  'E': '#FFD447',  // ojo dorado
  'G': '#FFF8C4',  // brillo del ojo
  'P': '#121810',  // pupila / fosa nasal
  'W': '#F7F4EA',  // dientes blancos
  'R': '#9E2E2A',  // fauces rojas al morder ('snap'/'attack')
  'r': '#6E1E1C',  // fondo de la garganta
  'F': '#E6F7FF'   // salpicaduras de agua/espuma al sacudir la cabeza
};

// ── ESTE (perfil bajo, hocico proyectado, dientes y 4 patas, 34×12) ─────────
const E_F0 = [
  '......................OOOO........',
  '.....................OLGELO.......',
  '.............OO..OO..OLPLOOOOOOO..',
  '.........OOOKDOOKDOOKMMMMMMLLMMMO.',
  '......OOODMDMDMDMDMDMDMMTMMMDMPMO.',
  '...OOODMMMMKMMMMKMMMMMMMLDMMMMMWO.',
  '.OODMMMMDDMDMMMMDMMMMMMMOWOWOWOWO.',
  'OMMMMDDDDKDDMMMMDMMMMMMDOBBBBBBMO.',
  '.OOOKDDDDDObbbbbbbbbbOODDOOOOOOO..',
  '....OOKDDO..OODKO..OOKDDO.........',
  '.....OOKOO..OOKOO...OOKOO.........',
  '.....OOOO...OOOO....OOOO..........'
];

const E_F1 = [
  '......................OOOO........',
  '.....................OLGELO.......',
  '.............OO..OO..OLPLOOOOOOO..',
  '.........OOOKDOOKDOOKMMMMMMLLMMMO.',
  '......OOODMDMDMDMDMDMDMMTMMMDMPMO.',
  '...OOODMMMMKMMMMKMMMMMMMLDMMMMMWO.',
  '.OODMMMMDDMDMMMMDMMMMMMMOWOWOWOWO.',
  'OMMMMDDDDKDDMMMMDMMMMMMDOBBBBBBMO.',
  '.OOOKDDDDDObbbbbbbbbbOODDOOOOOOO..',
  '.....OOKDDO.OODKO...OOKDDO........',
  '.....OOKOO...OOKOO...OOKOO........',
  '.....OOOO....OOOO....OOOO.........'
];

const E_F2 = [
  '......................OOOO........',
  '.....................OLGELO.......',
  '.............OO..OO..OLPLOOOOOOO..',
  '.........OOOKDOOKDOOKMMMMMMLLMMMO.',
  '......OOODMDMDMDMDMDMDMMTMMMDMPMO.',
  '...OOODMMMMKMMMMKMMMMMMMLDMMMMMWO.',
  '.OODMMMMDDMDMMMMDMMMMMMMOWOWOWOWO.',
  'OMMMMDDDDKDDMMMMDMMMMMMDOBBBBBBMO.',
  '.OOOKDDDDDObbbbbbbbbbOODDOOOOOOO..',
  '...OOKDDO...OODKO...OOKDDO........',
  '....OOKOO...OOKOO...OOKOO.........',
  '....OOOO....OOOO....OOOO..........'
];

const E_F3 = [
  '......................OOOO........',
  '.....................OLGELO.......',
  '.............OO..OO..OLPLOOOOOOO..',
  '.........OOOKDOOKDOOKMMMMMMLLMMMO.',
  '......OOODMDMDMDMDMDMDMMTMMMDMPMO.',
  '...OOODMMMMKMMMMKMMMMMMMLDMMMMMWO.',
  '.OODMMMMDDMDMMMMDMMMMMMMOWOWOWOWO.',
  'OMMMMDDDDKDDMMMMDMMMMMMDOBBBBBBMO.',
  '.OOOKDDDDDObbbbbbbbbbOODDOOOOOOO..',
  '....OOKDDO..OOKDDO..OODKO.........',
  '.....OOKOO...OOKOO...OOKOO........',
  '.....OOOO....OOOO....OOOO.........'
];

const E_SNAP = [
  '......................OOOO..OOOO..',
  '.....................OLGELOOMMLMO.',
  '.............OO..OO..OLPLOMWMWMPO.',
  '.........OOOKDOOKDOOKMMMMrRRRRRRO.',
  '......OOODMDMDMDMDMDMDMMRrWRWRWRO.',
  '...OOODMMMMKMMMMKMMMMMMMrRRRRRRRO.',
  '.OODMMMMDDMDMMMMDMMMMMMMOWOWOWOWO.',
  'OMMMMDDDDKDDMMMMDMMMMMMDOBBBBBBMO.',
  '.OOOKDDDDDObbbbbbbbbbOODDOOOOOOO..',
  '....OOKDDO..OODKO..OOKDDO.........',
  '.....OOKOO..OOKOO...OOKOO.........',
  '.....OOOO...OOOO....OOOO..........'
];

// ── ATAQUE EAST (4 frames: sacudida violenta arriba/abajo con espuma) ───────
const E_ATK_FRAMES = [
  [
    '.....................OOOO..OOOO...',
    '....................OLGELOOMMLMFO.',
    '.............OO..OO.OLPLOMWMWMPFO.',
    '.........OOOKDOOKDOKMMMMrRRRRRRO..',
    '......OOODMDMDMDMDMDMDMMRrWRWRWRO.',
    '...OOODMMMMKMMMMKMMMMMMMrRRRRRRRO.',
    '.OODMMMMDDMDMMMMDMMMMMMMOWOWOWOWO.',
    'OMMMMDDDDKDDMMMMDMMMMMMDOBBBBBBMO.',
    '.OOOKDDDDDObbbbbbbbbbOODDOOOOOOO..',
    '....OOKDDO..OODKO..OOKDDO.........',
    '.....OOKOO..OOKOO...OOKOO.........',
    '.....OOOO...OOOO....OOOO..........'
  ],
  [
    '...........................F..F...',
    '.....................OOOO.........',
    '.............OO..OO.OLGELO..F.....',
    '.........OOOKDOOKDOOOLPLOOOOOOO...',
    '......OOODMDMDMDMDMDKMMMMMMLLMMMO.',
    '...OOODMMMMKMMMMKMMMMMMTrRRRRRMWO.',
    '.OODMMMMDDMDMMMMDMMMMMMRrWRWRWRRO.',
    'OMMMMDDDDKDDMMMMDMMMMMMMORORORORO.',
    '.OOOKDDDDDObbbbbbbbbbOODOBBBBBBMO.',
    '....OOKDDO..OODKO..OOKDDOOOOOOOO..',
    '.....OOKOO..OOKOO...OOKOO.........',
    '.....OOOO...OOOO....OOOO..........'
  ],
  [
    '..................F..OOOO.OOOOO...',
    '....................OLGELOMMMLMFO.',
    '.............OO..OO.OLPLOMWMWWMPO.',
    '.........OOOKDOOKDOKMMMMrRRRRRRO..',
    '......OOODMDMDMDMDMDMDMMRrWRWRWRO.',
    '...OOODMMMMKMMMMKMMMMMMMrRRRRRRRO.',
    '.OODMMMMDDMDMMMMDMMMMMMMOWOWOWOWO.',
    'OMMMMDDDDKDDMMMMDMMMMMMDOBBBBBBMO.',
    '.OOOKDDDDDObbbbbbbbbbOODDOOOOOOO..',
    '.....OOKDDO.OODKO...OOKDDO........',
    '.....OOKOO...OOKOO...OOKOO........',
    '.....OOOO....OOOO....OOOO.........'
  ],
  [
    '.............................F....',
    '......................OOOO........',
    '.............OO..OO..OLGELO.......',
    '.........OOOKDOOKDOO.OLPLOOOOOO...',
    '......OOODMDMDMDMDMDKMMMMMMLLMMMO.',
    '...OOODMMMMKMMMMKMMMMMMMrRRRRRMPO.',
    '.OODMMMMDDMDMMMMDMMMMMMRrWRWRWROF.',
    'OMMMMDDDDKDDMMMMDMMMMMMMOWOWOWOWO.',
    '.OOOKDDDDDObbbbbbbbbbOODOBBBBBBMO.',
    '....OOKDDO..OODKO..OOKDDOOOOOOOO..',
    '.....OOKOO..OOKOO...OOKOO.........',
    '.....OOOO...OOOO....OOOO..........'
  ]
];

// ── SUR (cenital frontal, 18×28) ────────────────────────────────────────────
const S_BASE = [
  '........OO........',
  '........OMO.......',
  '.......OMKMO......',
  '.......OMKMO......',
  '......ODMTMDO.....',
  '......ODMKMDO.....',
  '.....OODMLMDOO....',
  '.....OMDKMKDMO....',
  '....OODMTMMMDOO...',
  '..OODOMDKMKDMODOO.',
  '.OKKDOMMMMMMMODKKO',
  '.OOKDOODMTMDOODKOO',
  '..OOO.ODKMKDO.OOO.',
  '......ODMMMMDO....',
  '.....OODMLTLDOO...',
  '..OODOMDKMKDMODOO.',
  '.OKKDOMMMMMMMODKKO',
  '.OOKDOODMLMDOODKOO',
  '..OOO..OOMMOO.OOO.',
  '......OOMMMMOO....',
  '.....OMLMMMMMLO...',
  '.....OGEPMMPEGO...',
  '......OLMMMMMOO...',
  '......OMLMLMMO....',
  '......OWMLMLWO....',
  '......OMLMLMMO....',
  '......OPLMMLPO....',
  '.......OOOOOO.....'
];

// ── NORTE (cenital trasero, ceja tapa los ojos, 18×28) ──────────────────────
const N_BASE = [
  '.......OOOOOO.....',
  '......OPLMMLPO....',
  '......OMLMLMMO....',
  '......OMLMLMMO....',
  '......OLMMMMMOO...',
  '.....OMDKMMKDMO...',
  '.....OMLMMMMMLO...',
  '......OOMMMMOO....',
  '..OOO..OOMMOO.OOO.',
  '.OOKDOODMLMDOODKOO',
  '.OKKDOMMMMMMMODKKO',
  '..OODOMDKMKDMODOO.',
  '.....OODMLTLDOO...',
  '......ODMMMMDO....',
  '..OOO.ODKMKDO.OOO.',
  '.OOKDOODMTMDOODKOO',
  '.OKKDOMMMMMMMODKKO',
  '..OODOMDKMKDMODOO.',
  '....OODMMMMMDOO...',
  '.....OMDKMKDMO....',
  '.....OODMLMDOO....',
  '......ODMKMDO.....',
  '......ODMTMDO.....',
  '.......OMKMO......',
  '.......OMKMO......',
  '........OMO.......',
  '........OO........',
  '..................'
];

// ── SURESTE (diagonal frontal derecha, 26×22) ───────────────────────────────
const SE_BASE = [
  '.OO.......................',
  '.OMOO.....................',
  '..OMMOO...................',
  '...ODMMOO.................',
  '....ODTMOO................',
  '.....ODKMMOO..OO..........',
  '......ODMMMMOOKDO.........',
  '....OODMDMKMMDDKO.........',
  '...OKDOMMMMMMDOOO.........',
  '...OOKODMLTLMMO...........',
  '....OOODKMKMMMO...........',
  '.......ODMMMMMOO..OO......',
  '........OOMLMMMOOOKDO.....',
  '........OOMMMMMMMDDKO.....',
  '.......OKDOMGEPMMOOOO.....',
  '.......OOKDOMLMLMMO.......',
  '........OO.OMMMLMMLO......',
  '............OWMMWMMMO.....',
  '.............OOWMWMPO.....',
  '..............OLLMLOO.....',
  '...............OOOOO......',
  '..........................'
];

// ── NORESTE (diagonal trasera derecha, 26×22) ───────────────────────────────
const NE_BASE = [
  '...............OOOOO......',
  '..............OLLMLOO.....',
  '.............OOMPMWPO.....',
  '............OMMMLMMLO.....',
  '........OO.OMMMLMMMO......',
  '.......OOKDOMLMLMMO.......',
  '.......OKDOMDKMKMOOOO.....',
  '........OOMMMMMMMDDKO.....',
  '........OOMLMMMOOOKDO.....',
  '.......ODMMMMMOO..OO......',
  '....OOODKMKMMMO...........',
  '...OOKODMLTLMMO...........',
  '...OKDOMMMMMMDOOO.........',
  '....OODMDMKMMDDKO.........',
  '......ODMMMMOOKDO.........',
  '.....ODKMMOO..OO..........',
  '....ODTMOO................',
  '...ODMMOO.................',
  '..OMMOO...................',
  '.OMOO.....................',
  '.OO.......................',
  '..........................'
];

const flipRows = (rows) => rows.map(r => r.split('').reverse().join(''));

const shiftRow = (line, dx) => {
  if (!dx) return line;
  if (dx > 0) return '.'.repeat(dx) + line.slice(0, Math.max(0, line.length - dx));
  return line.slice(-dx) + '.'.repeat(-dx);
};

function swayTail(rows, dir8, frameIdx) {
  const amp = frameIdx === 1 ? -1 : (frameIdx === 3 ? 1 : 0);
  if (!amp) return rows;
  if (dir8 === 's') return rows.map((r, y) => y < 7 ? shiftRow(r, y < 3 ? amp : (amp > 0 ? 1 : -1)) : r);
  if (dir8 === 'n') return rows.map((r, y) => y > 19 ? shiftRow(r, y > 23 ? amp : (amp > 0 ? 1 : -1)) : r);
  if (dir8 === 'se') return rows.map((r, y) => y < 5 ? shiftRow(r, amp) : r);
  if (dir8 === 'ne') return rows.map((r, y) => y > 15 ? shiftRow(r, amp) : r);
  return rows;
}

const E_FRAMES = [E_F0, E_F1, E_F2, E_F3];
const W_FRAMES = E_FRAMES.map(flipRows);
const S_FRAMES = [0, 1, 2, 3].map(f => swayTail(S_BASE, 's', f));
const N_FRAMES = [0, 1, 2, 3].map(f => swayTail(N_BASE, 'n', f));
const SE_FRAMES = [0, 1, 2, 3].map(f => swayTail(SE_BASE, 'se', f));
const SW_FRAMES = SE_FRAMES.map(flipRows);
const NE_FRAMES = [0, 1, 2, 3].map(f => swayTail(NE_BASE, 'ne', f));
const NW_FRAMES = NE_FRAMES.map(flipRows);

const DIR_FRAMES = {
  e: E_FRAMES, w: W_FRAMES,
  n: N_FRAMES, s: S_FRAMES,
  se: SE_FRAMES, sw: SW_FRAMES,
  ne: NE_FRAMES, nw: NW_FRAMES
};

const SNAP_FRAMES = {
  e: E_SNAP,
  w: flipRows(E_SNAP)
};

// Agita la cabeza violentamente de lado a lado con fauces rojas abiertas
function buildHeadShakeAttack(rows, dir8, frameIdx) {
  const amp = frameIdx === 0 ? -3 : (frameIdx === 2 ? 3 : 0);
  if (dir8 === 's') {
    const body = rows.slice(0, 19);
    const headRoar = [
      '......OOMMMMOO....',
      '.....OMLMMMMMLO...',
      '.....OGEPMMPEGO...',
      '......OLMMMMMOO...',
      '.....OORRRRRRRO...',
      '.....OWRWRWRWWO...',
      '.....OORRRRRRRO...',
      '......OPLMMLPO....',
      '.......OOOOOO.....'
    ].map(r => shiftRow(r, amp));
    const full = body.concat(headRoar);
    if (amp !== 0) {
      const sy = 23, sx = amp < 0 ? 0 : 17;
      const chars = full[sy].split('');
      if (chars[sx] === '.') { chars[sx] = 'F'; full[sy] = chars.join(''); }
      const c2 = full[25].split('');
      const sx2 = amp < 0 ? 1 : 16;
      if (c2[sx2] === '.') { c2[sx2] = 'F'; full[25] = c2.join(''); }
    }
    return full;
  }
  if (dir8 === 'n') {
    return rows.map((r, y) => y <= 8 ? shiftRow(r, amp) : r);
  }
  if (dir8 === 'se') {
    return rows.map((r, y) => y >= 13 ? shiftRow(r, amp > 0 ? 2 : (amp < 0 ? -2 : 0)) : r);
  }
  if (dir8 === 'ne') {
    return rows.map((r, y) => y <= 7 ? shiftRow(r, amp > 0 ? 2 : (amp < 0 ? -2 : 0)) : r);
  }
  return rows;
}

const ATTACK_FRAMES = {
  e:  E_ATK_FRAMES,
  w:  E_ATK_FRAMES.map(flipRows),
  s:  [0, 1, 2, 3].map(f => buildHeadShakeAttack(S_BASE, 's', f)),
  n:  [0, 1, 2, 3].map(f => buildHeadShakeAttack(N_BASE, 'n', f)),
  se: [0, 1, 2, 3].map(f => buildHeadShakeAttack(SE_BASE, 'se', f)),
  sw: [0, 1, 2, 3].map(f => flipRows(buildHeadShakeAttack(SE_BASE, 'se', f))),
  ne: [0, 1, 2, 3].map(f => buildHeadShakeAttack(NE_BASE, 'ne', f)),
  nw: [0, 1, 2, 3].map(f => flipRows(buildHeadShakeAttack(NE_BASE, 'ne', f)))
};

const BITMAPS = new Map();

export function vectorToCrocDir8(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 'e';
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return 'e';
  const oct = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  const map = { 0: 'e', 1: 'se', 2: 's', 3: 'sw', 4: 'w', '-4': 'w', '-3': 'nw', '-2': 'n', '-1': 'ne' };
  return map[oct] || 'e';
}

function bitmapFor(dir8, state, frameIdx, submerged) {
  const d = DIR_FRAMES[dir8] ? dir8 : 'e';
  const f = ((frameIdx % 4) + 4) % 4;
  const isAttack = state === 'attack';
  const useSnap = state === 'snap' && !!SNAP_FRAMES[d];
  const isSub = !!submerged && !isAttack;
  const key = d + '|' + (isAttack ? 'atk' : (useSnap ? 'snap' : 'std')) + '|' + f + (isSub ? '|sub' : '');
  let bmp = BITMAPS.get(key);
  if (bmp) return bmp;
  const rows = isAttack ? ATTACK_FRAMES[d][f] : (useSnap ? SNAP_FRAMES[d] : DIR_FRAMES[d][f]);
  const h = rows.length;
  const w = rows[0].length;
  // Recorte de cabeza/hocico cuando el cocodrilo está sumergido en el agua
  const inHead = (x, y) => {
    if (!isSub) return true;
    if (d === 'e') return x >= 19 && y <= 6;
    if (d === 'w') return x < w - 19 && y <= 6;
    if (d === 's') return y >= 18;
    if (d === 'n') return y <= 8;
    if (d === 'se') return x >= 10 && y >= 11;
    if (d === 'sw') return x < w - 10 && y >= 11;
    if (d === 'ne') return x >= 10 && y <= 8;
    if (d === 'nw') return x < w - 10 && y <= 8;
    return true;
  };
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  for (let y = 0; y < h; y++) {
    const line = rows[y];
    for (let x = 0; x < w; x++) {
      if (!inHead(x, y)) continue;
      const col = PAL[line[x]];
      if (!col) continue;
      c.fillStyle = col;
      c.fillRect(x, y, 1, 1);
    }
  }
  bmp = { canvas: cv, w, h };
  BITMAPS.set(key, bmp);
  return bmp;
}

/**
 * Dibuja un cocodrilo de río o de orilla en 8 direcciones con proporciones
 * anatómicas, vientre crema, ojos dorados con brillo y fauces abiertas en 'snap'.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx centro X (px de pantalla)
 * @param {number} cy centro Y (px de pantalla)
 * @param {number} sizePx tamaño de referencia (px de pantalla)
 * @param {{dir8?:string, state?:'swim'|'rest'|'snap', now?:number, phaseOffset?:number}} [opts]
 */
export function drawCrocodile(ctx, cx, cy, sizePx, opts = {}) {
  const now = opts.now || Date.now();
  const state = opts.state || 'swim';
  const dir8 = opts.dir8 || 'e';
  const isAtk = state === 'attack';
  const isSub = !!opts.submerged && !isAtk;
  const speed = isAtk ? 0.0145 : (state === 'snap' ? 0.0052 : (state === 'rest' ? 0.0008 : 0.0024));
  const frameIdx = Math.floor(((now * speed) + (opts.phaseOffset || 0)) * 4) % 4;
  const bmp = bitmapFor(dir8, state, frameIdx, isSub);
  const unit = Math.max(1, Math.round(sizePx / 22));
  const dw = bmp.w * unit;
  const dh = bmp.h * unit;
  try {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // Ondas de espuma suaves cuando nada en el río (más finas si sólo asoma la cabeza)
    if (state !== 'rest' && !isAtk) {
      const pulse = Math.sin(now * 0.006 + (opts.phaseOffset || 0) * 6);
      const rw = isSub ? dw * 0.44 : dw * 0.84;
      const ry = isSub ? cy + unit : cy + dh * 0.3;
      ctx.fillStyle = isSub ? 'rgba(202, 238, 255, 0.62)' : 'rgba(202, 238, 255, 0.48)';
      ctx.fillRect(
        Math.round(cx - rw * 0.5 - (pulse > 0 ? unit : 0)),
        Math.round(ry),
        Math.round(rw + (pulse > 0 ? unit * 2 : 0)),
        unit
      );
      ctx.fillStyle = 'rgba(225, 246, 255, 0.38)';
      ctx.fillRect(
        Math.round(cx - rw * 0.3 + (pulse > 0 ? unit : -unit)),
        Math.round(ry + unit),
        Math.round(rw * 0.6),
        unit
      );
    }
    if (isAtk) {
      // ¡Sacudida violenta tipo «death-roll»! Rotación brusca + estiramiento + salpicaduras
      const pOff = (opts.phaseOffset || 0) * 10;
      const whip = Math.sin(now * 0.052 + pOff);
      const whip2 = Math.cos(now * 0.068 + pOff);
      const rot = whip * 0.26;
      const jx = whip * unit * 3.2;
      const jy = whip2 * unit * 2.2;
      const stretch = 1 + Math.abs(whip) * 0.1;

      ctx.translate(Math.round(cx + jx), Math.round(cy + jy));
      ctx.rotate(rot);
      ctx.scale(stretch, 1 + Math.abs(whip2) * 0.07);
      ctx.drawImage(bmp.canvas, Math.round(-dw / 2), Math.round(-dh / 2), dw, dh);

      // Ráfagas de espuma y agua saltando violentamente alrededor de las fauces
      ctx.fillStyle = 'rgba(232, 248, 255, 0.85)';
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 + now * 0.025 + pOff;
        const rad = dw * 0.34 + ((now * 0.08 + i * 17) % (unit * 7));
        const sx = Math.round(Math.cos(ang) * rad);
        const sy = Math.round(Math.sin(ang) * rad * 0.72);
        const sz = (i % 2 === 0) ? Math.max(2, unit * 2) : Math.max(1, unit);
        ctx.fillRect(sx, sy, sz, sz);
      }
    } else {
      ctx.drawImage(bmp.canvas, Math.round(cx - dw / 2), Math.round(cy - dh / 2), dw, dh);
    }
    ctx.restore();
  } catch (e) {}
}
