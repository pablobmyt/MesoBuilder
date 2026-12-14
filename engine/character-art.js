/**
 * Arte del personaje (jugador y NPCs) — MÓDULO COMPARTIDO
 * ---------------------------------------------------------------------------
 * Este fichero es la ÚNICA fuente de verdad del aspecto del personaje:
 *   · la paleta por defecto y las opciones de color del editor,
 *   · los presets (oficio, título, paleta y ropa),
 *   · las rejillas de los sprites detallados por época (24×24),
 *   · la armadura del guardia de puerta (se pinta encima, deducida del sprite),
 *   · el recoloreo (`mapDetailedHumanoidColor`) y el dibujo (`drawHumanoid`).
 *
 * Lo importan DOS sitios:
 *   1. `engine/game-engine.js` → dibuja al jugador y a los NPCs en el mundo.
 *   2. `index.html` (menú) → vista previa del editor de personaje.
 *
 * Antes el menú tenía su propio arte (unas rejillas ASCII de 8×8 sin relación
 * con el sprite del juego), así que la vista previa mostraba un personaje que
 * NO era el que luego aparecía al jugar. Al compartir este módulo, la vista
 * previa y el juego dibujan la misma rejilla con el mismo recoloreo.
 */

// ── Paleta por defecto ──────────────────────────────────────────────────────
export const DEFAULT_PALETTE = {
  skin: '#FFAC75',
  hair: '#B96B27',
  cloth: '#4F772D',
  trim: '#9E2A2B'
};

// Colores ofrecidos por el editor de personaje (menú).
export const PALETTE_OPTIONS = {
  skin: ['#C8956C', '#CFA07A', '#D2A178', '#B7835E'],
  hair: ['#2C1A0A', '#3D2510', '#1A1208', '#5A3A1A'],
  cloth: ['#8B6914', '#2E6FA3', '#4A7C3F', '#A0522D', '#D2691E'],
  trim: ['#DAA520', '#C8A84B', '#E8D5A3', '#F5ECD7']
};

// ── Ropas (rejilla simple de la silueta; el sprite detallado manda) ─────────
export const CHARACTER_OUTFITS = {
  // Todas las rejillas son 12 filas × 10 columnas. Tokens:
  // h = pelo · s = piel · c = tela · t = remate (acento)
  tunic: {
    name: 'Túnica',
    desc: 'Clásica y equilibrada.',
    map: [
      '...hhhh...',
      '..hssssh..',
      '..hssssh..',
      '..hs..sh..',
      '...ssss...',
      '..tcccct..',
      '.ttcccctt.',
      '..cccccc..',
      '...cttc...',
      '...c..c...',
      '..cc..cc..',
      '..ct..tc..'
    ]
  },
  robe: {
    name: 'Toga',
    desc: 'Larga y ceremonial.',
    map: [
      '...hhhh...',
      '..hssssh..',
      '..hssssh..',
      '..hs..sh..',
      '...ssss...',
      '..tttttt..',
      '..tcccct..',
      '..cccccc..',
      '..cccccc..',
      '..ccttcc..',
      '..cccccc..',
      '.ttcccctt.'
    ]
  },
  shawl: {
    name: 'Manto',
    desc: 'Con hombros marcados.',
    map: [
      '...hhhh...',
      '..hssssh..',
      '..hssssh..',
      '..hs..sh..',
      '...ssss...',
      '.tttttttt.',
      '.ttcccctt.',
      '..tcccct..',
      '...cccc...',
      '...cttc...',
      '..cc..cc..',
      '..cc..cc..'
    ]
  },
  armor: {
    name: 'Armadura',
    desc: 'Más robusta y ornamentada.',
    map: [
      '...hhhh...',
      '..hhsshh..',
      '..hssssh..',
      '..hs..sh..',
      '...ssss...',
      '..tttttt..',
      '.ttcccctt.',
      '.ttcccctt.',
      '..tcccct..',
      '..tttttt..',
      '..tc..ct..',
      '..tt..tt..'
    ]
  },
  worker: {
    name: 'Delantal',
    desc: 'Práctica para trabajar.',
    map: [
      '...hhhh...',
      '..hssssh..',
      '..hssssh..',
      '..hs..sh..',
      '...ssss...',
      '..cccccc..',
      '..ctttcc..',
      '..cccccc..',
      '..tcccct..',
      '...c..c...',
      '..cc..cc..',
      '..ss..ss..'
    ]
  }
};

// ── Presets ─────────────────────────────────────────────────────────────────
export const CHARACTER_PRESETS = [
  { id:'scribe',   name:'Ninsun', title:'Escriba',          classId:'scribe',   outfit:'robe',   variant:{ build:'slim',   outfit:'robe',     hairStyle:'bun',       beard:'none',  accessory:'earrings' }, palette:{ skin:'#CFA07A', hair:'#2C1A0A', cloth:'#2E6FA3', trim:'#DAA520' } },
  { id:'scout',    name:'Kishar', title:'Explorador',       classId:'scout',    outfit:'shawl',  variant:{ build:'slim',   outfit:'tunic',    hairStyle:'short',     beard:'none',  accessory:'sash' },     palette:{ skin:'#C79063', hair:'#3D2510', cloth:'#4A7C3F', trim:'#C8A84B' } },
  { id:'builder',  name:'Urim',   title:'Maestro de obras', classId:'builder',  outfit:'worker', variant:{ build:'broad',  outfit:'worker',   hairStyle:'short',     beard:'short', accessory:'none' },     palette:{ skin:'#D2A178', hair:'#1A1208', cloth:'#A0522D', trim:'#E8D5A3' } },
  { id:'priest',   name:'Enhedu', title:'Sacerdote',        classId:'priest',   outfit:'robe',   variant:{ build:'tall',   outfit:'robe',     hairStyle:'headscarf', beard:'none',  accessory:'hat_cone' }, palette:{ skin:'#CFA07A', hair:'#3A2612', cloth:'#F5ECD7', trim:'#8B6914' } },
  { id:'merchant', name:'Tamar',  title:'Mercader',         classId:'merchant', outfit:'tunic',  variant:{ build:'stout',  outfit:'shawl',    hairStyle:'turban',    beard:'short', accessory:'earrings' }, palette:{ skin:'#C8956C', hair:'#2B1C12', cloth:'#D2691E', trim:'#C8A84B' } }
];

/**
 * Protagonista del MODO HISTORIA. Es fijo: el guion (`docs/GUION-NARRATIVO.md`)
 * describe a Adapa como cazador superviviente de Kidu-Lam, así que su aspecto
 * no se elige: piel curtida, pelo oscuro, sayal de lana y remates de cuero.
 */
export const PRESET_ADAPA = {
  id: 'adapa',
  name: 'Adapa',
  title: 'Cazador de Kidu-Lam',
  classId: 'scout',
  outfit: 'shawl',
  story: true,
  variant: { build: 'normal', outfit: 'shawl', hairStyle: 'diadem', beard: 'short', accessory: 'sash' },
  palette: { skin: '#C79063', hair: '#2C1A0A', cloth: '#8F7A4E', trim: '#A0522D' }
};

/**
 * Paleta de la GUARDIA DE PUERTA (control militar y aduanero). La armadura se
 * pinta encima con `drawSoldierKit`; aquí sólo van los colores de debajo (piel,
 * pelo, ropa): la túnica de lana y el sayal rojo bajo la coraza de bronce en
 * Mesopotamia, y el uniforme y la pelliza sobre el peto de acero en la URSS.
 */
export const GATE_GUARD_PALETTES = {
  mesopotamia: { skin: '#C79063', hair: '#2C1A0A', cloth: '#7A3A2A', trim: '#8E2B23' },
  urss: { skin: '#E0B48C', hair: '#3B2A1A', cloth: '#3E4A5A', trim: '#8E2B23' }
};

/** Paleta del guardia según la época (Mesopotamia por defecto). */
export function gateGuardPalette(epochId) {
  return (epochId === 'urss') ? GATE_GUARD_PALETTES.urss : GATE_GUARD_PALETTES.mesopotamia;
}

