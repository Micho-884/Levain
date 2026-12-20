// Moteur de calcul : pur (sans interface ni stockage), testé avec Node (tests/engine.test.mjs).
// Toutes les valeurs génériques sont regroupées ici pour être remplacées par celles
// de la méthode de l'École internationale de boulangerie.

export const MIN = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

// ───────────────────────── Mise en forme (français) ─────────────────────────

const nf = (digits) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
const tf = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' });
const df = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const wf = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });
const lf = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const hf = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export const fmt = {
  num: (v, d = 1) => nf(d).format(v),
  grams(g) {
    const v = Math.round(g);
    if (v >= 1000) return nf(g >= 10000 ? 1 : 2).format(g / 1000) + ' kg';
    return v + ' g';
  },
  pct: (p, d = 0) => nf(d).format(p) + ' %',
  ph: (v) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(v),
  temp: (t) => nf(1).format(t) + ' °C',
  dur(minutes) {
    const m = Math.max(0, Math.round(minutes));
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60), r = m % 60;
    return r === 0 ? h + ' h' : h + ' h ' + String(r).padStart(2, '0');
  },
  durH: (hours) => fmt.dur(hours * 60),
  time: (ms) => tf.format(new Date(ms)).replace(/\s/g, ''),
  day: (ms) => cap(df.format(new Date(ms))),
  weekday: (ms) => cap(wf.format(new Date(ms))),
  long: (ms) => cap(lf.format(new Date(ms))),
  headDate: (ms) => cap(hf.format(new Date(ms))),
  dayTime: (ms) => fmt.day(ms) + ' à ' + fmt.time(ms),
  relDayTime(ms, now = Date.now()) {
    const d = new Date(ms), n = new Date(now);
    const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (same(d, n)) return "Aujourd'hui, " + fmt.time(ms);
    const t = new Date(now + DAY);
    if (same(d, t)) return 'Demain, ' + fmt.time(ms);
    return fmt.day(ms) + ' · ' + fmt.time(ms);
  },
  clock(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    if (s >= 3600) return Math.floor(s / 3600) + ':' + String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  },
  parseDecimal(s) {
    if (s == null) return null;
    const t = String(s).trim().replace(',', '.');
    if (t === '' || !/^-?\d*\.?\d+$/.test(t)) return null;
    return Number(t);
  },
};

// ───────────────────────── Farines et ratios ─────────────────────────

/** speed < 1 : fermentation plus rapide (farines plus complètes, seigle). Valeurs génériques. */
export const FLOURS = {
  t45: { label: 'T45', speed: 1.15 },
  t55: { label: 'T55', speed: 1.12 },
  t65: { label: 'T65', speed: 1.10 },
  t80: { label: 'T80', speed: 1.00 },
  t110: { label: 'T110', speed: 0.92 },
  t150: { label: 'T150', speed: 0.88 },
  seigle: { label: 'Seigle', speed: 0.80 },
  epeautre: { label: 'Épeautre', speed: 0.95 },
  autre: { label: 'Autre', speed: 1.00 },
};
export const flourLabel = (k) => (FLOURS[k] || FLOURS.autre).label;

export function blendLabel(blend) {
  if (!blend || !blend.length) return '—';
  if (blend.length === 1) return flourLabel(blend[0].kind);
  const sorted = [...blend].sort((a, b) => b.share - a.share);
  return [flourLabel(sorted[0].kind), ...sorted.slice(1).map((s) => Math.round(s.share * 100) + ' % ' + flourLabel(s.kind).toLowerCase())].join(' + ');
}
export function blendSpeed(blend) {
  const t = blend.reduce((a, b) => a + b.share, 0);
  if (!t) return 1;
  return blend.reduce((a, b) => a + (FLOURS[b.kind] || FLOURS.autre).speed * b.share, 0) / t;
}
export function ryeShare(blend) {
  const t = blend.reduce((a, b) => a + b.share, 0);
  if (!t) return 0;
  return blend.filter((b) => b.kind === 'seigle').reduce((a, b) => a + b.share, 0) / t;
}

