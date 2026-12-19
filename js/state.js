// État de l'app (en mémoire) + actions métier. Sauvegarde automatique dans IndexedDB.
import { useEffect, useState } from './ui.js';
import * as E from './engine.js';
import { seedRecipes } from './seed.js';
import { loadState, saveState, persist, deletePhoto } from './store.js';

const DEFAULT_SETTINGS = {
  kitchenTemp: 22, avoidNight: true, quietStart: 23 * 60, quietEnd: 7 * 60,
  sound: true, wakeLock: true, calendarOffer: true, neglectDays: 7, takeOutReminder: true, selectedStarter: null,
};

export const S = {
  state: null,
  version: 0,
  listeners: new Set(),
};

let saveTimer = null;
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveState(S.state).catch((e) => console.error('Sauvegarde', e)), 250);
}
export function flush() {
  clearTimeout(saveTimer);
  return saveState(S.state);
}

export function update(fn) {
  fn(S.state);
  S.version++;
  scheduleSave();
  S.listeners.forEach((l) => l(S.version));
}
export function replaceState(next) {
  S.state = normalize(next);
  S.version++;
  scheduleSave();
  S.listeners.forEach((l) => l(S.version));
}

export function useApp() {
  const [, set] = useState(0);
  useEffect(() => {
    const l = (v) => set(v);
    S.listeners.add(l);
    return () => S.listeners.delete(l);
  }, []);
  return S.state;
}

// Les apprêts « au frigo » des recettes enregistrées avant la v1.4 suivent la température du frigo.
const isFridgeStep = (t) => t.cold ?? (t.role === 'proof' && /frigo/i.test(t.title || ''));

function normalize(s) {
  const st = s || {};
  (st.recipes || []).forEach((r) => r.steps.forEach((t) => { if (t.cold === undefined) t.cold = isFridgeStep(t); }));
  const settings = { ...DEFAULT_SETTINGS, ...(st.settings || {}) };
  settings.method = E.normalizeMethod(settings.method);
  E.applyMethod(settings.method);
  return {
    v: 1,
    starters: st.starters || [],
    recipes: st.recipes || [],
    bakes: st.bakes || [],
    flours: st.flours || [],
    settings,
    acks: st.acks || {},
    snooze: st.snooze || {},
  };
}

export async function init() {
  let s = null;
  try { s = await loadState(); } catch (e) { console.error(e); }
  if (!s) {
    s = normalize({ recipes: seedRecipes() });
    await saveState(s);
  }
  S.state = normalize(s);
  persist();
  return S.state;
}

// ───────────── Accès ─────────────

export const byId = (list, id) => list.find((x) => x.id === id);
export const activeStarters = (st = S.state) => st.starters.filter((s) => !s.archived);
export function selectedStarter(st = S.state) {
  const list = activeStarters(st);
  return list.find((s) => s.id === st.settings.selectedStarter) || list[0] || null;
}
export const activeBake = (st = S.state) => st.bakes.find((b) => b.status === 'active') || null;
export const plannedBakes = (st = S.state) => st.bakes.filter((b) => b.status === 'planned').sort((a, b) => a.steps[0].start - b.steps[0].start);
export const doneBakes = (st = S.state) => st.bakes.filter((b) => b.status === 'done').sort((a, b) => (b.finishedAt || b.createdAt) - (a.finishedAt || a.createdAt));
export const quiet = (st = S.state) => (st.settings.avoidNight ? { start: st.settings.quietStart, end: st.settings.quietEnd } : null);

// ───────────── Levains ─────────────

export const sortedFeedings = (s) => [...(s.feedings || [])].sort((a, b) => b.date - a.date);
export const lastFeeding = (s) => sortedFeedings(s)[0] || null;
export const daysSinceFeed = (s, now = Date.now()) => {
  const f = lastFeeding(s);
  return f ? Math.floor((now - f.date) / E.DAY) : null;
};
export const isNeglected = (s, days, now = Date.now()) => {
  const d = daysSinceFeed(s, now);
  return d != null && d >= days;
};
export function learnedCalibration(s) {
  const samples = (s.feedings || []).filter((f) => f.peakAt).map((f) => [E.peakHours({ ...f.input, calibration: 1 }), (f.peakAt - f.date) / E.HOUR]);
  return E.calibrationFrom(samples);
}
export const predictedPeak = (f) => f.date + (f.peakHours ?? E.peakHours(f.input)) * E.HOUR;
export function isRising(s, now = Date.now()) {
  const f = lastFeeding(s);
  if (!f) return false;
  if (f.fridgeAt && f.fridgeAt <= now) return false;
  return now - f.date < E.peakHours(f.input) * 2 * E.HOUR;
}
export function starterStatus(s, now = Date.now()) {
  if (isRising(s, now)) return { label: 'En pousse', tone: 'green' };
  return s.storage === 'room' ? { label: 'À température ambiante', tone: 'brown' } : { label: `Au frigo · ${E.fmt.num(E.METHOD.fridgeTemp)} °C`, tone: 'blue' };
}
export function starterInput(s, roomTemp) {
  const i = { ...E.defaultInput(), ...(s.pref || {}), blend: s.blend, calibration: learnedCalibration(s) };
  if (roomTemp != null) i.roomTemp = roomTemp;
  return i;
}