// ── Sprites detallados por época (24×24) ────────────────────────────────────
export const DETAILED_HUMANOID_SPRITE_URSS = {
  grid: 24,
  pixels: [
    [8,3,"#000000"],[9,3,"#000000"],[10,3,"#000000"],[11,3,"#000000"],[12,3,"#000000"],[13,3,"#000000"],[14,3,"#000000"],[15,3,"#000000"],
    [7,4,"#000000"],[8,4,"#98551B"],[9,4,"#98551B"],[10,4,"#98551B"],[11,4,"#98551B"],[12,4,"#98551B"],[13,4,"#98551B"],[14,4,"#98551B"],[15,4,"#98551B"],[16,4,"#000000"],
    [7,5,"#000000"],[8,5,"#B96B27"],[9,5,"#B96B27"],[10,5,"#B96B27"],[11,5,"#B96B27"],[12,5,"#B96B27"],[13,5,"#B96B27"],[14,5,"#B96B27"],[15,5,"#98551B"],[16,5,"#000000"],
    [6,6,"#000000"],[7,6,"#B96B27"],[8,6,"#B96B27"],[9,6,"#B96B27"],[10,6,"#B96B27"],[11,6,"#B96B27"],[12,6,"#B96B27"],[13,6,"#B96B27"],[14,6,"#B96B27"],[15,6,"#98551B"],[16,6,"#000000"],
    [6,7,"#000000"],[7,7,"#B96B27"],[8,7,"#B96B27"],[9,7,"#98551B"],[10,7,"#98551B"],[11,7,"#B96B27"],[12,7,"#B96B27"],[13,7,"#B96B27"],[14,7,"#B96B27"],[15,7,"#98551B"],[16,7,"#000000"],
    [6,8,"#000000"],[7,8,"#FFAC75"],[8,8,"#FFAC75"],[9,8,"#B96B27"],[10,8,"#B96B27"],[11,8,"#FFAC75"],[12,8,"#FFAC75"],[13,8,"#FFAC75"],[14,8,"#B96B27"],[15,8,"#98551B"],[16,8,"#000000"],
    [6,9,"#000000"],[7,9,"#FFAC75"],[8,9,"#FFAC75"],[9,9,"#FFAC75"],[10,9,"#FFAC75"],[11,9,"#FFAC75"],[12,9,"#FFAC75"],[13,9,"#FFAC75"],[14,9,"#FFAC75"],[15,9,"#98551B"],[16,9,"#000000"],
    [6,10,"#000000"],[7,10,"#FFAC75"],[8,10,"#FFAC75"],[9,10,"#FFAC75"],[10,10,"#FFAC75"],[11,10,"#FFAC75"],[12,10,"#FFAC75"],[13,10,"#FFAC75"],[14,10,"#FFAC75"],[15,10,"#FFAC75"],[16,10,"#000000"],
    [6,11,"#000000"],[7,11,"#FFAC75"],[8,11,"#000000"],[9,11,"#FFAC75"],[10,11,"#FFAC75"],[11,11,"#FFAC75"],[12,11,"#000000"],[13,11,"#FFAC75"],[14,11,"#FFAC75"],[15,11,"#FFAC75"],[16,11,"#000000"],
    [6,12,"#000000"],[7,12,"#FFAC75"],[8,12,"#FFAC75"],[9,12,"#FFAC75"],[10,12,"#98551B"],[11,12,"#98551B"],[12,12,"#FFAC75"],[13,12,"#FFAC75"],[14,12,"#FFAC75"],[15,12,"#FFAC75"],[16,12,"#000000"],
    [6,13,"#000000"],[7,13,"#FFAC75"],[8,13,"#FFAC75"],[9,13,"#98551B"],[10,13,"#000000"],[11,13,"#000000"],[12,13,"#98551B"],[13,13,"#FFAC75"],[14,13,"#FFAC75"],[15,13,"#FFAC75"],[16,13,"#000000"],
    [6,14,"#000000"],[7,14,"#FFAC75"],[8,14,"#FFAC75"],[9,14,"#FFAC75"],[10,14,"#FFAC75"],[11,14,"#FFAC75"],[12,14,"#FFAC75"],[13,14,"#FFAC75"],[14,14,"#FFAC75"],[15,14,"#FFAC75"],[16,14,"#000000"],
    [7,15,"#000000"],[8,15,"#000000"],[9,15,"#000000"],[10,15,"#000000"],[11,15,"#000000"],[12,15,"#000000"],[13,15,"#000000"],[14,15,"#000000"],[15,15,"#000000"],
    [7,16,"#4F772D"],[8,16,"#4F772D"],[9,16,"#FFFFFF"],[10,16,"#4F772D"],[11,16,"#4F772D"],[12,16,"#4F772D"],[13,16,"#D6E2E6"],[14,16,"#D6E2E6"],[15,16,"#000000"],
    [6,17,"#000000"],[7,17,"#4F772D"],[8,17,"#D6E2E6"],[9,17,"#4F772D"],[10,17,"#4F772D"],[11,17,"#4F772D"],[12,17,"#4F772D"],[13,17,"#9E2A2B"],[14,17,"#9E2A2B"],[15,17,"#D6E2E6"],[16,17,"#000000"],
    [6,18,"#000000"],[7,18,"#FFAC75"],[8,18,"#4F772D"],[9,18,"#4F772D"],[10,18,"#4F772D"],[11,18,"#4F772D"],[12,18,"#4F772D"],[13,18,"#9E2A2B"],[14,18,"#9E2A2B"],[15,18,"#7D838C"],[16,18,"#000000"],
    [6,19,"#000000"],[7,19,"#3A5A40"],[8,19,"#4F772D"],[9,19,"#4F772D"],[10,19,"#D6E2E6"],[11,19,"#4F772D"],[12,19,"#3A5A40"],[13,19,"#9E2A2B"],[14,19,"#9E2A2B"],[15,19,"#7D838C"],[16,19,"#000000"],
    [7,20,"#000000"],[8,20,"#836343"],[9,20,"#836343"],[10,20,"#D6E2E6"],[11,20,"#836343"],[12,20,"#836343"],[13,20,"#000000"],[14,20,"#000000"],[15,20,"#000000"],
    [8,21,"#000000"],[9,21,"#836343"],[10,21,"#836343"],[11,21,"#836343"],[12,21,"#836343"],[13,21,"#000000"],
    [8,22,"#000000"],[9,22,"#3D4045"],[11,22,"#3D4045"],[12,22,"#000000"],
    [8,23,"#000000"],[9,23,"#000000"],[11,23,"#000000"],[12,23,"#000000"]
  ]
};