export const RATIOS = {
  r111: { s: 1, w: 1, f: 1 },
  r122: { s: 1, w: 2, f: 2 },
  r155: { s: 1, w: 5, f: 5 },
  stiff112: { s: 1, w: 1, f: 2 },
  stiff125: { s: 1, w: 2.5, f: 5 },
};
export const ratioLabel = (r) => [r.s, r.w, r.f].map((v) => fmt.num(v, 1)).join(':');
export const ratioHydration = (r) => (r.f > 0 ? r.w / r.f : 1);
export const ratioDilution = (r) => (r.s > 0 ? (r.w + r.f) / r.s : 2);
export const sameRatio = (a, b) => a && b && a.s === b.s && a.w === b.w && a.f === b.f;

// ───────────────────────── Courbe de pousse ─────────────────────────

export const FERMENT = {
  referenceTemp: 24,
  degreesPerDoubling: 8,
  baseTable: [[1, 3], [2, 4], [4, 6], [10, 10], [20, 14]],
  stiffThreshold: 0.75,
  stiffSlowdown: 1.3,
  liquidPeakRise: 2.4,
  stiffPeakRise: 1.9,
  ryeRiseFactor: 0.85,
};

export const defaultInput = () => ({
  ratio: { ...RATIOS.r122 },
  blend: [{ kind: 't80', share: 1 }],
  waterTemp: 28, flourTemp: 20, roomTemp: 24, calibration: 1,
});

export const mixTemperature = (i) => (i.waterTemp + i.flourTemp + i.roomTemp) / 3;
export const effectiveTemperature = (i) => (mixTemperature(i) + i.roomTemp) / 2;
export const temperatureFactor = (c) => Math.pow(2, (FERMENT.referenceTemp - c) / FERMENT.degreesPerDoubling);

// ───────────────────────── Méthode (Réglages › Méthode et fermentation) ─────────────────────────
// Valeurs génériques, modifiables par l'utilisateur. applyMethod() les recopie dans les
// constantes utilisées par tous les calculs (durées, levain, farines, frigo, pH, eau).
export const FRIDGE_REF_TEMP = 5; // les durées « au frigo » des recettes sont écrites pour 5 °C
export const METHOD_DEFAULTS = {
  referenceTemp: 24, degreesPerDoubling: 8, fridgeTemp: 5,
  peak: { r111: 4, r122: 6, r155: 10, r11010: 14 },
  stiffSlowdown: 1.3, feedBefore: 60, feedAfter: 120,
  flours: { t45: 1.15, t55: 1.12, t65: 1.1, t80: 1, t110: 0.92, t150: 0.88, seigle: 0.8, epeautre: 0.95 },
  doughTarget: 24, friction: 4, withLevain: false,
  ph: { lev: [3.8, 4.2], bulk: [4.8, 5.2], bread: [4.0, 4.6] },
};
export const METHOD = JSON.parse(JSON.stringify(METHOD_DEFAULTS));

export function normalizeMethod(m = {}) {
  const d = METHOD_DEFAULTS;
  return { ...d, ...m, peak: { ...d.peak, ...(m.peak || {}) }, flours: { ...d.flours, ...(m.flours || {}) }, ph: { ...d.ph, ...(m.ph || {}) } };
}

export function applyMethod(m) {
  const x = normalizeMethod(m);
  Object.assign(METHOD, JSON.parse(JSON.stringify(x)));
  FERMENT.referenceTemp = x.referenceTemp;
  FERMENT.degreesPerDoubling = x.degreesPerDoubling;
  FERMENT.stiffSlowdown = x.stiffSlowdown;
  const p = x.peak;
  FERMENT.baseTable = [[1, Math.min(p.r111, Math.max(0.5, p.r111 * 0.75))], [2, p.r111], [4, p.r122], [10, p.r155], [20, p.r11010]];
  FEED_WINDOW.before = x.feedBefore;
  FEED_WINDOW.after = x.feedAfter;
  for (const [k, v] of Object.entries(x.flours)) if (FLOURS[k]) FLOURS[k].speed = v;
  return METHOD;
}

/** Facteur de durée des étapes au frigo selon la température du frigo. */
export const fridgeFactor = () => Math.pow(2, (FRIDGE_REF_TEMP - METHOD.fridgeTemp) / METHOD.degreesPerDoubling);

