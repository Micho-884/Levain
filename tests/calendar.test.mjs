import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import * as C from '../js/calendar.js';
import { seedRecipes } from '../js/seed.js';

process.env.TZ = 'Europe/Paris';
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();

function bakeAt(start) {
  const r = seedRecipes()[0];
  const plan = E.planForward(r.steps, start, { kitchenTemp: 24 });
  return { id: 'bake1', recipeName: r.name, steps: plan.steps, current: 0, foldsDone: 0, foldOffsets: {} };
}

test('rappels : étapes actives, rabats, pain prêt', () => {
  const b = bakeAt(at(20, 8));
  const ev = C.bakeEvents(b);
  assert.equal(ev.filter((e) => e.title.includes('Tour')).length, 4);
  assert.equal(ev[ev.length - 1].key, 'end');
  assert.ok(!ev.some((e) => e.title.startsWith('Apprêt'))); // étape passive sans rappel
  for (let k = 1; k < ev.length; k++) assert.ok(ev[k].start >= ev[k - 1].start);
});

test('fichier .ics valide', () => {
  const b = bakeAt(at(20, 8));
  const ics = C.toICS(b, C.bakeEvents(b), 0, at(19, 12));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, C.bakeEvents(b).length);
  assert.equal((ics.match(/BEGIN:VALARM/g) || []).length, C.bakeEvents(b).length);
  assert.ok(ics.includes('DTSTART:20261220T070000Z')); // 8:00 à Paris
  assert.ok(ics.includes('UID:bake1-s0-r0@levain'));
  for (const line of ics.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  assert.equal(C.icsEscape('a, b; c\nd'), 'a\\, b\\; c\\nd');
});

test('mise à jour après un report : seuls les rappels déplacés', () => {
  const b = bakeAt(at(20, 8));
  b.current = 4; // pointage en cours
  for (let i = 0; i < 4; i++) b.steps[i].completedAt = b.steps[i].end;
  const now = b.steps[4].start + 1;
  const first = C.bakeEvents(b).filter((e) => e.start > now - 2);
  b.calendar = C.recordExport(b, first, true);
  assert.equal(C.calendarDiff(b, now).toAdd.length, 0);
  assert.equal(C.needsUpdate(b, now), false);

  // report de 30 min en gardant l'heure du pain
  b.steps = E.extendStep(b.steps, 4, 30, 'keep');
  const d = C.calendarDiff(b, now);
  const titles = d.toAdd.map((e) => e.title);
  // pointage allongé : les tours se répartissent sur la nouvelle durée
  assert.deepEqual(titles, ['Pointage – Tour 1', 'Pointage – Tour 2', 'Pointage – Tour 3', 'Pointage – Tour 4', 'Façonnage']);
  assert.equal(d.toDelete.length, 5);
  assert.ok(!titles.includes('Pain prêt'));          // l'heure du pain ne bouge pas
  assert.ok(!titles.includes('Préchauffer four + cocotte'));

  // après réexport, plus rien à faire ; nouvelle révision = nouveaux identifiants
  const rev = b.calendar.rev + 1;
  const ics = C.toICS(b, d.toAdd, rev);
  assert.ok(ics.includes('-r1@levain'));
  b.calendar = C.recordExport(b, d.toAdd, false);
  assert.equal(b.calendar.rev, 1);
  assert.equal(C.needsUpdate(b, now), false);
});

test('rabat fait ou étape terminée : rien à supprimer', () => {
  const b = bakeAt(at(20, 8));
  b.current = 4;
  for (let i = 0; i < 4; i++) b.steps[i].completedAt = b.steps[i].end;
  const now = b.steps[4].start - 1;
  b.calendar = C.recordExport(b, C.bakeEvents(b), true);
  b.foldsDone = 2;
  assert.equal(C.calendarDiff(b, now).toDelete.length, 0);
});