// Sprite mesopotámico original (127 px) conservado como respaldo.
export const DETAILED_HUMANOID_SPRITE_MESOPOTAMIA_LEGACY = {
  grid: 24,
  pixels: [
    [11,0,"#111111"],[12,0,"#111111"],[10,1,"#111111"],[11,1,"#222222"],[12,1,"#222222"],[13,1,"#111111"],[10,2,"#222222"],[11,2,"#1A1A1A"],[12,2,"#1A1A1A"],[13,2,"#222222"],[14,2,"#222222"],[9,3,"#111111"],
    [10,3,"#222222"],[11,3,"#222222"],[12,3,"#1A1A1A"],[13,3,"#1A1A1A"],[14,3,"#222222"],
    [10,4,"#111111"],[11,4,"#1A1A1A"],[12,4,"#1A1A1A"],[13,4,"#1A1A1A"],[14,4,"#111111"],
    [11,6,"#B88A68"],[12,6,"#D9AE8C"],[13,6,"#000000"],[14,6,"#D9AE8C"],[11,7,"#D9AE8C"],[12,7,"#B88A68"],[13,7,"#D9AE8C"],[14,7,"#111111"],[11,8,"#B88A68"],[12,8,"#B88A68"],
    [10,9,"#C89D42"],[11,9,"#40E0D0"],[12,9,"#C89D42"],[13,9,"#7F1F24"],[14,9,"#C89D42"],[8,10,"#D9AE8C"],[9,10,"#D9AE8C"],[10,10,"#B88A68"],[11,10,"#24324F"],[12,10,"#1A253A"],[13,10,"#24324F"],[14,10,"#D9AE8C"],[15,10,"#D9AE8C"],
    [8,11,"#B88A68"],[9,11,"#D9AE8C"],[10,11,"#1A253A"],[11,11,"#24324F"],[12,11,"#24324F"],[13,11,"#1A253A"],[14,11,"#B88A68"],[15,11,"#B88A68"],[9,12,"#B88A68"],[10,12,"#1A253A"],[11,12,"#C89D42"],[12,12,"#C89D42"],[13,12,"#C89D42"],[14,12,"#24324F"],[15,12,"#D9AE8C"],
    [10,13,"#24324F"],[11,13,"#1A253A"],[12,13,"#C89D42"],[13,13,"#E0C06A"],[14,13,"#C89D42"],[9,14,"#1A253A"],[10,14,"#24324F"],[11,14,"#24324F"],[12,14,"#1A253A"],[13,14,"#24324F"],[14,14,"#24324F"],
    [9,15,"#D9AE8C"],[10,15,"#B88A68"],[11,15,"#24324F"],[12,15,"#1A253A"],[13,15,"#24324F"],[14,15,"#B88A68"],[15,15,"#D9AE8C"],[10,16,"#C89D42"],[11,16,"#E0C06A"],[12,16,"#C89D42"],[13,16,"#7F1F24"],[14,16,"#7F1F24"],[15,16,"#C89D42"],
    [10,17,"#C89D42"],[11,17,"#C89D42"],[12,17,"#7F1F24"],[13,17,"#7F1F24"],[14,17,"#7F1F24"],[15,17,"#C89D42"],[10,18,"#7F1F24"],[11,18,"#9B2A2D"],[12,18,"#7F1F24"],[13,18,"#9B2A2D"],[14,18,"#7F1F24"],[15,18,"#9B2A2D"],
    [10,19,"#7F1F24"],[11,19,"#7F1F24"],[12,19,"#7F1F24"],[13,19,"#7F1F24"],[14,19,"#7F1F24"],[15,19,"#7F1F24"],[10,20,"#C89D42"],[11,20,"#B48F3A"],[12,20,"#C89D42"],[13,20,"#B48F3A"],[14,20,"#C89D42"],[15,20,"#B48F3A"],
    [10,21,"#D9AE8C"],[11,21,"#B88A68"],[13,21,"#D9AE8C"],[14,21,"#B88A68"],[10,22,"#D9AE8C"],[11,22,"#8E6B4B"],[13,22,"#D9AE8C"],[14,22,"#8E6B4B"],[10,23,"#8E6B4B"],[11,23,"#8E6B4B"],[13,23,"#8E6B4B"],[14,23,"#8E6B4B"],
    [10,5,"#222222"],[11,5,"#D9AE8C"],[12,5,"#D9AE8C"],[13,5,"#1A1A1A"],[14,5,"#111111"],[10,6,"#D9AE8C"],[10,7,"#D9AE8C"]
  ]
};

export const DETAILED_HUMANOID_SPRITE_MESOPOTAMIA = {
  grid: 24,
  // Rediseño de mayor detalle y silueta estilizada (24×24): contorno nítido,
  // cabello rizado con diadema dorada y gema, dos ojos, collar ancho sumerio,
  // manto bordado cruzado, brazaletes de bronce, cinturón con hebilla y falda
  // kaunakes escalonada con flecos y sandalias de cuero.
  pixels: [
    [10,0,"#000000"],[11,0,"#000000"],[12,0,"#000000"],[13,0,"#000000"],
    [9,1,"#000000"],[10,1,"#1A1A1A"],[11,1,"#222222"],[12,1,"#222222"],[13,1,"#1A1A1A"],[14,1,"#000000"],
    [8,2,"#000000"],[9,2,"#1A1A1A"],[10,2,"#222222"],[11,2,"#222222"],[12,2,"#1A1A1A"],[13,2,"#111111"],[14,2,"#1A1A1A"],[15,2,"#000000"],
    [8,3,"#000000"],[9,3,"#B48F3A"],[10,3,"#C89D42"],[11,3,"#E0C06A"],[12,3,"#40E0D0"],[13,3,"#C89D42"],[14,3,"#C89D42"],[15,3,"#000000"],
    [8,4,"#000000"],[9,4,"#111111"],[10,4,"#222222"],[11,4,"#1A1A1A"],[12,4,"#111111"],[13,4,"#1A1A1A"],[14,4,"#111111"],[15,4,"#000000"],
    [8,5,"#000000"],[9,5,"#D9AE8C"],[10,5,"#000000"],[11,5,"#D9AE8C"],[12,5,"#000000"],[13,5,"#D9AE8C"],[14,5,"#111111"],[15,5,"#000000"],
    [8,6,"#000000"],[9,6,"#D9AE8C"],[10,6,"#D9AE8C"],[11,6,"#B88A68"],[12,6,"#D9AE8C"],[13,6,"#B88A68"],[14,6,"#111111"],[15,6,"#000000"],
    [9,7,"#000000"],[10,7,"#D9AE8C"],[11,7,"#D9AE8C"],[12,7,"#D9AE8C"],[13,7,"#D9AE8C"],[14,7,"#000000"],
    [9,8,"#000000"],[10,8,"#000000"],[11,8,"#B88A68"],[12,8,"#8E6B4B"],[13,8,"#000000"],[14,8,"#000000"],
    [7,9,"#000000"],[8,9,"#000000"],[9,9,"#B48F3A"],[10,9,"#C89D42"],[11,9,"#E0C06A"],[12,9,"#40E0D0"],[13,9,"#C89D42"],[14,9,"#B48F3A"],[15,9,"#000000"],[16,9,"#000000"],
    [6,10,"#000000"],[7,10,"#D9AE8C"],[8,10,"#B88A68"],[9,10,"#24324F"],[10,10,"#1A253A"],[11,10,"#C89D42"],[12,10,"#E0C06A"],[13,10,"#C89D42"],[14,10,"#24324F"],[15,10,"#B88A68"],[16,10,"#D9AE8C"],[17,10,"#000000"],
    [6,11,"#000000"],[7,11,"#D9AE8C"],[8,11,"#B88A68"],[9,11,"#24324F"],[10,11,"#E0C06A"],[11,11,"#C89D42"],[12,11,"#C89D42"],[13,11,"#24324F"],[14,11,"#24324F"],[15,11,"#B88A68"],[16,11,"#D9AE8C"],[17,11,"#000000"],
    [6,12,"#000000"],[7,12,"#C89D42"],[8,12,"#8E6B4B"],[9,12,"#24324F"],[10,12,"#1A253A"],[11,12,"#E0C06A"],[12,12,"#24324F"],[13,12,"#24324F"],[14,12,"#1A253A"],[15,12,"#8E6B4B"],[16,12,"#C89D42"],[17,12,"#000000"],
    [6,13,"#000000"],[7,13,"#D9AE8C"],[8,13,"#B88A68"],[9,13,"#000000"],[10,13,"#1A253A"],[11,13,"#24324F"],[12,13,"#24324F"],[13,13,"#1A253A"],[14,13,"#000000"],[15,13,"#B88A68"],[16,13,"#D9AE8C"],[17,13,"#000000"],
    [7,14,"#000000"],[8,14,"#7F1F24"],[9,14,"#C89D42"],[10,14,"#E0C06A"],[11,14,"#40E0D0"],[12,14,"#C89D42"],[13,14,"#E0C06A"],[14,14,"#C89D42"],[15,14,"#7F1F24"],[16,14,"#000000"],
    [7,15,"#000000"],[8,15,"#1A253A"],[9,15,"#7F1F24"],[10,15,"#9B2A2D"],[11,15,"#C89D42"],[12,15,"#C89D42"],[13,15,"#9B2A2D"],[14,15,"#7F1F24"],[15,15,"#1A253A"],[16,15,"#000000"],
    [7,16,"#000000"],[8,16,"#24324F"],[9,16,"#1A253A"],[10,16,"#C89D42"],[11,16,"#24324F"],[12,16,"#1A253A"],[13,16,"#24324F"],[14,16,"#C89D42"],[15,16,"#1A253A"],[16,16,"#000000"],
    [6,17,"#000000"],[7,17,"#1A253A"],[8,17,"#24324F"],[9,17,"#C89D42"],[10,17,"#E0C06A"],[11,17,"#24324F"],[12,17,"#1A253A"],[13,17,"#C89D42"],[14,17,"#B48F3A"],[15,17,"#24324F"],[16,17,"#1A253A"],[17,17,"#000000"],
    [6,18,"#000000"],[7,18,"#24324F"],[8,18,"#7F1F24"],[9,18,"#9B2A2D"],[10,18,"#7F1F24"],[11,18,"#9B2A2D"],[12,18,"#9B2A2D"],[13,18,"#7F1F24"],[14,18,"#9B2A2D"],[15,18,"#7F1F24"],[16,18,"#24324F"],[17,18,"#000000"],
    [6,19,"#000000"],[7,19,"#B48F3A"],[8,19,"#C89D42"],[9,19,"#E0C06A"],[10,19,"#C89D42"],[11,19,"#B48F3A"],[12,19,"#C89D42"],[13,19,"#B48F3A"],[14,19,"#E0C06A"],[15,19,"#C89D42"],[16,19,"#B48F3A"],[17,19,"#000000"],
    [7,20,"#000000"],[8,20,"#8E6B4B"],[9,20,"#7F1F24"],[10,20,"#8E6B4B"],[11,20,"#7F1F24"],[12,20,"#7F1F24"],[13,20,"#8E6B4B"],[14,20,"#7F1F24"],[15,20,"#8E6B4B"],[16,20,"#000000"],
    [8,21,"#000000"],[9,21,"#D9AE8C"],[10,21,"#B88A68"],[11,21,"#000000"],[12,21,"#000000"],[13,21,"#D9AE8C"],[14,21,"#B88A68"],[15,21,"#000000"],
    [8,22,"#000000"],[9,22,"#8E6B4B"],[10,22,"#D9AE8C"],[11,22,"#000000"],[12,22,"#000000"],[13,22,"#D9AE8C"],[14,22,"#8E6B4B"],[15,22,"#000000"],
    [7,23,"#000000"],[8,23,"#000000"],[9,23,"#8E6B4B"],[10,23,"#8E6B4B"],[11,23,"#000000"],[12,23,"#000000"],[13,23,"#8E6B4B"],[14,23,"#8E6B4B"],[15,23,"#000000"],[16,23,"#000000"]
  ]
};