export function newStarter({ name, hydration, blend, storage, fridgeTemp, notes }) {
  const stiff = hydration < E.FERMENT.stiffThreshold;
  return {
    id: E.uid('lev'), name, hydration, blend, storage: storage || 'fridge', fridgeTemp: fridgeTemp ?? 5, notes: notes || '',
    createdAt: Date.now(), archived: false, nextFeedAt: null, lastPH: null, feedings: [],
    pref: { ratio: stiff ? { ...E.RATIOS.stiff112 } : { ...E.RATIOS.r122 }, waterTemp: 28, flourTemp: 20, roomTemp: 24 },
  };
}

// ───────────── Fournées ─────────────

export function planContext(st = S.state, kitchenTemp) {
  const k = kitchenTemp ?? st.settings.kitchenTemp;
  const s = selectedStarter(st);
  return { kitchenTemp: k, quiet: quiet(st), feedHours: s ? E.peakHours(starterInput(s, k)) : null };
}

export function createBake(recipe, plan, kitchenTemp, now = Date.now()) {
  const st = S.state;
  const s = selectedStarter(st);
  const bake = {
    id: E.uid('bake'), recipeId: recipe.id, recipeName: recipe.name, status: 'planned', createdAt: now,
    steps: plan.steps.map((x) => ({ ...x })), current: 0, foldsDone: 0, foldOffsets: {},
    kitchenTemp, doughTemp: null, phStarter: null, phEndBulk: null, phBread: null,
    rating: 0, tags: [], notes: '', nextTime: '', log: [], photoIds: [],
    totalDough: recipe.pieces * recipe.pieceWeight,
    hydration: E.rolePercent(recipe.ingredients, 'water'), levainPct: E.rolePercent(recipe.ingredients, 'levain'),
    flourLabel: recipe.ingredients.filter((i) => i.role === 'flour').map((i) => i.name).join(' + '),
    flourId: null, starterName: s?.name || '', finishedAt: null, changesHandled: false,
  };
  update((x) => {
    x.bakes.push(bake);
    if (bake.steps[0].start <= now + 5 * E.MIN && !activeBake(x)) beginIn(bake, now);
  });
  return bake;
}

function beginIn(b, now) {
  b.status = 'active';
  const idx = b.steps.findIndex((s) => s.end > now);
  b.current = idx < 0 ? b.steps.length - 1 : idx;
  for (let i = 0; i < b.current; i++) if (!b.steps[i].completedAt) b.steps[i].completedAt = b.steps[i].end;
  b.foldsDone = 0;
  b.foldOffsets = {};
}
export const beginBake = (id, now = Date.now()) => update((x) => {
  if (activeBake(x)) return;
  const b = byId(x.bakes, id);
  if (b) beginIn(b, now);
});

export const foldTimesOf = (b, step = b.steps[b.current]) => E.foldTimes(step, b.foldOffsets || {});

export function foldDone(id) {
  update((x) => {
    const b = byId(x.bakes, id);
    const s = b?.steps[b.current];
    if (s && b.foldsDone < s.folds) b.foldsDone++;
  });
}

/** Termine l'étape en cours ; la suite se recale sur l'heure réelle en gardant l'heure du pain. */
export function completeStep(id, now = Date.now()) {
  let finished = false;
  update((x) => {
    const b = byId(x.bakes, id);
    if (!b) return;
    const i = b.current;
    const late = Math.round((now - b.steps[i].end) / E.MIN);
    if (Math.abs(late) >= 2) {
      b.steps = E.extendStep(b.steps, i, late, 'keep');
      b.log.push({ at: now, text: `${b.steps[i].title} terminé ${late > 0 ? 'avec ' + late + ' min de retard' : 'avec ' + -late + ' min d’avance'}` });
    }
    b.steps[i].completedAt = now;
    if (i + 1 >= b.steps.length) { finishIn(b, now); finished = true; return; }
    b.current = i + 1;
    b.foldsDone = 0;
    b.foldOffsets = {};
  });
  return finished;
}

