// Tâches de production : ce qui est dû maintenant (rappels à l'ouverture) et ce qui vient ensuite.
import * as E from './engine.js';
import { activeBake, plannedBakes, activeStarters, lastFeeding, predictedPeak, foldTimesOf } from './state.js';

const FOLD_HINT = 'Mains mouillées, rabattre la pâte sur elle-même, puis couvrir';

/** Toutes les tâches datées (passées non faites et à venir). */
export function allTasks(st, now = Date.now()) {
  const out = [];
  const b = activeBake(st);
  if (b) {
    const s = b.steps[b.current];
    const folds = foldTimesOf(b, s);
    for (let k = b.foldsDone; k < s.folds; k++) {
      out.push({ id: `fold:${b.id}:${b.current}:${k}`, kind: 'fold', bakeId: b.id, fold: k, at: folds[k],
        title: `Pointage – Tour ${k + 1}`, sub: `${b.recipeName} · ${FOLD_HINT.toLowerCase()}`, tag: 'Fournée' });
    }
    const next = b.steps[b.current + 1];
    out.push({ id: `step:${b.id}:${b.current}`, kind: 'step', bakeId: b.id, at: s.end,
      title: next ? next.title : 'Fin de la fournée', sub: next ? next.detail || b.recipeName : 'Défourner, laisser refroidir 1 h', tag: 'Fournée' });
    for (let i = b.current + 2; i < b.steps.length; i++) {
      const x = b.steps[i];
      if (!x.active && !x.notify) continue;
      out.push({ id: `later:${b.id}:${i}`, kind: 'later', bakeId: b.id, at: x.start, title: x.title, sub: x.detail, tag: 'Fournée' });
    }
  }
  for (const p of plannedBakes(st)) {
    out.push({ id: `start:${p.id}`, kind: 'start', bakeId: p.id, at: p.steps[0].start,
      title: `Démarrer « ${p.recipeName} »`, sub: p.steps[0].title, tag: 'Fournée' });
  }
  for (const s of activeStarters(st)) {
    const f = lastFeeding(s);
    if (f) {
      const peak = predictedPeak(f);
      if (!f.peakAt && peak > now - 12 * E.HOUR) {
        out.push({ id: `peak:${f.id}`, kind: 'peak', starterId: s.id, at: peak, title: `${s.name} au pic`,
          sub: f.fridgeAt ? 'Noter le pH, puis au frigo' : 'Prêt à utiliser · noter le pH', tag: 'Levain' });
      }
      if (f.fridgeAt && f.fridgeAt > now - 12 * E.HOUR && Math.abs(f.fridgeAt - peak) > 5 * E.MIN) {
        out.push({ id: `fridge:${f.id}`, kind: 'fridge', starterId: s.id, at: f.fridgeAt, title: `${s.name} au frigo`,
          sub: `Mettre au frigo à ${E.fmt.num(E.METHOD.fridgeTemp)} °C`, tag: 'Levain' });
      }
    }
    if (s.nextFeedAt) {
      if (st.settings.takeOutReminder) {
        out.push({ id: `takeout:${s.id}:${s.nextFeedAt}`, kind: 'takeout', starterId: s.id, at: s.nextFeedAt - E.HOUR,
          title: `Sortir ${s.name} du frigo`, sub: `Rafraîchi à ${E.fmt.time(s.nextFeedAt)}`, tag: 'Levain' });
      }
      out.push({ id: `feed:${s.id}:${s.nextFeedAt}`, kind: 'feed', starterId: s.id, at: s.nextFeedAt,
        title: `Rafraîchir ${s.name}`, sub: 'C’est l’heure du rafraîchi', tag: 'Levain' });
    }
  }
  return out
    .filter((t) => !st.acks[t.id])
    .map((t) => ({ ...t, at: Math.max(t.at, st.snooze[t.id] || 0) }))
    .sort((a, b) => a.at - b.at);
}

/** Tâches arrivées à échéance (pour le bandeau « À faire maintenant » et le son). */
export const dueTasks = (st, now = Date.now()) => allTasks(st, now).filter((t) => t.at <= now && t.kind !== 'later');

/** Prochaines tâches (à venir), fournée et levains mélangés. */
export const upcomingTasks = (st, now = Date.now(), limit = 8) => allTasks(st, now).filter((t) => t.at > now).slice(0, limit);