/** Température de base et température de l'eau (farine et levain à la température de la cuisine). */
export const doughBase = () => METHOD.doughTarget * (METHOD.withLevain ? 4 : 3) - METHOD.friction;
export const waterTemp = (kitchen) => doughBase() - kitchen * (METHOD.withLevain ? 3 : 2);

/** Index de l'étape où l'on verse l'eau (autolyse, sinon pétrissage). */
export const waterStepIndex = (steps) => { const a = steps.findIndex((s) => s.role === 'autolyse'); return a >= 0 ? a : steps.findIndex((s) => s.role === 'mix'); };

/** Repères de pH : null si pas de valeur, sinon 'ok' | 'low' | 'high'. */
export function phStatus(kind, v) {
  if (v == null || !METHOD.ph[kind]) return null;
  const [a, b] = METHOD.ph[kind];
  return v < a ? 'low' : v > b ? 'high' : 'ok';
}
export const PH_TIPS = {
  lev: { low: 'Levain très acide (pic dépassé) : rafraîchissez-le avant de l’utiliser.', high: 'Levain peu acide : il n’est peut-être pas encore au pic.' },
  bulk: { low: 'Pâte très acide : raccourcissez le pointage la prochaine fois.', high: 'Pâte peu acide : le pointage n’est peut-être pas terminé.' },
  bread: { low: 'Pain très acidulé : levain plus jeune ou pointage plus court la prochaine fois.', high: 'Pain peu acidulé : levain plus mûr ou pointage plus long la prochaine fois.' },
};

export function baseHours(dilution) {
  const t = FERMENT.baseTable;
  if (dilution <= t[0][0]) return t[0][1];
  if (dilution >= t[t.length - 1][0]) return t[t.length - 1][1];
  for (let k = 1; k < t.length; k++) {
    if (dilution <= t[k][0]) {
      const [d0, h0] = t[k - 1], [d1, h1] = t[k];
      return h0 + ((dilution - d0) / (d1 - d0)) * (h1 - h0);
    }
  }
  return t[t.length - 1][1];
}

export const isStiff = (i) => ratioHydration(i.ratio) < FERMENT.stiffThreshold;

export function peakHours(i) {
  const base = baseHours(ratioDilution(i.ratio));
  const temp = temperatureFactor(effectiveTemperature(i));
  const stiff = isStiff(i) ? FERMENT.stiffSlowdown : 1;
  return Math.max(0.5, base * temp * blendSpeed(i.blend) * stiff * (i.calibration ?? 1));
}

export function peakRise(i) {
  const raw = isStiff(i) ? FERMENT.stiffPeakRise : FERMENT.liquidPeakRise;
  return 1 + (raw - 1) * (1 - ryeShare(i.blend) * (1 - FERMENT.ryeRiseFactor));
}

export function rise(hours, i) {
  const p = peakHours(i), v = peakRise(i), lag = 0.15 * p;
  if (hours <= 0) return 1;
  if (hours < lag) return 1 + (0.03 * hours) / lag;
  if (hours <= p) {
    let x = (hours - lag) / (p - lag);
    x = x * x * (3 - 2 * x);
    return 1.03 + (v - 1.03) * x;
  }
  const d = Math.min(1, (hours - p) / (0.9 * p));
  return v - (v - 1.4) * d * d;
}

export function curve(i, maxHours = 14, step = 0.25) {
  const out = [];
  for (let t = 0; t <= maxHours + 1e-9; t += step) out.push([t, rise(t, i)]);
  return out;
}

/** Médiane des rapports « pic mesuré / pic prévu sans calibration », bornée à [0,5 ; 2]. */
export function calibrationFrom(samples) {
  const r = samples.filter(([p, m]) => p > 0 && m > 0).map(([p, m]) => m / p).sort((a, b) => a - b);
  if (!r.length) return 1;
  const mid = Math.floor(r.length / 2);
  const med = r.length % 2 ? r[mid] : (r[mid - 1] + r[mid]) / 2;
  return Math.min(2, Math.max(0.5, med));
}

// ───────────────────────── Rafraîchi ─────────────────────────

