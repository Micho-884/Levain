// Tests du moteur : `node --test tests/`
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { seedRecipes } from '../js/seed.js';

process.env.TZ = 'Europe/Paris';
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

test('pic à 6 h pour 1:2:2 à 24 °C', () => {
  const i = { ...E.defaultInput(), waterTemp: 24, flourTemp: 24, roomTemp: 24 };
  near(E.peakHours(i), 6);
});

test('température : ×2 tous les 8 °C', () => {
  const cold = { ...E.defaultInput(), waterTemp: 18, flourTemp: 18, roomTemp: 18 };
  const warm = { ...E.defaultInput(), waterTemp: 28, flourTemp: 28, roomTemp: 28 };
  near(E.peakHours(cold) / E.peakHours(warm), Math.pow(2, 10 / 8));
});

test('dilution, consistance, seigle', () => {
  const a = { ...E.defaultInput(), ratio: E.RATIOS.r111 };
  const b = { ...E.defaultInput(), ratio: E.RATIOS.r155 };
  assert.ok(E.peakHours(a) < E.peakHours(b));
  const stiff = { ...E.defaultInput(), ratio: E.RATIOS.stiff112 };
  assert.ok(E.isStiff(stiff));
  assert.ok(E.peakRise(stiff) < E.peakRise(E.defaultInput()));
  const rye = { ...E.defaultInput(), blend: [{ kind: 'seigle', share: 1 }] };
  near(E.peakRise(rye), 1 + 1.4 * 0.85);
  assert.ok(E.peakHours(rye) < E.peakHours(E.defaultInput()));
});

test('forme de la courbe', () => {
  const i = E.defaultInput();
  const p = E.peakHours(i);
  near(E.rise(0, i), 1);
  near(E.rise(p, i), E.peakRise(i));
  assert.ok(E.rise(p * 1.6, i) < E.peakRise(i));
  const pts = E.curve(i, p).map((x) => x[1]);
  assert.deepEqual(pts, [...pts].sort((a, b) => a - b));
});

test('calibration', () => {
  near(E.calibrationFrom([[6, 7.2], [6, 6.6], [6, 30]]), 1.2);
  assert.equal(E.calibrationFrom([]), 1);
  assert.equal(E.calibrationFrom([[1, 10]]), 2);
});

test('rafraîchi 1:2:2 avec mélange de farines', () => {
  const p = E.feedingPlan(50, E.RATIOS.r122, [{ kind: 't80', share: 0.8 }, { kind: 'seigle', share: 0.2 }]);
  assert.equal(p.water, 100);
  assert.equal(p.flour, 100);
  assert.equal(p.total, 250);
  assert.deepEqual(p.split.map((s) => s.grams), [80, 20]);
  assert.equal(E.starterNeeded(91, E.RATIOS.r122), 25);
  assert.equal(E.starterNeeded(100, E.RATIOS.r111, 0.5), 50);
});

test('pourcentages du boulanger', () => {
  const items = [
    { name: 'Farine', percent: 100, role: 'flour' }, { name: 'Eau', percent: 75, role: 'water' },
    { name: 'Levain', percent: 20, role: 'levain' }, { name: 'Sel', percent: 2, role: 'salt' },
  ];
  const s = E.scale(items, 900);
  near(s.reduce((a, b) => a + b.grams, 0), 900);
  near(s[0].grams, 900 / 1.97);
  near(E.trueHydration(items, 1), (85 / 110) * 100);
  near(E.totalFlourGrams(items, 1970, 1), 1100, 1e-6);
});

const tpls = () => [
  { id: 'a', title: 'Sortir', role: 'takeOut', minutes: 60 },
  { id: 'b', title: 'Rafraîchir', role: 'feed', minutes: 360, temperatureSensitive: true },
  { id: 'c', title: 'Autolyse', role: 'autolyse', minutes: 60 },
  { id: 'd', title: 'Levain & sel', role: 'mix', minutes: 30 },
  { id: 'e', title: 'Pointage', role: 'bulk', minutes: 240, temperatureSensitive: true, folds: 4, foldInterval: 30 },
  { id: 'f', title: 'Façonnage', role: 'shape', minutes: 30 },
  { id: 'g', title: 'Apprêt', role: 'proof', minutes: 780, minMinutes: 600, maxMinutes: 960, isActive: false, notify: false },
  { id: 'h', title: 'Préchauffer', role: 'preheat', minutes: 60 },
  { id: 'i', title: 'Cuisson', role: 'bake', minutes: 45 },
];
const QUIET = { start: 23 * 60, end: 7 * 60 };

