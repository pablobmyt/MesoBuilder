import assert from 'node:assert/strict';
import { createSettlementPlanner, findRuralFarmSite, SPECIAL_LIMITS } from '../engine/game-engine-settlement-utils.js';

const sizes = {
  house_small: [2, 2], house: [2, 2], hut: [2, 2], reed_hut: [2, 2],
  house_garden: [3, 3], mesopotamian_house: [3, 3],
  mesopotamian_villa_detailed: [3, 3], temple: [2, 2], mesopotamian_baths: [3, 2],
  pottery: [2, 2], market: [4, 3], granary: [3, 3], longhouse: [5, 2],
  well: [1, 1], tower: [1, 1], soviet_block: [3, 3], soviet_superblock: [5, 5],
  party_hq: [5, 5], state_clinic: [3, 2], state_warehouse: [3, 3], factory: [5, 4]
};
const planner = createSettlementPlanner({
  COLS: 300, ROWS: 300,
  getBuildingSize(type) {
    assert.ok(sizes[type], `Falta la huella de ${type}`);
    return { w: sizes[type][0], h: sizes[type][1] };
  }
});
const overlaps = (a, b) => a.c < b.c + b.w && a.c + a.w > b.c && a.r < b.r + b.h && a.r + a.h > b.r;

for (const epoch of ['mesopotamia', 'urss']) {
  for (const type of ['capital', 'village', 'military_base', 'trading_post']) {
    for (let seed = 1; seed <= 100; seed++) {
      const options = { type, epoch, seed, cx: 150, cy: 150 };
      const plan = planner.planSettlement(options);
      assert.deepEqual(plan, planner.planSettlement(options), 'El plano debe ser determinista');
      const counts = {};
      for (const b of plan.buildings) {
        counts[b.type] = (counts[b.type] || 0) + 1;
        assert.ok(!['farm', 'collective_farm', 'farm_plot'].includes(b.type), 'La agricultura no pertenece a una manzana');
        assert.ok(!plan.streets.some(s => overlaps(b, s)), `${b.type} pisa una calle`);
      }
      for (const [building, limit] of Object.entries(SPECIAL_LIMITS)) {
        assert.ok((counts[building] || 0) <= limit, `${type}: demasiados ${building}`);
      }
      if (type === 'capital' || type === 'village') {
        assert.ok(plan.plaza, `${type}: falta la plaza ceremonial`);
        assert.ok(plan.plaza.centerC >= plan.plaza.c && plan.plaza.centerC < plan.plaza.c + plan.plaza.w);
        assert.ok(plan.plaza.centerR >= plan.plaza.r && plan.plaza.centerR < plan.plaza.r + plan.plaza.h);
        assert.ok(!plan.buildings.some(b => overlaps(b, plan.plaza)), `${type}: un edificio ocupa la plaza`);
      } else {
        assert.equal(plan.plaza, null);
      }
      for (let i = 0; i < plan.buildings.length; i++) {
        for (let j = i + 1; j < plan.buildings.length; j++) {
          assert.ok(!overlaps(plan.buildings[i], plan.buildings[j]), 'Edificios solapados');
        }
      }
      if (type === 'capital' && epoch === 'mesopotamia') {
        for (const service of ['mesopotamian_baths', 'pottery', 'market']) assert.equal(counts[service], 1);
      }
      if (type === 'capital' && epoch === 'urss') {
        for (const service of ['state_clinic', 'factory']) assert.equal(counts[service], 1);
      }
      if (type === 'trading_post' && epoch === 'mesopotamia') assert.equal(counts.market, 1);
      if (type === 'trading_post' && epoch === 'urss') assert.ok(counts.state_warehouse >= 1);
    }
  }
}

const extent = { minC: 40, maxC: 60, minR: 40, maxR: 60 };
for (const size of [{ w: 2, h: 2 }, { w: 3, h: 2 }]) {
  const site = findRuralFarmSite(extent, size, 120, 120, () => true);
  assert.ok(site);
  assert.equal(site.field.w * site.field.h, 42);
  assert.ok(!overlaps(site.farm, site.field));
  assert.ok(site.bounds.c + site.bounds.w - 1 <= extent.minC - 6 ||
    site.bounds.c >= extent.maxC + 6 || site.bounds.r + site.bounds.h - 1 <= extent.minR - 6 ||
    site.bounds.r >= extent.maxR + 6);
  const blocked = findRuralFarmSite(extent, size, 120, 120, (c, r, w, h) => !overlaps({ c, r, w, h }, site.bounds));
  assert.ok(blocked);
  assert.ok(!overlaps(blocked.bounds, site.bounds));
  assert.equal(findRuralFarmSite(extent, size, 120, 120, () => false), null);
}
assert.equal(findRuralFarmSite({ minC: 0, maxC: 19, minR: 0, maxR: 19 }, { w: 2, h: 2 }, 20, 20, () => true), null);
console.log('Planos y emplazamientos rurales: 800 combinaciones verificadas.');