export function feedingPlan(starterG, ratio, blend) {
  const unit = ratio.s > 0 ? starterG / ratio.s : starterG;
  const water = Math.round(unit * ratio.w);
  const flour = Math.round(unit * ratio.f);
  const total = blend.reduce((a, b) => a + b.share, 0);
  const split = [];
  let assigned = 0;
  blend.forEach((b, k) => {
    const g = k === blend.length - 1 ? flour - assigned : Math.round((flour * b.share) / total);
    assigned += g;
    split.push({ kind: b.kind, grams: g });
  });
  const starter = Math.round(starterG);
  return { starter, water, flour, split, total: starter + water + flour };
}

/** Levain de départ pour obtenir `target` g de levain prêt (+ marge), arrondi aux 5 g supérieurs. */
export function starterNeeded(target, ratio, margin = 0.1) {
  const parts = ratio.s + ratio.w + ratio.f;
  if (!parts || !ratio.s) return 0;
  const s = (target * (1 + margin) * ratio.s) / parts;
  return Math.ceil(s / 5 - 1e-9) * 5;
}

// ───────────────────────── Pourcentages du boulanger ─────────────────────────

export const totalPercent = (items) => items.reduce((a, b) => a + (+b.percent || 0), 0);
export const rolePercent = (items, role) => items.filter((i) => i.role === role).reduce((a, b) => a + (+b.percent || 0), 0);

export function scale(items, totalDough) {
  const t = totalPercent(items);
  const base = t > 0 ? totalDough / (t / 100) : 0;
  return items.map((i) => ({ ...i, grams: (base * (+i.percent || 0)) / 100 }));
}
export function trueHydration(items, levainHydration) {
  const flour = rolePercent(items, 'flour'), water = rolePercent(items, 'water'), lev = rolePercent(items, 'levain');
  const lf = lev / (1 + levainHydration), lw = lev - lf;
  return flour + lf > 0 ? ((water + lw) / (flour + lf)) * 100 : 0;
}
export function totalFlourGrams(items, totalDough, levainHydration) {
  const s = scale(items, totalDough);
  const flour = s.filter((i) => i.role === 'flour').reduce((a, b) => a + b.grams, 0);
  const lev = s.filter((i) => i.role === 'levain').reduce((a, b) => a + b.grams, 0);
  return flour + lev / (1 + levainHydration);
}
export const levainGrams = (items, totalDough) => scale(items, totalDough).filter((i) => i.role === 'levain').reduce((a, b) => a + b.grams, 0);

// ───────────────────────── Planning et rétro-planning ─────────────────────────

export const ROLES = {
  takeOut: 'Sortie du frigo', feed: 'Rafraîchi', autolyse: 'Autolyse', mix: 'Pétrissage', bulk: 'Pointage',
  shape: 'Façonnage', proof: 'Apprêt', preheat: 'Préchauffage', bake: 'Cuisson', cool: 'Refroidissement', other: 'Autre',
};

export const round5 = (m) => Math.round(m / 5) * 5;
export const isFlexible = (t) => t.minMinutes != null && t.maxMinutes != null;

export function inQuiet(ms, quiet) {
  if (!quiet || quiet.start === quiet.end) return false;
  const d = new Date(ms);
  const m = d.getHours() * 60 + d.getMinutes();
  return quiet.start < quiet.end ? m >= quiet.start && m < quiet.end : m >= quiet.start || m < quiet.end;
}

/** Durées effectives (min) selon la cuisine et le levain choisi. */
export function durations(templates, ctx = {}) {
  const f = temperatureFactor(ctx.kitchenTemp ?? 22);
  return templates.map((t) => {
    if (t.role === 'feed' && ctx.feedHours) return Math.max(5, round5(ctx.feedHours * 60));
    if (t.cold) return Math.max(5, round5(t.minutes * fridgeFactor()));
    if (t.temperatureSensitive) return Math.max(5, round5(t.minutes * f));
    return t.minutes;
  });
}

export function candidates(t, base) {
  if (!isFlexible(t) || t.minMinutes > t.maxMinutes) return [base];
  const c = Math.min(t.maxMinutes, Math.max(t.minMinutes, base));
  const list = [c];
  for (let k = 1; c - 15 * k >= t.minMinutes || c + 15 * k <= t.maxMinutes; k++) {
    if (c - 15 * k >= t.minMinutes) list.push(c - 15 * k);
    if (c + 15 * k <= t.maxMinutes) list.push(c + 15 * k);
  }
  return list;
}

