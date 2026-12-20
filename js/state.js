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

const DEFAULT_BAKE = {
  'Pain de campagne': [{ temp: 250, minutes: 20, note: 'Couvert' }, { temp: 230, minutes: 25, note: 'Découvert' }],
  'Tourte de seigle': [{ temp: 250, minutes: 10, note: '' }, { temp: 210, minutes: 50, note: '' }],
  'Complet aux graines': [{ temp: 230, minutes: 50, note: 'En moule' }],
  'Baguettes au levain': [{ temp: 250, minutes: 22, note: 'Avec buée' }],
  'Fougasse aux olives': [{ temp: 240, minutes: 22, note: '' }],
};

// Ancien texte « 4 rabats · … » : le nombre de tours vient maintenant du réglage de l'étape.
const cleanFoldText = (t) => { if (t.detail) t.detail = t.detail.replace(/\b\d+\s+rabats?\b\s*[·,]?\s*/i, '').replace(/\brabats?\b/gi, 'tour').replace(/^\s*[·,]\s*/, '').trim(); };

/** Complète une recette (anciennes versions, recette créée depuis une fournée…) : cuisson, températures, planification. */
export function completeRecipe(r) {
  // le nombre de tours n'est plus écrit dans le détail : il vient du réglage « Tours » de l'étape
  r.steps.forEach(cleanFoldText);
  r.steps.forEach((t) => { if (t.cold === undefined) t.cold = isFridgeStep(t); });
  if (!r.bakeSteps) r.bakeSteps = DEFAULT_BAKE[r.name] || [{ temp: 230, minutes: r.steps.find((t) => t.role === 'bake')?.minutes || 40, note: '' }];
  if (r.baseTemp === undefined) r.baseTemp = null;   // null = valeur de Réglages › Méthode
  if (r.doughTemp === undefined) r.doughTemp = null;
  if (!r.proof) r.proof = E.proofSettings(r);
  if (!r.schedule) r.schedule = E.defaultSchedule(r);
  return r;
}

function normalize(s) {
  const st = s || {};
  (st.recipes || []).forEach(completeRecipe);
  (st.bakes || []).forEach((b) => (b.steps || []).forEach(cleanFoldText));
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
  if (!S.state.settings.sampleBakes) {
    addSampleBakes(S.state);
    S.state.settings.sampleBakes = true;
    await saveState(S.state);
  }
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
    tags: [], notes: '', nextTime: '', log: [], photoIds: [], photoSteps: {}, schedule: recipe.schedule || null,
    bakePhases: (recipe.bakeSteps || []).map((p) => ({ ...p })), pieces: recipe.pieces, pieceWeight: recipe.pieceWeight,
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
      b.log.push({ at: now, step: i, kind: 'done', minutes: late, text: `${b.steps[i].title} terminé ${late > 0 ? 'avec ' + late + ' min de retard' : 'avec ' + -late + ' min d’avance'}` });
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
    b.log.push({ at: Date.now(), step: b.current, kind: 'duration', minutes, reason: reason || '', text: `${b.steps[b.current].title} : ${minutes > 0 ? '+' : ''}${minutes} min${reason ? ' (' + reason + ')' : ''}` });
  });
}

/** Reporter une tâche (tour, étape suivante, démarrage, tâche de levain). */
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
        b.log.push({ at: now, step: b.current, kind: 'fold', minutes: shift, text: `Tour n°${k + 1} reporté de ${shift} min` });
      } else {
        const late = Math.max(0, Math.round((now - b.steps[b.current].end) / E.MIN));
        b.steps = E.extendStep(b.steps, b.current, late + minutes, mode);
        b.log.push({ at: now, step: Math.min(b.current + 1, b.steps.length - 1), kind: 'snooze', minutes: late + minutes, text: `${task.title} reporté de ${late + minutes} min` });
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
      x.recipes.push(completeRecipe(n));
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

// ───────────── Réalisations d'exemple (une par recette, ajoutées une seule fois) ─────────────
const SAMPLE_NOTES = [
  ['Belle grigne, mie régulière. Croûte bien caramélisée.', 'Essayer 2 % d’eau en plus.', ['Belle grigne', 'Croûte croustillante'], 5],
  ['Bonne pousse au frigo, alvéolage ouvert.', 'Façonner un peu plus serré.', ['Mie alvéolée', 'Bien levé'], 4],
  ['Mie un peu serrée, levain utilisé un peu tôt.', 'Attendre le pic du levain.', ['Mie serrée'], 3],
  ['Très bon goût, légère acidité.', 'Cuire 3 min de plus pour une croûte plus foncée.', ['Bien levé', 'Croûte croustillante'], 4],
  ['Joli développement au four.', '', ['Belle grigne', 'Mie alvéolée'], 5],
];

export function addSampleBakes(st, now = Date.now()) {
  const s = st.starters.find((x) => !x.archived);
  st.recipes.forEach((r, k) => {
    // fournées terminées réparties sur les dernières semaines, pain sorti du four en fin de matinée
    const ready = new Date(now - (4 + k * 6) * E.DAY); ready.setHours(11, 15 - k * 5, 0, 0);
    const ctx = { kitchenTemp: 22 - (k % 3) * 0.5, feedHours: null };
    const plan = E.planBackward(E.recipeSteps(r), ready.getTime(), ctx);
    const [notes, nextTime, tags] = SAMPLE_NOTES[k % SAMPLE_NOTES.length];
    st.bakes.push({
      id: E.uid('bake'), recipeId: r.id, recipeName: r.name, status: 'done', createdAt: plan.start - E.HOUR,
      steps: plan.steps.map((x) => ({ ...x, completedAt: x.end })), current: plan.steps.length - 1,
      foldsDone: 0, foldOffsets: {}, schedule: r.schedule,
      kitchenTemp: ctx.kitchenTemp, doughTemp: 24 + ((k % 3) - 1) * 0.5,
      phStarter: 4 - (k % 3) * 0.1, phEndBulk: 5 - (k % 2) * 0.1, phBread: 4.3 + (k % 3) * 0.1,
      tags, notes: notes + ' (exemple)', nextTime, log: [], photoIds: [], photoSteps: {},
      bakePhases: (r.bakeSteps || []).map((p) => ({ ...p })), pieces: r.pieces, pieceWeight: r.pieceWeight,
      totalDough: r.pieces * r.pieceWeight,
      hydration: E.rolePercent(r.ingredients, 'water'), levainPct: E.rolePercent(r.ingredients, 'levain'),
      flourLabel: r.ingredients.filter((i) => i.role === 'flour').map((i) => i.name).join(' + '),
      flourId: null, starterName: s?.name || '', finishedAt: plan.end, changesHandled: true, sample: true,
    });
  });
}