export const USE_DETAILED_HUMANOID_SPRITE = true;

// ── Direcciones en 8 rumbos ──────────────────────────────────────────────────
export const DIR8_LIST = Object.freeze(['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']);

const _OCTANT_TO_DIR8 = Object.freeze({
  0: 'e', 1: 'se', 2: 's', 3: 'sw', 4: 'w', '-4': 'w', '-3': 'nw', '-2': 'n', '-1': 'ne'
});

/** Convierte un vector (dx, dy) en pantalla a una de las 8 direcciones ('n'..'nw'). */
export function vectorToDir8(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return null;
  const oct = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  return _OCTANT_TO_DIR8[oct] || 's';
}

/** Traduce una dirección de 8 rumbos a la clásica de 4 ('up'|'down'|'left'|'right'). */
export function dir8ToDir4(d8) {
  if (d8 === 'e' || d8 === 'ne' || d8 === 'se') return 'right';
  if (d8 === 'w' || d8 === 'nw' || d8 === 'sw') return 'left';
  if (d8 === 'n') return 'up';
  return 'down';
}

/** Resuelve un rumbo válido de 8 direcciones a partir de `dir8` o `dir4`. */
export function resolveDir8(dir8, dir4) {
  if (dir8 && DIR8_LIST.indexOf(dir8) >= 0) return dir8;
  if (dir4 === 'left') return 'w';
  if (dir4 === 'right') return 'e';
  if (dir4 === 'up') return 'n';
  return 's';
}

/**
 * Esculpe los píxeles de cabeza/rostro del sprite mesopotámico para las 8 direcciones:
 *   · n: espalda completa (cabello rizado y diadema alrededor)
 *   · ne/nw: espalda en 3/4 con destello lateral de mejilla hacia el rumbo
 *   · e/w: perfil limpio con un único ojo adelantado y cabello más profundo atrás
 *   · se/sw: 3/4 frontal clásico (el sprite base ya está concebido así)
 *   · s: frontal simétrico (dos ojos centrados y gema centrada)
 */
export function meso8DirPixelColor(rawColor, col, row, dir8) {
  if (row > 8) return rawColor;
  const cu = String(rawColor || '').toUpperCase();
  const faceRight = dir8 === 'e' || dir8 === 'ne' || dir8 === 'se';
  const faceLeft = dir8 === 'w' || dir8 === 'nw' || dir8 === 'sw';
  if (dir8 === 'n') {
    if (row >= 4 && row <= 7 && col >= 9 && col <= 14) {
      if (cu === '#D9AE8C') return '#1A1A1A';
      if (cu === '#B88A68') return '#222222';
      if (cu === '#8E6B4B' || cu === '#000000') return '#111111';
    }
    if (row === 8 && (cu === '#D9AE8C' || cu === '#B88A68')) return '#111111';
    return rawColor;
  }
  if (dir8 === 'ne' || dir8 === 'nw') {
    const keepSkin = (faceRight && col === 14 && (row === 5 || row === 6)) ||
                     (faceLeft && col === 9 && (row === 5 || row === 6));
    if (!keepSkin && row >= 4 && row <= 7 && col >= 9 && col <= 14) {
      if (cu === '#D9AE8C') return '#1A1A1A';
      if (cu === '#B88A68') return '#222222';
      if (cu === '#8E6B4B' || cu === '#000000') return '#111111';
    }
    return rawColor;
  }
  if (dir8 === 'e' || dir8 === 'w') {
    if (row === 5) {
      if (faceRight && col === 11) return '#D9AE8C';
      if (faceLeft && col === 12) return '#D9AE8C';
      if (faceRight && col === 13) return '#000000';
      if (faceLeft && col === 10) return '#000000';
    }
    if (row === 5 || row === 6) {
      if (faceRight && col === 9) return '#1A1A1A';
      if (faceLeft && col === 14) return '#1A1A1A';
    }
    return rawColor;
  }
  if (dir8 === 's') {
    if (row >= 4 && row <= 6 && col === 14 && cu === '#111111') {
      return row === 4 ? '#1A1A1A' : '#D9AE8C';
    }
    if (row === 5) {
      if (col === 10 || col === 13) return '#000000';
      if (col === 12) return '#D9AE8C';
    }
    if (row === 3) {
      if (col === 11) return '#40E0D0';
      if (col === 12) return '#E0C06A';
    }
  }
  return rawColor;
}

/** Sprite detallado que corresponde a una época (Mesopotamia por defecto). */
export function humanoidSpriteFor(epochId) {
  const key = epochId || 'mesopotamia';
  return key === 'urss' ? DETAILED_HUMANOID_SPRITE_URSS : DETAILED_HUMANOID_SPRITE_MESOPOTAMIA;
}

// ── GENERADOR MODULAR DE VARIANTES MESOPOTÁMICAS (24×24) ───────────────────
// Combina complexión (`build`), ropa (`outfit`), peinado (`hairStyle`), barba
// (`beard`) y accesorio (`accessory`) en más de 3.000 combinaciones distintas,
// manteniendo exactamente el mismo formato 24×24, las mismas claves de color,
// las 8 direcciones y las animaciones fluidas.
export const VARIANT_OPTIONS = Object.freeze({
  build: ['slim', 'normal', 'broad', 'stout', 'tall'],
  outfit: ['kaunakes', 'robe', 'tunic', 'shawl', 'worker', 'armor'],
  hairStyle: ['diadem', 'long', 'bun', 'short', 'turban', 'bald', 'headscarf'],
  beard: ['none', 'short', 'royal'],
  accessory: ['none', 'sash', 'cape', 'earrings', 'hat_cone']
});

const _VAR_SYM = {
  '#': '#000000', H: '#111111', h: '#1A1A1A', '^': '#222222',
  S: '#D9AE8C', s: '#B88A68', b: '#8E6B4B',
  C: '#24324F', c: '#1A253A',
  T: '#C89D42', '*': '#E0C06A', t: '#B48F3A',
  R: '#7F1F24', r: '#9B2A2D', G: '#40E0D0'
};

const _variantSpriteCache = new Map();