let seq = 0;
export const uid = (p = 'id') => p + '_' + Date.now().toString(36) + '_' + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

export function build(templates, durs, startMs) {
  let t = startMs;
  return templates.map((tpl, i) => {
    const s = t;
    t += durs[i] * MIN;
    return {
      id: uid('st'), tplId: tpl.id, title: tpl.cold ? tpl.title.replace(/\d+(?:[.,]\d+)?\s?°C/, `${fmt.num(METHOD.fridgeTemp)} °C`) : tpl.title, detail: tpl.detail || '', role: tpl.role || 'other',
      start: s, end: t, active: tpl.isActive !== false, notify: tpl.notify !== false, measurePH: !!tpl.measurePH,
      folds: tpl.folds || 0, foldInterval: tpl.foldInterval || 30,
      minMinutes: tpl.minMinutes ?? null, maxMinutes: tpl.maxMinutes ?? null,
      temperatureSensitive: !!tpl.temperatureSensitive, cold: !!tpl.cold,
      origMinutes: durs[i], completedAt: null, adjusted: false, quiet: false,
    };
  });
}

export const stepMinutes = (s) => Math.round((s.end - s.start) / MIN);

/**
 * Heures des tours : répartis de façon égale pendant l'étape (n tours → n + 1 intervalles égaux),
 * avec un écart arrondi à 5 min, plus les reports éventuels (offsets en minutes).
 * Ex. pointage de 1 h 30 avec 2 tours : début + 30 min, début + 1 h, fin à + 1 h 30.
 */
export const foldGap = (step) => (step.folds ? stepMinutes(step) / (step.folds + 1) : 0);
export function foldTimes(step, offsets = {}) {
  const out = [];
  const n = step.folds || 0;
  const gap = Math.max(5, round5(stepMinutes(step) / (n + 1))); // même écart entre chaque tour
  for (let k = 0; k < n; k++) out.push(step.start + (k + 1) * gap * MIN + (offsets[k] || 0) * MIN);
  return out;
}

export function conflicts(steps, quiet) {
  if (!quiet) return [];
  return steps.map((s, i) => (s.active && (inQuiet(s.start, quiet) || foldTimes(s).some((t) => inQuiet(t, quiet))) ? i : -1)).filter((i) => i >= 0);
}

// Marge d'utilisation du levain autour de son pic (valeurs génériques, en minutes) :
// on peut l'utiliser un peu avant le pic ou le laisser attendre un peu après.
export const FEED_WINDOW = { before: 60, after: 120 };

function feedCandidates(t, base) {
  if (t.role !== 'feed') return [base];
  const out = [base];
  for (let k = 15; k <= Math.max(FEED_WINDOW.before, FEED_WINDOW.after); k += 15) {
    if (k <= FEED_WINDOW.before && base - k >= 30) out.push(base - k);
    if (k <= FEED_WINDOW.after) out.push(base + k);
  }
  return out;
}

/**
 * Cherche une disposition sans étape active la nuit. Leviers, dans l'ordre :
 * durée de l'apprêt flexible, moment d'utilisation du levain (autour du pic),
 * et, si `shift` est donné, décalage du début (planning « maintenant ») par pas de 15 min.
 */
function solve(templates, ctx, layout, shift = 0) {
  const base = durations(templates, ctx);
  let best = layout(base, 0);
  let bestC = conflicts(best, ctx.quiet);
  let bestD = base, bestOff = 0;
  if (ctx.quiet && bestC.length) {
    const flex = templates.findIndex(isFlexible);
    const feed = templates.findIndex((t) => t.role === 'feed');
    const fl = flex >= 0 ? candidates(templates[flex], base[flex]) : [null];
    const fd = feed >= 0 ? feedCandidates(templates[feed], base[feed]) : [null];
    let found = false;
    for (let off = 0; off <= shift && !found; off += 15) {
      // à décalage égal, on préfère toucher le moins possible au levain, puis à l'apprêt
      for (const f of fd) {
        for (const c of fl) {
          const d = [...base];
          if (feed >= 0) d[feed] = f;
          if (flex >= 0) d[flex] = c;
          const steps = layout(d, off);
          const cc = conflicts(steps, ctx.quiet);
          if (cc.length < bestC.length) {
            best = steps; bestC = cc; bestD = d; bestOff = off;
            if (!cc.length) { found = true; break; }
          }
        }
        if (found) break;
      }
    }
    templates.forEach((t, i) => { if (bestD[i] !== base[i]) best[i].adjusted = true; });
  }
  const adjusted = best.some((x) => x.adjusted);
  bestC.forEach((i) => { best[i].quiet = true; });
  return { steps: best, conflicts: bestC, adjusted, delayed: bestOff, start: best[0]?.start, end: best[best.length - 1]?.end };
}