test('rétro-planning : finit à l’heure voulue, étapes contiguës', () => {
  const ready = at(21, 10);
  const r = E.planBackward(tpls(), ready, { kitchenTemp: 24 });
  assert.equal(r.end, ready);
  const total = tpls().reduce((a, b) => a + b.minutes, 0);
  assert.equal(r.start, ready - total * E.MIN);
  for (let k = 1; k < r.steps.length; k++) assert.equal(r.steps[k].start, r.steps[k - 1].end);
});

test('rétro-planning : évite la nuit en ajustant l’apprêt', () => {
  const ready = at(21, 10);
  const raw = E.planBackward(tpls(), ready, { kitchenTemp: 22 });
  assert.ok(E.inQuiet(raw.start, QUIET));
  const r = E.planBackward(tpls(), ready, { kitchenTemp: 22, quiet: QUIET });
  assert.deepEqual(r.conflicts, []);
  assert.ok(r.adjusted && r.steps[6].adjusted);
  assert.equal(E.stepMinutes(r.steps[6]), 615);
  assert.equal(r.end, ready);
  assert.equal(new Date(r.start).getHours(), 7);
  for (const s of r.steps) if (s.active) assert.ok(!E.inQuiet(s.start, QUIET), s.title);
});

test('durées : levain choisi et température', () => {
  const r = E.planForward(tpls(), at(20, 8), { kitchenTemp: 24, feedHours: 5 });
  assert.equal(E.stepMinutes(r.steps[1]), 300);
  const d = E.durations(tpls(), { kitchenTemp: 16 });
  assert.equal(d[4], 480);
  assert.equal(d[2], 60);
});

test('report « garder l’heure du pain » : l’apprêt compense', () => {
  const r = E.planForward(tpls(), at(20, 8), { kitchenTemp: 24 });
  const s = E.extendStep(r.steps, 4, 45, 'keep');
  assert.equal(E.stepMinutes(s[4]), 285);
  assert.equal(s[5].start, r.steps[5].start + 45 * E.MIN);
  assert.equal(E.stepMinutes(s[6]), 780 - 45);
  assert.equal(s[8].end, r.steps[8].end);
});

test('report « tout décaler » et « seulement cette tâche »', () => {
  const r = E.planForward(tpls(), at(20, 8), { kitchenTemp: 24 });
  const all = E.extendStep(r.steps, 4, 15, 'all');
  assert.equal(all[8].end, r.steps[8].end + 15 * E.MIN);
  assert.equal(E.stepMinutes(all[6]), 780);
  const only = E.extendStep(r.steps, 4, 15, 'only');
  assert.equal(only[5].start, r.steps[5].start + 15 * E.MIN);
  assert.equal(only[5].end, r.steps[5].end);
  assert.equal(only[6].start, r.steps[6].start);
});

test('raccourcir avec « garder » rallonge l’apprêt, dans sa limite', () => {
  const r = E.planForward(tpls(), at(20, 8), { kitchenTemp: 24 });
  const s = E.extendStep(r.steps, 4, -30, 'keep');
  assert.equal(E.stepMinutes(s[6]), 810);
  assert.equal(s[8].end, r.steps[8].end);
  const big = E.extendStep(r.steps, 6, 500, 'keep'); // l'apprêt lui-même : pas d'autre étape flexible après
  assert.equal(big[8].end, r.steps[8].end + 500 * E.MIN);
});

