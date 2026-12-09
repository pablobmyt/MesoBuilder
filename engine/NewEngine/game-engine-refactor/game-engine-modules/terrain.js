// Extraido automaticamente: revisar antes de integrar.
export function terrainCacheMatches(cache, view, cols, rows) {
  return !!cache &&
    cache._terrainView === view &&
    cache._terrainCols === cols &&
    cache._terrainRows === rows &&
    cache.width === cache._terrainWidth &&
    cache.height === cache._terrainHeight &&
    cache.width > 1 && cache.height > 1 &&
    (view !== 'iso' || !!cache._isoOffset);
}

export function terrainChunkKey(chunkCol, chunkRow) {
  return chunkCol + ',' + chunkRow;
}

export function getBiomeFillColor(biome) {
  const isUrss = (window._currentEpoch || 'mesopotamia') === 'urss';
  if (biome === 'oasis_water') return '#4D91A8';
  if (biome === 'oasis') return '#5D9A64';
  if (biome === 'deep_desert') return '#B8AA7B';
  if (biome === 'badlands') return '#62564E';
  if (isUrss) {
    if (biome === 'water')    return '#4F6B87';
    if (biome === 'riparian') return '#5E8A5F';
    if (biome === 'marsh')    return '#4F7A63';
    if (biome === 'alluvial') return '#7FA06F';
    if (biome === 'saline')   return '#C7CEC4';
    if (biome === 'steppe')   return '#6E8A62';
    if (biome === 'hills')    return '#647C62';
    if (biome === 'forest')   return '#3F6844';
    if (biome === 'grass')    return '#78A06E';
    if (biome === 'road')           return '#7F867D';
    if (biome === 'concrete_road')  return '#8B8F97';
    if (biome === 'canal_road')     return '#8D958B'; // logistics corridor in URSS epoch
    return '#739070';
  }
  if (biome === 'water') return '#2A72C3';
  if (biome === 'oasis_water') return '#318FB3';
  if (biome === 'deep_desert') return '#DCC07F';
  if (biome === 'badlands') return '#785A45';
  if (biome === 'oasis') return '#4F9B58';
  if (biome === 'riparian')    return '#5A8C38';
  if (biome === 'marsh')       return '#3A6B52';
  if (biome === 'alluvial')    return '#D1A86A';
  if (biome === 'saline')      return '#E8D8B8';
  if (biome === 'steppe')      return '#C8A055';
  if (biome === 'hills')       return '#B09060';
  if (biome === 'forest')      return '#4A8A3A';
  if (biome === 'grass')       return '#7AAA60';
  if (biome === 'road')        return '#9E8B6B';
  if (biome === 'concrete_road') return '#8B8F97';
  if (biome === 'canal_road')  return '#C4B080'; // logistics corridor: sandy road
  return '#C4A878';
}

export function biomeEdgeKind(b) {
  if (!b) return 'none';
  if (b === 'water' || b === 'deep_water' || b === 'oasis_water') return 'water';
  if (b === 'grass') return 'grass';
  if (b === 'riparian') return 'riparian';
  if (b === 'forest') return 'forest';
  if (b === 'marsh') return 'marsh';
  if (b === 'hills') return 'hills';
  if (b === 'road' || b === 'concrete_road' || b === 'canal_road') return 'road';
  if (b === 'alluvial') return 'alluvial';
  if (b === 'steppe') return 'steppe';
  if (b === 'saline') return 'saline';
  if (b === 'oasis') return 'grass';
  if (b === 'deep_desert') return 'steppe';
  if (b === 'badlands') return 'hills';
  return 'sand';
}

export function terrainBlendWarp(worldCol, worldRow, seed) {
  const phase = seed % 6283 / 1000;
  return [
    Math.sin(worldCol * 0.37 + worldRow * 0.21 + phase) * 0.48
      + Math.sin(worldRow * 0.83 - worldCol * 0.09 + phase * 1.7) * 0.19
      + Math.sin(worldCol * 0.13 + worldRow * 0.61 - phase * 0.8) * 0.08,
    Math.cos(worldRow * 0.31 - worldCol * 0.19 + phase * 1.3) * 0.46
      + Math.sin(worldCol * 0.71 + worldRow * 0.07 - phase) * 0.18
      + Math.cos(worldRow * 0.57 + worldCol * 0.11 + phase * 0.6) * 0.1
  ];
}

export function getWorldMapBuildingColor(type) {
  if (!type) return '#E8D5A3';
  if (type === 'soviet_block') return '#B7BDC8';
  if (type === 'party_hq') return '#CC5454';
  if (type === 'collective_farm') return '#7D9B5A';
  if (type === 'farm_plot') return '#7FB24A';
  if (type === 'factory') return '#8D939E';
  if (type === 'state_warehouse') return '#A58A6B';
  if (type === 'steel_foundry') return '#9EA3AD';
  if (type === 'concrete_road') return '#8B8F97';
  if (type.includes('house') || type.includes('villa') || type === 'longhouse' || type === 'hut') return '#F4E1A1';
  if (type === 'farm') return '#7FB24A';
  if (type === 'temple') return '#F5ECD7';
  if (type === 'market') return '#D97A32';
  if (type === 'granary') return '#DAB24A';
  if (type === 'ziggurat') return '#EAD9B8';
  if (type === 'tower') return '#B7B7B7';
  if (type === 'road') return '#9E8A6A';
  return '#E8D5A3';
}

export function drawWorldMapPlaceIcon(drawCtx, x, y, kind, size) {
  const colors = {
    capital: '#FFD27A', village: '#E8D5A3', temple: '#F6E8C8',
    ziggurat: '#FFD27A', observatory: '#8FD0E8', market: '#F2A75B',
    granary: '#E9C45D', objective: '#FFD27A', military_base: '#E57373',
    trading_post: '#8FD0E8', origin: '#9CD67A', party_hq: '#E57373',
    factory: '#B7BDC8', steel_foundry: '#B7BDC8', oasis: '#55C99A',
    deep_desert: '#E6C97A', badlands: '#B77758'
  };
  const glyphs = {
    capital: 'C', village: 'V', temple: 'T', ziggurat: 'Z',
    observatory: 'O', market: 'M', granary: 'G', objective: '!',
    military_base: 'B', trading_post: '$', origin: 'H',
    party_hq: 'P', factory: 'F', steel_foundry: 'F',
    oasis: 'O', deep_desert: 'D', badlands: 'R'
  };
  const color = colors[kind] || '#D9E1E8';
  drawCtx.save();
  drawCtx.fillStyle = 'rgba(7,12,18,0.92)';
  drawCtx.beginPath();
  drawCtx.arc(x, y, size + 2, 0, Math.PI * 2);
  drawCtx.fill();
  drawCtx.fillStyle = color;
  drawCtx.beginPath();
  drawCtx.arc(x, y, size, 0, Math.PI * 2);
  drawCtx.fill();
  drawCtx.fillStyle = '#17202A';
  drawCtx.font = `700 ${Math.max(8, size + 2)}px system-ui, sans-serif`;
  drawCtx.textAlign = 'center';
  drawCtx.textBaseline = 'middle';
  drawCtx.fillText(glyphs[kind] || '•', x, y + 0.5);
  drawCtx.restore();
}