function _hashVariantSeed(str) {
  let h = 2166136261;
  const s = String(str || 'meso');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function characterVariantKey(spec) {
  if (!spec || typeof spec !== 'object') return 'default';
  return `${spec.build || 'normal'}|${spec.outfit || 'kaunakes'}|${spec.hairStyle || 'diadem'}|${spec.beard || 'none'}|${spec.accessory || 'none'}`;
}

/** Asigna de forma determinista una variante única según el id/nombre/oficio. */
export function resolveCharacterVariant(ent) {
  if (!ent) return { build: 'normal', outfit: 'kaunakes', hairStyle: 'diadem', beard: 'none', accessory: 'none' };
  if (ent.variant && typeof ent.variant === 'object' && ent.variant.outfit) return ent.variant;
  if (ent._variant && typeof ent._variant === 'object' && ent._variant.outfit) return ent._variant;
  const id = ent.id || ent.name || `${ent.col || 0}:${ent.row || 0}`;
  const preset = CHARACTER_PRESETS.find(p => p.id === ent.presetId || p.id === ent.classId || (ent.name && p.name === ent.name));
  if (preset && preset.variant) return preset.variant;
  if (ent.story || ent.id === 'adapa' || ent.name === 'Adapa') return PRESET_ADAPA.variant;
  const role = String(ent.role || ent.npcType || ent.classId || ent.title || '').toLowerCase();
  const h = _hashVariantSeed(id);
  const pick = (arr, shift) => arr[(h >>> shift) % arr.length];

  if (ent.armored || role.includes('guard') || role.includes('soldier')) {
    return {
      build: pick(['broad', 'normal', 'tall'], 0),
      outfit: 'armor',
      hairStyle: pick(['short', 'diadem', 'bald'], 3),
      beard: pick(['short', 'none', 'royal'], 6),
      accessory: pick(['cape', 'none', 'sash'], 9)
    };
  }
  if (role.includes('priest') || role.includes('sacerd')) {
    return {
      build: pick(['tall', 'slim', 'normal'], 0),
      outfit: 'robe',
      hairStyle: pick(['headscarf', 'bun', 'long', 'diadem'], 3),
      beard: pick(['none', 'royal', 'short'], 6),
      accessory: pick(['hat_cone', 'earrings', 'cape'], 9)
    };
  }
  if (role.includes('scribe') || role.includes('escrib')) {
    return {
      build: pick(['slim', 'tall', 'normal'], 0),
      outfit: 'robe',
      hairStyle: pick(['bun', 'diadem', 'short', 'long'], 3),
      beard: pick(['none', 'short'], 6),
      accessory: pick(['earrings', 'sash', 'none'], 9)
    };
  }
  if (role.includes('builder') || role.includes('smith') || role.includes('worker') || role.includes('potter') || role.includes('herrer') || role.includes('alfar')) {
    return {
      build: pick(['broad', 'stout', 'normal'], 0),
      outfit: 'worker',
      hairStyle: pick(['short', 'bald', 'headscarf', 'turban'], 3),
      beard: pick(['short', 'royal', 'none'], 6),
      accessory: pick(['none', 'sash', 'earrings'], 9)
    };
  }
  if (role.includes('merchant') || role.includes('mercad') || role.includes('trader')) {
    return {
      build: pick(['stout', 'normal', 'broad'], 0),
      outfit: pick(['shawl', 'robe'], 2),
      hairStyle: pick(['turban', 'diadem', 'short'], 4),
      beard: pick(['short', 'royal', 'none'], 6),
      accessory: pick(['earrings', 'cape', 'sash'], 9)
    };
  }
  if (role.includes('scout') || role.includes('hunter') || role.includes('cazad') || role.includes('fisher')) {
    return {
      build: pick(['slim', 'normal', 'tall'], 0),
      outfit: pick(['tunic', 'shawl'], 2),
      hairStyle: pick(['short', 'diadem', 'long'], 4),
      beard: pick(['none', 'short'], 6),
      accessory: pick(['sash', 'none', 'cape'], 9)
    };
  }
  return {
    build: pick(VARIANT_OPTIONS.build, 0),
    outfit: pick(['kaunakes', 'tunic', 'shawl', 'robe', 'worker'], 3),
    hairStyle: pick(VARIANT_OPTIONS.hairStyle, 6),
    beard: pick(['none', 'none', 'short', 'royal'], 9),
    accessory: pick(VARIANT_OPTIONS.accessory, 12)
  };
}

/** Construye (y cachea) un sprite 24×24 mesopotámico a partir de una variante. */
export function buildMesopotamiaVariant(spec) {
  const s = spec || {};
  const key = characterVariantKey(s);
  if (_variantSpriteCache.has(key)) return _variantSpriteCache.get(key);

  const build = s.build || 'normal';
  const outfit = s.outfit || 'kaunakes';
  const hairStyle = s.hairStyle || 'diadem';
  const beard = s.beard || 'none';
  const acc = s.accessory || 'none';

  const cell = new Map();
  const put = (x, y, ch) => { if (x >= 0 && x < 24 && y >= 0 && y < 24) cell.set(x + ',' + y, [x, y, ch]); };
  const rect = (x0, x1, y, list) => {
    for (let x = x0, i = 0; x <= x1; x++, i++) put(x, y, list[i % list.length]);
  };

  const torsoW = (build === 'broad' || build === 'stout') ? 1 : 0;
  const waistW = build === 'stout' ? 1 : 0;
  const skirtW = build === 'slim' ? -1 : ((build === 'broad' || build === 'stout') ? 1 : 0);
  const headDy = build === 'tall' ? -1 : 0;
  const yh = (r) => Math.max(0, r + headDy);

  // Cabeza y rostro base (misma convención 3/4 que V3 para `meso8DirPixelColor`)
  for (let x = 9; x <= 14; x++) { put(x, yh(5), 'S'); put(x, yh(6), 'S'); }
  put(11, yh(6), 's'); put(13, yh(6), 's');
  for (let x = 10; x <= 13; x++) put(x, yh(7), 'S');
  put(10, yh(5), '#'); put(12, yh(5), '#');
  put(11, yh(8), 's'); put(12, yh(8), 'b');
  if (build === 'tall') { put(11, 8, 'S'); put(12, 8, 's'); }

  // Peinado
  if (hairStyle === 'diadem') {
    rect(10, 13, yh(1), ['h', '^', '^', 'h']);
    rect(9, 14, yh(2), ['h', '^', '^', 'h', 'H', 'h']);
    rect(9, 14, yh(3), ['t', 'T', '*', 'G', 'T', 'T']);
    rect(9, 14, yh(4), ['H', '^', 'h', 'H', 'h', 'H']);
    put(14, yh(5), 'H'); put(14, yh(6), 'H');
  } else if (hairStyle === 'short') {
    rect(10, 13, yh(1), ['H', 'h', '^', 'H']);
    rect(9, 14, yh(2), ['H', 'h', '^', 'h', 'h', 'H']);
    rect(9, 14, yh(3), ['h', 'h', 'h', 'H', 'h', 'H']);
    rect(9, 14, yh(4), ['H', 'h', 'H', 'h', 'H', 'H']);
    put(14, yh(5), 'H');
  } else if (hairStyle === 'long') {
    rect(10, 13, yh(1), ['h', '^', '^', 'h']);
    rect(9, 14, yh(2), ['h', '^', 'h', '^', 'H', 'h']);
    rect(9, 14, yh(3), ['t', 'T', '*', 'T', 'T', 't']);
    rect(9, 14, yh(4), ['H', '^', 'h', 'H', 'h', 'H']);
    for (let rr = 5; rr <= 9; rr++) {
      put(8, yh(rr), 'h');
      put(rr < 8 ? 14 : 15, yh(rr), 'H');
    }
    put(15, yh(7), 'h'); put(15, yh(8), 'h'); put(15, yh(9), 'H');
  } else if (hairStyle === 'bun') {
    put(11, yh(0), 'h'); put(12, yh(0), '^');
    rect(10, 13, yh(1), ['H', 'h', '^', 'H']);
    rect(9, 14, yh(2), ['h', '^', 'h', '^', 'h', 'H']);
    rect(9, 14, yh(3), ['t', 'T', 'G', 'T', 'T', 't']);
    rect(9, 14, yh(4), ['H', 'h', 'H', 'h', 'h', 'H']);
    put(14, yh(5), 'H'); put(14, yh(6), 'H');
  } else if (hairStyle === 'turban') {
    rect(10, 13, yh(0), ['C', 'C', 'c', 'c']);
    rect(9, 14, yh(1), ['c', 'C', 'C', '*', 'C', 'c']);
    rect(8, 15, yh(2), ['c', 'C', 'T', 'G', 'T', 'C', 'C', 'c']);
    rect(8, 15, yh(3), ['C', 'c', 'C', 'T', 'C', 'c', 'C', 'c']);
    rect(9, 14, yh(4), ['T', 't', 'T', 't', 'T', 't']);
    put(14, yh(5), 'H');
  } else if (hairStyle === 'headscarf') {
    rect(10, 13, yh(1), ['R', 'r', 'r', 'R']);
    rect(9, 14, yh(2), ['R', 'r', '*', 'T', 'r', 'R']);
    rect(9, 14, yh(3), ['r', 'R', 'T', 'T', 'R', 'r']);
    rect(9, 14, yh(4), ['H', 'h', 'H', 'h', 'h', 'H']);
    for (let rr = 5; rr <= 9; rr++) {
      put(8, yh(rr), 'R');
      put(15, yh(rr), rr % 2 === 0 ? 'r' : 'R');
    }
  } else if (hairStyle === 'bald') {
    rect(10, 13, yh(2), ['s', 'S', 'S', 's']);
    rect(9, 14, yh(3), ['S', 'S', 'S', 'S', 's', 's']);
    rect(9, 14, yh(4), ['S', 'S', 'S', 'S', 'S', 's']);
    put(14, yh(5), 's');
  }

  if (acc === 'hat_cone') {
    put(11, yh(0), '*'); put(12, yh(0), 'T');
    rect(10, 13, yh(1), ['T', 'G', '*', 't']);
    rect(9, 14, yh(2), ['R', 'T', 'T', 'T', 't', 'R']);
    rect(9, 14, yh(3), ['t', 'R', 'r', 'r', 'R', 't']);
  }

  // Torso y brazos (filas 9..15)
  const armL = 7 - torsoW, armR = 16 + torsoW;
  const bodyL = 9 - torsoW, bodyR = 14 + torsoW;
  rect(bodyL, bodyR, 9, ['t', 'T', '*', 'G', 'T', 't']);
  for (const rr of [10, 11]) {
    put(armL, rr, 'S'); put(armL + 1, rr, 's');
    put(armR - 1, rr, 's'); put(armR, rr, 'S');
  }
  put(armL, 12, 'T'); put(armL + 1, 12, 'b');
  put(armR - 1, 12, 'b'); put(armR, 12, 'T');
  put(armL, 13, 'S'); put(armL + 1, 13, 's');
  put(armR - 1, 13, 's'); put(armR, 13, 'S');

  for (let rr = 10; rr <= 13; rr++) {
    const wl = rr === 13 ? 10 - waistW : bodyL;
    const wr = rr === 13 ? 13 + waistW : bodyR;
    if (outfit === 'kaunakes') {
      rect(wl, wr, rr, ['C', 'c', 'C', 'C', 'c']);
      if (rr === 10) { put(11, rr, 'T'); put(12, rr, '*'); put(13, rr, 'T'); }
      if (rr === 11) { put(10, rr, '*'); put(11, rr, 'T'); put(12, rr, 'T'); }
      if (rr === 12) put(11, rr, '*');
    } else if (outfit === 'robe') {
      rect(wl, wr, rr, ['C', 'C', 'c', 'C']);
      put(11, rr, 'T'); put(12, rr, rr % 2 === 0 ? '*' : 't');
    } else if (outfit === 'tunic') {
      rect(wl, wr, rr, ['C', 'c', 'C', 'C']);
      if (rr === 10) { put(11, rr, 't'); put(12, rr, 't'); }
    } else if (outfit === 'shawl') {
      rect(wl, wr, rr, ['C', 'R', 'r', 'C', 'c']);
      if (rr === 10 || rr === 11) put(10 + (rr - 10), rr, 'T');
      if (rr === 10) put(12, rr, 'G');
    } else if (outfit === 'worker') {
      rect(wl, wr, rr, ['C', 'c', 'C']);
      if (rr >= 11) { put(10, rr, 'R'); put(11, rr, 'r'); put(12, rr, 'R'); put(13, rr, 'r'); }
      if (rr === 10) { put(10, rr, 't'); put(13, rr, 't'); }
    } else if (outfit === 'armor') {
      rect(wl, wr, rr, ['T', 't', 'T', '*']);
      if (rr === 10 || rr === 11) { put(11, rr, 'R'); put(12, rr, 'r'); }
      if (rr === 12) { put(10, rr, 'b'); put(13, rr, 'b'); }
      put(armL, 10, 'T'); put(armL + 1, 10, 't');
      put(armR - 1, 10, 't'); put(armR, 10, 'T');
    }
  }

  if (acc === 'sash') {
    put(bodyL + 1, 10, 'R'); put(10, 11, 'r'); put(11, 12, 'R'); put(12, 13, 'G');
  }
  if (acc === 'cape') {
    for (let rr = 10; rr <= 17; rr++) {
      put(armL, rr, rr % 2 === 0 ? 'R' : 'r');
      put(armR, rr, rr % 2 === 0 ? 'R' : 'r');
    }
  }

  // Cinturón / faja (filas 14..15)
  const bl = 8 - waistW, br = 15 + waistW;
  rect(bl, br, 14, ['R', 'T', '*', 'G', 'T', 'T', 'R']);
  rect(bl, br, 15, ['c', 'R', 'r', 'T', 't', 'R', 'c']);

  // Falda / túnica inferior (filas 16..20)
  const sl1 = 8 - Math.max(0, skirtW), sr1 = 15 + Math.max(0, skirtW);
  const sl2 = 7 - skirtW, sr2 = 16 + skirtW;
  if (outfit === 'kaunakes') {
    rect(sl1, sr1, 16, ['C', 'c', 'T', 'C', 'c']);
    rect(sl2, sr2, 17, ['c', 'C', 'T', '*', 'C', 't']);
    rect(sl2, sr2, 18, ['C', 'R', 'r', 'R', 'r']);
    rect(sl2, sr2, 19, ['t', 'T', '*', 'T', 't']);
    rect(sl1, sr1, 20, ['b', 'R', 'b', 'R']);
  } else if (outfit === 'robe') {
    for (let rr = 16; rr <= 21; rr++) {
      const wa = rr >= 19 ? 1 : 0;
      rect(sl1 - wa, sr1 + wa, rr, ['C', 'c', 'C', 'C']);
      put(11, rr, 'T'); put(12, rr, rr >= 20 ? '*' : 't');
    }
    rect(sl1 - 1, sr1 + 1, 21, ['T', 't', '*', 'T']);
  } else if (outfit === 'tunic') {
    rect(sl1, sr1, 16, ['C', 'c', 'C', 'C']);
    rect(sl1, sr1, 17, ['C', 'c', 'C', 'c']);
    rect(sl1, sr1, 18, ['T', 't', 'T', 't']);
    for (const rr of [19, 20]) { put(9, rr, 'S'); put(10, rr, 's'); put(13, rr, 'S'); put(14, rr, 's'); }
  } else if (outfit === 'shawl') {
    rect(sl1, sr1, 16, ['R', 'r', 'C', 'c', 'C']);
    rect(sl2, sr2, 17, ['R', 'T', 'C', 'c', 'T', 'R']);
    rect(sl2, sr2, 18, ['C', 'c', 'R', 'r', 'C', 'c']);
    rect(sl2, sr2, 19, ['T', 't', '*', 'T', 't']);
    rect(sl1, sr1, 20, ['b', 'c', 'R', 'b']);
  } else if (outfit === 'worker') {
    rect(sl1, sr1, 16, ['C', 'R', 'r', 'R', 'r', 'C']);
    rect(sl1, sr1, 17, ['C', 'R', 't', 'R', 'r', 'C']);
    rect(sl1, sr1, 18, ['c', 'R', 'r', 'R', 'c']);
    rect(sl1, sr1, 19, ['b', 'b', 'C', 'c', 'b', 'b']);
    put(9, 20, 'S'); put(10, 20, 's'); put(13, 20, 'S'); put(14, 20, 's');
  } else if (outfit === 'armor') {
    rect(sl1, sr1, 16, ['T', 'b', 't', 'T', 'b']);
    rect(sl1, sr1, 17, ['b', 'T', 'R', 'T', 'b']);
    rect(sl1, sr1, 18, ['t', 'b', 'T', 'b', 't']);
    rect(sl1, sr1, 19, ['R', 'T', 'r', 'T', 'R']);
    put(9, 20, 'b'); put(10, 20, 'b'); put(13, 20, 'b'); put(14, 20, 'b');
  }

  // Piernas y sandalias (filas 21..23)
  if (outfit !== 'robe') {
    put(9, 21, 'S'); put(10, 21, 's'); put(13, 21, 'S'); put(14, 21, 's');
  }
  put(9, 22, 'b'); put(10, 22, 'S'); put(13, 22, 'S'); put(14, 22, 'b');
  put(8, 23, 'b'); put(9, 23, 'b'); put(10, 23, 'b');
  put(13, 23, 'b'); put(14, 23, 'b'); put(15, 23, 'b');

  // Barba y pendientes
  if (beard === 'short') {
    rect(10, 13, yh(7), ['H', 'h', 'h', 'H']);
    put(11, yh(8), 'H'); put(12, yh(8), 'h');
  } else if (beard === 'royal') {
    rect(10, 13, yh(7), ['h', 'H', '^', 'H']);
    rect(10, 13, yh(8), ['H', 'h', 'H', 'h']);
    rect(10, 13, 9, ['H', 'T', 't', 'H']);
    put(11, 10, 'H'); put(12, 10, 'H');
  }
  if (acc === 'earrings') {
    put(8, yh(6), '*'); put(15, yh(6), '*');
  }

  // Contorno negro automático nítido alrededor de la silueta
  const outline = [];
  for (const [x, y] of cell.values()) {
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx >= 0 && nx < 24 && ny >= 0 && ny < 24 && !cell.has(nx + ',' + ny)) {
        outline.push([nx, ny, '#']);
      }
    }
  }
  for (const [nx, ny, ch] of outline) put(nx, ny, ch);

  const pixels = [];
  for (const [x, y, ch] of cell.values()) {
    const hex = _VAR_SYM[ch];
    if (hex) pixels.push([x, y, hex]);
  }
  const sprite = { grid: 24, epoch: 'mesopotamia', variantKey: key, pixels };
  _variantSpriteCache.set(key, sprite);
  return sprite;
}

