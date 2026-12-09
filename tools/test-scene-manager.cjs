const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'engine', 'scene-manager.js'), 'utf8');
const window = {};
vm.runInNewContext(source, { window, WeakMap, Set, Number, Math, Object, Array });

const manager = window.SceneManager;
const entities = [
  { id: 'old', x: 2, y: 3 },
  { id: 'stable', x: 4, y: 5 }
];
manager.ensureBuilt(entities);
const oldEntity = entities[0];
entities[0] = { id: 'replacement', x: 2, y: 3 };
manager.ensureBuilt(entities);

const found = manager.queryRect(0, 0, 10, 10);
assert.ok(found.includes(entities[0]), 'the replacement should be indexed');
assert.ok(!found.includes(oldEntity), 'the replaced entity must not remain indexed');
console.log('SceneManager: replacing an entity at constant list length rebuilds its index.');