function finishIn(b, now) {
  b.status = 'done';
  b.finishedAt = now;
  const s = b.steps[b.current];
  if (s && !s.completedAt) s.completedAt = now;
}
export const finishBake = (id, now = Date.now()) => update((x) => { const b = byId(x.bakes, id); if (b) finishIn(b, now); });
export const cancelBake = (id) => update((x) => { const b = byId(x.bakes, id); if (b) b.status = 'cancelled'; });

/** Modifier la durée de l'étape en cours. */
export function changeDuration(id, minutes, keepReady, reason) {
  update((x) => {
    const b = byId(x.bakes, id);
    if (!b || !minutes) return;
    b.steps = E.extendStep(b.steps, b.current, minutes, keepReady ? 'keep' : 'all');
    b.log.push({ at: Date.now(), text: `${b.steps[b.current].title} : ${minutes > 0 ? '+' : ''}${minutes} min${reason ? ' (' + reason + ')' : ''}` });
  });
}

/** Reporter une tâche (rabat, étape suivante, démarrage, tâche de levain). */
export function snoozeTask(task, minutes, mode, now = Date.now()) {
  update((x) => {
    if (task.kind === 'fold' || task.kind === 'step') {
      const b = byId(x.bakes, task.bakeId);
      if (!b) return;
      if (task.kind === 'fold') {
        const k = task.fold;
        const base = foldTimesOf(b)[k];
        const shift = Math.max(minutes, Math.round((now - base) / E.MIN) + minutes); // reporte à partir de maintenant
        b.foldOffsets = { ...(b.foldOffsets || {}) };
        if (mode === 'only') {
          b.foldOffsets[k] = (b.foldOffsets[k] || 0) + shift;
        } else {
          for (let j = k; j < b.steps[b.current].folds; j++) b.foldOffsets[j] = (b.foldOffsets[j] || 0) + shift;
          b.steps = E.extendStep(b.steps, b.current, shift, mode);
        }
        b.log.push({ at: now, text: `Rabat n°${k + 1} reporté de ${shift} min` });
      } else {
        const late = Math.max(0, Math.round((now - b.steps[b.current].end) / E.MIN));
        b.steps = E.extendStep(b.steps, b.current, late + minutes, mode);
        b.log.push({ at: now, text: `${task.title} reporté de ${late + minutes} min` });
      }
    } else if (task.kind === 'start') {
      const b = byId(x.bakes, task.bakeId);
      if (!b) return;
      const late = Math.max(0, Math.round((now - b.steps[0].start) / E.MIN));
      b.steps = E.delayStart(b.steps, late + minutes, mode);
    } else {
      x.snooze[task.id] = now + minutes * E.MIN;
    }
  });
}

export function ack(taskId) { update((x) => { x.acks[taskId] = Date.now(); }); }

// ───────────── Fin de fournée : changements de durée ─────────────

export function saveChanges(bakeId, mode, name, keep) {
  update((x) => {
    const b = byId(x.bakes, bakeId);
    const r = b && byId(x.recipes, b.recipeId);
    if (!b) return;
    b.changesHandled = true;
    if (!r || mode === 'none') return;
    if (mode === 'new') {
      const n = E.recipeFromBake(r, b, keep);
      n.name = name || r.name + ' (variante)';
      n.notes = (r.notes ? r.notes + '\n' : '') + `Créée le ${E.fmt.day(Date.now())} à partir d'une fournée.`;
      x.recipes.push(n);
    } else if (mode === 'update') {
      const n = E.recipeFromBake(r, b, b.steps.map((_, i) => i));
      r.steps = n.steps;
    }
  });
}

export async function deleteBake(id) {
  const b = byId(S.state.bakes, id);
  for (const pid of b?.photoIds || []) await deletePhoto(pid).catch(() => {});
  update((x) => { x.bakes = x.bakes.filter((y) => y.id !== id); });
}

// ───────────── Méthode et fermentation ─────────────
export function setMethod(patch) {
  update((x) => {
    x.settings.method = E.normalizeMethod({ ...x.settings.method, ...patch });
    E.applyMethod(x.settings.method);
  });
}
export function resetMethod() {
  update((x) => { x.settings.method = E.normalizeMethod({}); E.applyMethod(x.settings.method); });
}