/** Devuelve el sprite correcto para una época y variante opcional. */
export function humanoidVariantSprite(variant, epochId) {
  const key = epochId || 'mesopotamia';
  if (key === 'urss') return DETAILED_HUMANOID_SPRITE_URSS;
  if (!variant || typeof variant !== 'object') return DETAILED_HUMANOID_SPRITE_MESOPOTAMIA;
  return buildMesopotamiaVariant(variant);
}

export function humanoidGridSize(epochId) {
  if (USE_DETAILED_HUMANOID_SPRITE) return humanoidSpriteFor(epochId).grid;
  const rowWidth = (CHARACTER_OUTFITS.tunic.map[0] || '').length || 10;
  return Math.max(rowWidth, CHARACTER_OUTFITS.tunic.map.length || 12);
}

export function humanoidHeadRows(epochId) {
  if (!USE_DETAILED_HUMANOID_SPRITE) return 4;
  return humanoidSpriteFor(epochId) === DETAILED_HUMANOID_SPRITE_URSS ? 15 : 16;
}

// ── Color ───────────────────────────────────────────────────────────────────
export function clampByte(v) { return Math.max(0, Math.min(255, Math.round(v))); }

export function shadeHexColor(hex, factor = 1) {
  try {
    const value = String(hex || '').replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(value)) return hex;
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    const toHex = (n) => clampByte(n).toString(16).padStart(2, '0');
    return `#${toHex(r * factor)}${toHex(g * factor)}${toHex(b * factor)}`.toUpperCase();
  } catch (e) {
    return hex;
  }
}

