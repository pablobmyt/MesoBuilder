const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const views = JSON.parse(fs.readFileSync(path.join(root, 'data', 'entity-views.json'), 'utf8')).entidades;
const jet = views.soviet_fighter_jet;
assert.equal(jet.sistema, 'nuevo');
assert.equal(jet.hoja, 'data/sheets/soviet_fighter_jet.png');
assert.ok(fs.existsSync(path.join(root, jet.hoja)));
assert.equal(Object.keys(jet.animaciones).length, 24);
assert.equal(Object.keys(views.longhouse.animaciones).length, 0);

const source = fs.readFileSync(path.join(root, 'engine', 'game-engine.js'), 'utf8');
const start = source.indexOf('const _animEntidades = {');
const endMarker = 'window._mesoAnimEntidades = _animEntidades;';
const end = source.indexOf(endMarker, start);
assert.ok(start >= 0 && end > start, 'No se encontró el animador de entidades');
const image = {};
const context = {
  window: { ENTITY_PIXEL_LIBRARY: {} },
  _hojasCache: new Map([[jet.hoja, { img: image }]]),
  _vistasRegistradas: []
};
vm.runInNewContext(source.slice(start, end + endMarker.length), context);
const animator = context.window._mesoAnimEntidades;
animator.indexar('soviet_fighter_jet', jet);

const directions = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
for (let i = 0; i < directions.length; i++) {
  const angle = i * Math.PI / 4 - Math.PI / 2;
  for (const action of ['parado', 'despegar', 'volar']) {
    const first = animator.arteCaza(angle, action, 0);
    const next = animator.arteCaza(angle, action, action === 'parado' ? 250 : 100);
    assert.ok(first && next && first !== next, `${action}_${directions[i]} no avanza`);
    assert.ok(first.startsWith(`anim|jet|${directions[i]}|${action}_`));
    assert.equal(context.window.ENTITY_PIXEL_LIBRARY[first].sourceImage.image, image);
  }
}
assert.equal(animator.arteCaza(0, 'despegar', 300), animator.arteCaza(0, 'despegar', 5000));
assert.equal(animator.arteCaza(0, 'inexistente', 0), null);
console.log('Animaciones del caza: 24 clips y ocho direcciones verificadas.');