/** Heure « pain prêt » la plus proche de `readyMs` sans étape la nuit (±18 h, pas de 15 min). */
export function nearestQuietReady(templates, readyMs, ctx = {}) {
  if (!ctx.quiet) return null;
  for (let k = 1; k <= 72; k++) {
    for (const sgn of [-1, 1]) {
      const t = readyMs + sgn * k * 15 * MIN;
      if (t < Date.now()) continue;
      const p = planBackward(templates, t, ctx);
      if (!p.conflicts.length && p.start > Date.now()) return p;
    }
  }
  return null;
}

/** Rétro-planning : le pain doit sortir du four à `readyMs`. */
export function planBackward(templates, readyMs, ctx = {}) {
  return solve(templates, ctx, (d) => build(templates, d, readyMs - d.reduce((a, b) => a + b, 0) * MIN));
}
export function planForward(templates, startMs, ctx = {}) {
  // sans contrainte de nuit, on démarre à l'heure dite ; sinon le début peut être retardé (jusqu'à 24 h)
  return solve(templates, ctx, (d, off) => build(templates, d, startMs + off * MIN), ctx.quiet ? 24 * 60 : 0);
}

// ───────────────────────── Ajustements en cours de fournée ─────────────────────────

/**
 * Allonge (ou raccourcit) l'étape i de `minutes`.
 *  - 'keep' : la suite est décalée, puis l'étape flexible suivante (apprêt) compense pour garder l'heure du pain ;
 *  - 'all'  : toute la suite est décalée (pain prêt plus tard / plus tôt) ;
 *  - 'only' : seule l'étape suivante commence plus tard, la suite ne bouge pas.
 */
export function extendStep(steps, i, minutes, mode = 'keep') {
  if (!steps[i] || !minutes) return steps.map((s) => ({ ...s }));
  const out = steps.map((s) => ({ ...s }));
  const d = minutes * MIN;
  out[i].end += d;
  if (out[i].end - out[i].start < 5 * MIN) out[i].end = out[i].start + 5 * MIN;
  const delta = out[i].end - steps[i].end;
  if (mode === 'only') {
    if (out[i + 1]) {
      out[i + 1].start += delta;
      if (out[i + 1].end - out[i + 1].start < 5 * MIN) out[i + 1].end = out[i + 1].start + 5 * MIN;
    }
    return out;
  }
  for (let j = i + 1; j < out.length; j++) { out[j].start += delta; out[j].end += delta; }
  if (mode === 'keep') {
    const f = out.findIndex((s, j) => j > i && s.minMinutes != null);
    if (f >= 0) {
      const cur = stepMinutes(out[f]);
      // pour un retard on raccourcit l'apprêt (sans passer sous son minimum), pour une avance on l'allonge
      const want = delta / MIN;
      const room = want > 0 ? Math.min(want, Math.max(0, cur - out[f].minMinutes)) : Math.max(want, -Math.max(0, out[f].maxMinutes - cur));
      if (room) {
        out[f].end -= room * MIN;
        for (let j = f + 1; j < out.length; j++) { out[j].start -= room * MIN; out[j].end -= room * MIN; }
      }
    }
  }
  return out;
}