/**
 * Traduce un color «clave» del sprite detallado al color real del personaje.
 * El arte está pintado con tonos fijos; aquí se sustituyen por la piel, el pelo,
 * la tela y los remates de la paleta elegida (conservando luces y sombras).
 */
export function mapDetailedHumanoidColor(baseColor, palette, sprite) {
  const skin = (palette && palette.skin) || DEFAULT_PALETTE.skin;
  const hair = (palette && palette.hair) || DEFAULT_PALETTE.hair;
  const cloth = (palette && palette.cloth) || DEFAULT_PALETTE.cloth;
  const trim = (palette && palette.trim) || DEFAULT_PALETTE.trim;
  const color = String(baseColor || '').toUpperCase();
  if (sprite === DETAILED_HUMANOID_SPRITE_MESOPOTAMIA || (sprite && sprite.epoch === 'mesopotamia')) {
    if (color === '#D9AE8C') return skin;
    if (color === '#B88A68') return shadeHexColor(skin, 0.86);
    if (color === '#8E6B4B') return shadeHexColor(skin, 0.62);
    if (color === '#24324F') return cloth;
    if (color === '#1A253A') return shadeHexColor(cloth, 0.72);
    if (color === '#C89D42') return trim;
    if (color === '#E0C06A') return shadeHexColor(trim, 1.18);
    if (color === '#B48F3A') return shadeHexColor(trim, 0.86);
    if (color === '#7F1F24') return shadeHexColor(trim, 0.7);
    if (color === '#9B2A2D') return shadeHexColor(trim, 0.82);
    if (color === '#111111') return shadeHexColor(hair, 0.42);
    if (color === '#1A1A1A') return shadeHexColor(hair, 0.5);
    if (color === '#222222') return shadeHexColor(hair, 0.58);
    if (color === '#40E0D0') return shadeHexColor(trim, 1.35);
    return baseColor;
  }
  if (color === '#FFAC75') return skin;
  if (color === '#98551B') return shadeHexColor(hair, 0.86);
  if (color === '#B96B27') return shadeHexColor(hair, 1.04);
  if (color === '#4F772D') return cloth;
  if (color === '#3A5A40') return shadeHexColor(cloth, 0.72);
  if (color === '#D6E2E6') return shadeHexColor(cloth, 1.32);
  if (color === '#9E2A2B') return trim;
  return baseColor;
}

/**
 * Dibuja el personaje detallado (el del juego) en un contexto cualquiera.
 * Lo usa la VISTA PREVIA del menú para que se vea exactamente el sprite que
 * aparecerá al jugar.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{skin,hair,cloth,trim}} palette
 * @param {number} x  esquina izquierda (px de destino)
 * @param {number} y  esquina superior (px de destino)
 * @param {number} scale  px de pantalla por píxel de arte
 * @param {{epoch?:string, flip?:boolean}} [opts]  `flip` espeja el sprite (el de
 *        Mesopotamia está pintado al revés y el motor lo espeja al mirar al frente)
 */
export function drawHumanoid(ctx, palette, x, y, scale, opts) {
  const options = opts || {};
  const sprite = options.variant ? humanoidVariantSprite(options.variant, options.epoch) : humanoidSpriteFor(options.epoch);
  const grid = sprite.grid || 24;
  const s = Math.max(1, scale || 1);
  const dir8 = (options.dir8 || options.dir) ? resolveDir8(options.dir8, options.dir) : null;
  const artMirrored = (sprite === DETAILED_HUMANOID_SPRITE_MESOPOTAMIA || sprite.epoch === 'mesopotamia');
  const flip = (options.flip !== undefined)
    ? !!options.flip
    : (dir8 ? (artMirrored ? (dir8 === 'e' || dir8 === 'ne' || dir8 === 'se') : (dir8 === 'w' || dir8 === 'nw' || dir8 === 'sw')) : false);
  const pal = palette || DEFAULT_PALETTE;
  for (let i = 0; i < sprite.pixels.length; i++) {
    const p = sprite.pixels[i];
    if (!p || !p[2]) continue;
    const px = flip ? (grid - 1 - p[0]) : p[0];
    const baseCol = (artMirrored && dir8) ? meso8DirPixelColor(p[2], px, p[1], dir8) : p[2];
    ctx.fillStyle = mapDetailedHumanoidColor(baseCol, pal, sprite);
    ctx.fillRect(Math.round(x + px * s), Math.round(y + p[1] * s), s, s);
  }
}

