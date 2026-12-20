import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { seedRecipes } from '../js/seed.js';

const r = seedRecipes()[0]; // Pain de campagne
const total = (ctx) => E.durations(r.steps, ctx).reduce((a, b) => a + b, 0);
const idx = (role) => r.steps.findIndex((s) => s.role === role);
const reset = () => E.applyMethod({});

test('température de référence et écart de doublement changent les durées', () => {
  reset();
  const base = E.durations(r.steps, { kitchenTemp: 22 })[idx('bulk')];
  E.applyMethod({ referenceTemp: 20 });
  assert.ok(E.durations(r.steps, { kitchenTemp: 22 })[idx('bulk')] < base);
  E.applyMethod({ degreesPerDoubling: 4 });
  assert.ok(E.durations(r.steps, { kitchenTemp: 22 })[idx('bulk')] > base);
  reset();
});

test('température du frigo : seules les étapes au frigo changent', () => {
  reset();
  const proof = r.steps.findIndex((s) => s.cold);
  const d0 = E.durations(r.steps, { kitchenTemp: 22 });
  E.applyMethod({ fridgeTemp: 3 });
  const d1 = E.durations(r.steps, { kitchenTemp: 22 });
  assert.ok(d1[proof] > d0[proof]);
  d0.forEach((v, i) => { if (i !== proof) assert.equal(d1[i], v); });
  const plan = E.planForward(r.steps, Date.now(), { kitchenTemp: 22 });
  assert.match(plan.steps[proof].title, /3 °C/);
  reset();
});

test('table du pic, levain dur et farines changent le levain', () => {
  reset();
  const i = { ...E.defaultInput(), waterTemp: 24, flourTemp: 24, roomTemp: 24 };
  assert.equal(Math.round(E.peakHours(i) * 10) / 10, 6);
  E.applyMethod({ peak: { r122: 8 } });
  assert.equal(Math.round(E.peakHours(i) * 10) / 10, 8);
  E.applyMethod({ flours: { t80: 0.5 } });
  assert.equal(Math.round(E.peakHours(i) * 10) / 10, 3);
  const stiff = { ...i, ratio: { ...E.RATIOS.stiff112 } };
  E.applyMethod({});
  const s0 = E.peakHours(stiff);
  E.applyMethod({ stiffSlowdown: 2 });
  assert.ok(E.peakHours(stiff) > s0);
  reset();
});

test('marge autour du pic utilisée par « pas la nuit »', () => {
  reset();
  E.applyMethod({ feedBefore: 0, feedAfter: 0 });
  assert.equal(E.FEED_WINDOW.before, 0);
  const quiet = { start: 1380, end: 420 };
  const p = E.planForward(r.steps, new Date(2026, 11, 19, 9).getTime(), { kitchenTemp: 22, quiet });
  assert.ok(!p.steps[idx('feed')].adjusted);
  reset();
});

test('température de l’eau et repères de pH', () => {
  reset();
  assert.equal(E.doughBase(), 68);
  assert.equal(E.waterTemp(22), 24);
  E.applyMethod({ withLevain: true });
  assert.equal(E.waterTemp(22), 24 * 4 - 4 - 66);
  E.applyMethod({ ph: { lev: [3.5, 4] } });
  assert.equal(E.phStatus('lev', 4.1), 'high');
  assert.equal(E.phStatus('lev', 3.9), 'ok');
  assert.equal(E.phStatus('bulk', 4.5), 'low');
  reset();
});

test('planning complet sensible à la méthode', () => {
  reset();
  const t0 = new Date(2026, 11, 19, 9).getTime();
  const a = E.planForward(r.steps, t0, { kitchenTemp: 22 });
  E.applyMethod({ referenceTemp: 26, fridgeTemp: 4 });
  const b = E.planForward(r.steps, t0, { kitchenTemp: 22 });
  assert.notEqual(a.end, b.end);
  reset();
});

test('planification Direct / J+1 et paliers de cuisson', () => {
  reset();
  const rec = { ...seedRecipes()[0] };
  rec.proof = E.proofSettings(rec);
  rec.bakeSteps = [{ temp: 250, minutes: 20, note: 'Couvert' }, { temp: 230, minutes: 25, note: '' }, { temp: 200, minutes: 10, note: '' }];
  const j1 = E.recipeSteps(rec, 'j1'), di = E.recipeSteps(rec, 'direct');
  const k = E.proofIndex(rec.steps);
  assert.ok(j1[k].cold && !j1[k].temperatureSensitive && /frigo/.test(j1[k].title));
  assert.ok(!di[k].cold && di[k].temperatureSensitive && !/frigo/.test(di[k].title));
  assert.ok(di[k].minutes < j1[k].minutes);
  const tj = E.planForward(j1, 0, { kitchenTemp: 22 }), td = E.planForward(di, 0, { kitchenTemp: 22 });
  assert.ok(td.end < tj.end);
  const bake = j1.find((s) => s.role === 'bake'), pre = j1.find((s) => s.role === 'preheat');
  assert.equal(bake.minutes, 55);
  assert.match(bake.detail, /20 min à 250 °C \(couvert\), puis 25 min à 230 °C/);
  assert.match(pre.detail, /^250 °C/);
  // une recette « directe » peut passer en J+1
  const t = { ...seedRecipes()[1] }; t.proof = E.proofSettings(t);
  assert.equal(E.defaultSchedule(t), 'direct');
  assert.ok(E.recipeSteps(t, 'j1')[E.proofIndex(t.steps)].cold);
});