test('changements de durée et nouvelle recette', () => {
  const rec = { id: 'r', name: 'Test', steps: tpls(), ingredients: [] };
  const r = E.planForward(rec.steps, at(20, 8), { kitchenTemp: 24 });
  const s = E.extendStep(r.steps, 4, 45, 'keep');
  const ch = E.changedSteps(s);
  assert.deepEqual(ch.map((c) => [c.i, c.before, c.after]), [[4, 240, 285], [6, 780, 735]]);
  const n = E.recipeFromBake(rec, { steps: s, kitchenTemp: 24 }, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(n.steps.length, 8);
  assert.notEqual(n.id, rec.id);
  assert.equal(n.steps.find((t) => t.title === 'Pointage').minutes, 285);
  const proof = n.steps.find((t) => t.title === 'Apprêt');
  assert.equal(proof.minutes, 735);
  assert.ok(proof.minMinutes <= 735 && proof.maxMinutes >= 735);
});

test('heures des tours : réparties également, avec décalages', () => {
  const r = E.planForward(tpls(), at(20, 8), { kitchenTemp: 24 });
  const s = r.steps[4];
  const f = E.foldTimes(s, { 1: 15 });
  assert.equal(f.length, 4);
  // 4 h, 4 tours → 48 min arrondies à 50 : +50, +100, +150, +200
  assert.equal(f[0] - s.start, 50 * E.MIN);
  assert.equal(f[1] - s.start, (100 + 15) * E.MIN); // tour 2 reporté de 15 min
  assert.equal(f[3] - s.start, 200 * E.MIN);
  // exemple : pointage de 1 h 30 avec 2 tours → 18:30, 19:00, fin 19:30
  const p = { start: at(20, 18), end: at(20, 19, 30), minutes: 90, folds: 2 };
  assert.deepEqual(E.foldTimes(p).map((t) => new Date(t).toTimeString().slice(0, 5)), ['18:30', '19:00']);
});

test('plage de nuit à cheval sur minuit', () => {
  assert.ok(E.inQuiet(at(20, 23, 30), QUIET));
  assert.ok(E.inQuiet(at(21, 6, 59), QUIET));
  assert.ok(!E.inQuiet(at(21, 7), QUIET));
  assert.ok(!E.inQuiet(at(20, 22, 59), QUIET));
});

test('mise en forme française', () => {
  assert.equal(E.fmt.dur(45), '45 min');
  assert.equal(E.fmt.dur(390), '6 h 30');
  assert.equal(E.fmt.dur(120), '2 h');
  assert.equal(E.fmt.parseDecimal('4,1'), 4.1);
  assert.equal(E.fmt.parseDecimal(' 3.85 '), 3.85);
  assert.equal(E.fmt.parseDecimal('abc'), null);
  assert.equal(E.ratioLabel(E.RATIOS.r122), '1:2:2');
  assert.equal(E.ratioLabel(E.RATIOS.stiff125), '1:2,5:5');
  assert.equal(E.fmt.time(at(20, 8, 5)), '8:05');
});

test('recettes de départ cohérentes', () => {
  const recs = seedRecipes();
  assert.equal(recs.length, 5);
  for (const r of recs) {
    assert.equal(E.rolePercent(r.ingredients, 'flour'), 100, r.name);
    assert.ok(r.steps.some((s) => s.role === 'feed'), r.name);
    assert.ok(r.steps.filter(E.isFlexible).length === 1, r.name);
  }
});

test('pas la nuit : le planning « maintenant » évite la nuit', () => {
  const quiet = { start: 1380, end: 420 };
  for (const r of seedRecipes()) {
    for (const h of [9, 14, 20]) {
      const p = E.planForward(r.steps, new Date(2026, 11, 19, h).getTime(), { kitchenTemp: 22, quiet });
      assert.equal(p.conflicts.length, 0, `${r.name} à ${h} h`);
      assert.ok(p.start >= new Date(2026, 11, 19, h).getTime());
    }
  }
});

test('heure de pain prêt sans nuit la plus proche', () => {
  const r = seedRecipes()[0], quiet = { start: 1380, end: 420 };
  const target = new Date(2026, 11, 21, 19).getTime();
  const p = E.planBackward(r.steps, target, { kitchenTemp: 22, quiet });
  assert.ok(p.conflicts.length > 0);
  const alt = E.nearestQuietReady(r.steps, target, { kitchenTemp: 22, quiet });
  assert.ok(alt && alt.conflicts.length === 0);
});

test('% entiers et ajustement des farines', () => {
  const base = [{ name: 'T65', role: 'flour', percent: 90 }, { name: 'T80', role: 'flour', percent: 10 },
    { name: 'Eau', role: 'water', percent: 75 }, { name: 'Sel', role: 'salt', percent: 2 }];
  const it = E.scale(base, 800).map((g) => ({ ...g, grams: Math.round(g.grams) }));
  const a = E.setPercent(it, 0, 70);
  assert.deepEqual(a.map((i) => i.percent), [70, 30, 75, 2]);
  assert.ok(Math.abs(a.reduce((s, i) => s + i.grams, 0) - 800) <= 2);
  const b = E.setPercent(it, 2, 80);
  assert.deepEqual(b.map((i) => i.percent), [90, 10, 80, 2]);
  const r = E.roundPercents([{ role: 'flour', percent: 33.3 }, { role: 'flour', percent: 33.3 }, { role: 'flour', percent: 33.4 }]);
  assert.equal(r.reduce((s, i) => s + i.percent, 0), 100);
  const g = E.percentsFromGrams([{ role: 'flour', grams: 500 }, { role: 'water', grams: 360 }]);
  assert.deepEqual(g.map((i) => i.percent), [100, 72]);
});