/** Retarde le démarrage d'une fournée programmée (mêmes modes que extendStep). */
export function delayStart(steps, minutes, mode = 'keep') {
  const out = steps.map((s) => ({ ...s }));
  if (!minutes || !out.length) return out;
  if (mode === 'only') {
    out[0].start = Math.min(out[0].start + minutes * MIN, out[0].end - 5 * MIN);
    return out;
  }
  out.forEach((s) => { s.start += minutes * MIN; s.end += minutes * MIN; });
  if (mode === 'keep') {
    const f = out.findIndex((s) => s.minMinutes != null);
    if (f >= 0) {
      const room = Math.min(minutes, Math.max(0, stepMinutes(out[f]) - out[f].minMinutes));
      out[f].end -= room * MIN;
      for (let j = f + 1; j < out.length; j++) { out[j].start -= room * MIN; out[j].end -= room * MIN; }
    }
  }
  return out;
}

/** Étapes dont la durée finale diffère de la durée prévue au départ (seuil en minutes). */
export function changedSteps(steps, threshold = 10) {
  return steps
    .map((s, i) => ({ i, title: s.title, before: s.origMinutes, after: stepMinutes(s) }))
    .filter((c) => c.before != null && Math.abs(c.after - c.before) >= threshold);
}

/** Nouvelle recette : étapes cochées, avec les durées réellement utilisées (ramenées à 24 °C si besoin). */
export function recipeFromBake(recipe, bake, keep) {
  const f = temperatureFactor(bake.kitchenTemp ?? 22);
  const steps = [];
  bake.steps.forEach((s, i) => {
    if (!keep.includes(i)) return;
    const tpl = recipe.steps.find((t) => t.id === s.tplId) || {};
    const used = stepMinutes(s);
    const minutes = s.temperatureSensitive && s.role !== 'feed' ? Math.max(5, round5(used / f)) : round5(used);
    const t = { ...tpl, id: uid('tpl'), title: s.title, detail: s.detail, role: s.role, minutes };
    if (isFlexible(tpl)) {
      t.minMinutes = Math.min(tpl.minMinutes, minutes);
      t.maxMinutes = Math.max(tpl.maxMinutes, minutes);
    }
    steps.push(t);
  });
  return { ...recipe, id: uid('rec'), steps, builtIn: false, createdAt: Date.now() };
}

// ───────────────────────── Édition d'une formule (grammes ⇄ % entiers) ─────────────────────────

/** Arrondit les % à l'unité, en gardant les farines à 100 % pile (plus forts restes). */
export function roundPercents(items) {
  const out = items.map((i) => ({ ...i, percent: Math.round(+i.percent || 0) }));
  const fl = items.map((i, k) => (i.role === 'flour' ? k : -1)).filter((k) => k >= 0);
  if (fl.length) {
    const exact = fl.map((k) => +items[k].percent || 0);
    const sum = exact.reduce((a, b) => a + b, 0) || 1;
    const scaled = exact.map((v) => (v / sum) * 100);
    const base = scaled.map(Math.floor);
    let rest = 100 - base.reduce((a, b) => a + b, 0);
    const order = scaled.map((v, j) => [v - base[j], j]).sort((a, b) => b[0] - a[0]);
    for (let n = 0; rest > 0; n++, rest--) base[order[n % order.length][1]]++;
    fl.forEach((k, j) => { out[k].percent = base[j]; });
  }
  return out;
}

/** Grammes saisis → % recalculés (entiers). */
export function percentsFromGrams(items) {
  const flour = items.filter((i) => i.role === 'flour').reduce((a, i) => a + (+i.grams || 0), 0);
  if (flour <= 0) return items.map((i) => ({ ...i }));
  return roundPercents(items.map((i) => ({ ...i, percent: ((+i.grams || 0) / flour) * 100 })));
}

/**
 * Nouveau % pour l'ingrédient k. Pour une farine, les autres farines s'ajustent pour rester à 100 %.
 * Les grammes sont ensuite recalculés en gardant le poids total de pâte.
 */