// ── GUARDIA DE PUERTA (control de paso) ─────────────────────────────────────
// El sprite detallado es ÚNICO por época (24×24) y la ropa no cambia el dibujo,
// así que la armadura NO puede ser otra rejilla: se pinta ENCIMA, en las mismas
// coordenadas de arte, para que quede alineada con el personaje.
//
// La silueta se DEDUCE del propio sprite: se clasifican sus píxeles en piel,
// pelo y ropa, y la armadura sólo se pinta donde hay cuerpo (así el casco sigue
// la forma de la cabeza y el peto la del torso en las dos épocas).
const SPRITE_CLASSES = {
  mesopotamia: {
    skin: ['#D9AE8C', '#B88A68', '#8E6B4B'],
    hair: ['#111111', '#1A1A1A', '#222222'],
    cloth: ['#24324F', '#1A253A', '#7F1F24', '#9B2A2D']
  },
  urss: {
    skin: ['#FFAC75'],
    hair: ['#98551B', '#B96B27'],
    cloth: ['#4F772D', '#3A5A40', '#D6E2E6', '#9E2A2B', '#7D838C']
  }
};

// Material de la armadura por época: bronce con penacho (Mesopotamia) o acero
// con estrella y fusil (URSS).
const KIT_COLORS = {
  mesopotamia: { metal: '#C08A3E', dark: '#7C5522', accent: '#8E2B23', weapon: '#6B4A2A' },
  urss: { metal: '#8A93A0', dark: '#525A67', accent: '#8E2B23', weapon: '#2C2C2C' }
};

const _soldierKitCache = new Map();

/**
 * Píxeles de la armadura de un guardia, en coordenadas del sprite (24×24).
 * @param {string} [epochId] 'mesopotamia' (por defecto) o 'urss'
 * @returns {{x:number,y:number,color:string}[]}
 */
export function soldierKitPixels(epochId) {
  const epoch = (epochId === 'urss') ? 'urss' : 'mesopotamia';
  if (_soldierKitCache.has(epoch)) return _soldierKitCache.get(epoch);
  const sprite = humanoidSpriteFor(epoch);
  const cls = SPRITE_CLASSES[epoch];
  const pal = KIT_COLORS[epoch];
  const grid = sprite.grid || 24;
  const classMap = new Map();
  const head = { c0: Infinity, c1: -Infinity, r0: Infinity, r1: -Infinity };
  const body = { c0: Infinity, c1: -Infinity, r0: Infinity, r1: -Infinity };
  // Primera fila con PIEL = donde empieza la cara. El casco cubre justo lo de
  // arriba (pelo y frente) y deja la cara a la vista.
  let faceTop = Infinity;
  let hairTop = Infinity;
  const grow = (box, x, y) => {
    if (x < box.c0) box.c0 = x;
    if (x > box.c1) box.c1 = x;
    if (y < box.r0) box.r0 = y;
    if (y > box.r1) box.r1 = y;
  };
  const clsOf = (hex) => {
    const h = String(hex || '').toUpperCase();
    if (cls.skin.indexOf(h) >= 0) return 'skin';
    if (cls.hair.indexOf(h) >= 0) return 'hair';
    if (cls.cloth.indexOf(h) >= 0) return 'cloth';
    return null;
  };
  (sprite.pixels || []).forEach(p => {
    if (!p || !p[2]) return;
    const kind = clsOf(p[2]);
    classMap.set(p[0] + ',' + p[1], kind);
    if (kind === 'skin' || kind === 'hair') grow(head, p[0], p[1]);
    else if (kind === 'cloth') grow(body, p[0], p[1]);
    if (kind === 'skin' && p[1] < faceTop) faceTop = p[1];
    if (kind === 'hair' && p[1] < hairTop) hairTop = p[1];
  });

  const out = [];
  const push = (x, y, color) => {
    if (y < -2 || y > grid - 1 || x < 0 || x > grid - 1) return;
    out.push({ x, y, color });
  };

  // ── Casco: pelo y frente, con el borde justo encima de los ojos ────────────
  if (head.c1 >= head.c0) {
    const top = Number.isFinite(hairTop) ? hairTop : head.r0;
    const brow = Number.isFinite(faceTop) ? Math.max(top + 2, faceTop - 1) : (head.r0 + 3);
    for (let r = top; r <= brow; r++) {
      for (let c = head.c0; c <= head.c1; c++) {
        const k = classMap.get(c + ',' + r);
        if (k !== 'skin' && k !== 'hair') continue;
        push(c, r, (r === brow) ? pal.dark : pal.metal);
      }
    }
    // Guardas de las mejillas: dos filas por debajo del borde, sólo en los
    // laterales (el centro queda libre para la cara).
    for (let r = brow + 1; r <= brow + 2; r++) {
      [head.c0, head.c0 + 1, head.c1 - 1, head.c1].forEach(c => {
        if (classMap.get(c + ',' + r) !== 'skin') return;
        push(c, r, pal.dark);
      });
    }
    // Penacho / estrella del casco, sobre la frente
    const mid = Math.round((head.c0 + head.c1) / 2);
    [-1, 0, 1].forEach(dc => push(mid + dc, top - 1, pal.accent));
    push(mid, top - 2, pal.accent);
  }

  // ── Coraza: peto de metal sobre la ropa + hombreras + cinto ────────────────
  if (body.c1 >= body.c0) {
    const beltRow = Math.min(body.r1, body.r0 + 4);
    for (let r = body.r0; r <= beltRow; r++) {
      for (let c = body.c0; c <= body.c1; c++) {
        if (classMap.get(c + ',' + r) !== 'cloth') continue;
        push(c, r, (r === beltRow) ? pal.dark : pal.metal);
      }
    }
    for (const c of [body.c0 - 1, body.c1 + 1]) {
      for (let r = body.r0; r <= body.r0 + 1; r++) push(c, r, pal.dark);
    }
    const midB = Math.round((body.c0 + body.c1) / 2);
    push(midB, body.r0, pal.accent);
    push(midB, body.r0 + 1, pal.accent);
  }

  // ── Arma en ristre: lanza (Mesopotamia) o fusil (URSS) junto al cuerpo ─────
  const anchorRight = Math.max(body.c1, head.c1);
  const wx = Math.min(grid - 2, Math.max(anchorRight + 3, head.c0));
  const top = Math.max(1, Math.min(body.r0 || head.r1, grid - 8) - 2);
  for (let r = top + 2; r < grid; r++) push(wx, r, pal.weapon);
  push(wx, top, pal.metal);
  push(wx, top + 1, pal.metal);

  const kit = Object.freeze(out);
  _soldierKitCache.set(epoch, kit);
  return kit;
}

/**
 * Dibuja la armadura del guardia ENCIMA del personaje (mismo origen y escala que
 * `drawHumanoid`, así que se alinea píxel a píxel con el sprite del jugador).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x  esquina izquierda (px de destino)
 * @param {number} y  esquina superior (px de destino)
 * @param {number} scale  px de pantalla por píxel de arte
 * @param {{epoch?:string, dir?:string, flip?:boolean, anim?:{bob?:number}}} [opts]
 */
export function drawSoldierKit(ctx, x, y, scale, opts) {
  const options = opts || {};
  const epoch = (options.epoch === 'urss') ? 'urss' : 'mesopotamia';
  const pixels = soldierKitPixels(epoch);
  const sprite = humanoidSpriteFor(epoch);
  const grid = sprite.grid || 24;
  const s = Math.max(1, scale || 1);
  const dir = options.dir || 'down';
  const dir8 = resolveDir8(options.dir8, dir);
  const artMirrored = (sprite === DETAILED_HUMANOID_SPRITE_MESOPOTAMIA);
  const faceRight = dir8 === 'e' || dir8 === 'ne' || dir8 === 'se';
  const faceLeft = dir8 === 'w' || dir8 === 'nw' || dir8 === 'sw';
  const flip = (options.flip !== undefined)
    ? !!options.flip
    : (artMirrored ? faceRight : faceLeft);
  const bob = (options.anim && options.anim.bob) || 0;
  const lean = (options.anim && options.anim.lean) || 0;
  for (let i = 0; i < pixels.length; i++) {
    const p = pixels[i];
    const px = flip ? (grid - 1 - p.x) : p.x;
    const dx = p.y < 16 ? lean * 0.6 : 0;
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(x + (px + dx) * s), Math.round(y + (p.y + bob) * s), Math.max(1, Math.ceil(s)), Math.max(1, Math.ceil(s)));
  }
}

/** Devuelve el color de un token de las rejillas de ropa (túnica, toga…). */
export function outfitTokenColor(token, palette) {
  const pal = palette || DEFAULT_PALETTE;
  if (token === 'h') return pal.hair;
  if (token === 's') return pal.skin;
  if (token === 'c') return pal.cloth;
  if (token === 't') return pal.trim;
  return null;
}