export function setPercent(items, k, value) {
  const v = Math.max(0, Math.round(+value || 0));
  let out = items.map((i) => ({ ...i }));
  if (out[k].role === 'flour') {
    const others = out.map((i, j) => (i.role === 'flour' && j !== k ? j : -1)).filter((j) => j >= 0);
    if (!others.length) out[k].percent = 100;
    else {
      const p = Math.min(100, v);
      const prev = others.reduce((a, j) => a + (+out[j].percent || 0), 0);
      out[k].percent = p;
      others.forEach((j) => { out[j].percent = prev > 0 ? ((+out[j].percent || 0) / prev) * (100 - p) : (100 - p) / others.length; });
      // arrondi en gardant la valeur saisie
      const fixed = roundPercents(out.map((i, j) => (j === k ? { ...i, role: 'x' } : i)).map((i, j) => (others.includes(j) ? i : { ...i, role: i.role === 'flour' ? 'y' : i.role })));
      others.forEach((j) => { out[j].percent = Math.round((fixed[j].percent * (100 - p)) / 100); });
      const diff = 100 - p - others.reduce((a, j) => a + out[j].percent, 0);
      if (diff) out[others[0]].percent += diff;
    }
  } else out[k].percent = v;
  const total = items.reduce((a, i) => a + (+i.grams || 0), 0);
  const g = scale(out, total);
  return out.map((i, j) => ({ ...i, grams: Math.round(g[j].grams) }));
}

// ───────────────────────── Planification d'une recette : Direct ou J+1 ─────────────────────────
// Direct : tout le même jour, apprêt à température ambiante. J+1 : apprêt au frigo, cuisson le lendemain.
export const PROOF_DEFAULTS = {
  direct: { minutes: 120, minMinutes: 90, maxMinutes: 180, detail: 'À couvert, à température ambiante' },
  j1: { minutes: 720, minMinutes: 480, maxMinutes: 960, detail: 'Sous un torchon' },
};
export const proofIndex = (steps) => { for (let i = steps.length - 1; i >= 0; i--) if (steps[i].role === 'proof') return i; return -1; };
export const defaultSchedule = (r) => { const k = proofIndex(r.steps); return k >= 0 && r.steps[k].cold ? 'j1' : 'direct'; };

/** Durées d'apprêt des deux modes, déduites de l'étape d'apprêt existante. */
export function proofSettings(r) {
  const k = proofIndex(r.steps);
  const cur = k >= 0 ? { minutes: r.steps[k].minutes, minMinutes: r.steps[k].minMinutes ?? Math.round(r.steps[k].minutes * 0.75), maxMinutes: r.steps[k].maxMinutes ?? Math.round(r.steps[k].minutes * 1.5), detail: r.steps[k].detail } : null;
  const mode = defaultSchedule(r);
  return { direct: mode === 'direct' && cur ? cur : { ...PROOF_DEFAULTS.direct }, j1: mode === 'j1' && cur ? cur : { ...PROOF_DEFAULTS.j1 } };
}

const bakeText = (phases) => phases.map((p, i) => `${i ? 'puis ' : ''}${p.minutes} min à ${p.temp} °C${p.note ? ' (' + p.note.toLowerCase() + ')' : ''}`).join(', ');

/** Étapes à planifier pour une recette, selon le mode (apprêt) et les paliers de cuisson. */
export function recipeSteps(r, mode = r.schedule || defaultSchedule(r)) {
  const out = r.steps.map((s) => ({ ...s }));
  const k = proofIndex(out);
  if (k >= 0) {
    const p = (r.proof && r.proof[mode]) || PROOF_DEFAULTS[mode];
    Object.assign(out[k], {
      minutes: p.minutes, minMinutes: p.minMinutes, maxMinutes: p.maxMinutes, detail: p.detail ?? out[k].detail,
      isActive: false, notify: false,
      ...(mode === 'j1' ? { title: `Apprêt au frigo · ${fmt.num(METHOD.fridgeTemp)} °C`, cold: true, temperatureSensitive: false }
        : { title: 'Apprêt à température ambiante', cold: false, temperatureSensitive: true }),
    });
  }
  const phases = (r.bakeSteps || []).filter((p) => +p.minutes > 0);
  if (phases.length) {
    const b = out.findIndex((s) => s.role === 'bake');
    if (b >= 0) Object.assign(out[b], { minutes: phases.reduce((a, p) => a + +p.minutes, 0), detail: bakeText(phases) });
    const h = out.findIndex((s) => s.role === 'preheat');
    if (h >= 0) out[h].detail = /^\d+\s?°C/.test(out[h].detail || '') ? out[h].detail.replace(/^\d+\s?°C/, `${phases[0].temp} °C`) : `${phases[0].temp} °C${out[h].detail ? ', ' + out[h].detail : ''}`;
  }
  return out;
}
