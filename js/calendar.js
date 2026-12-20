// Export des rappels d'une fournée vers l'app Calendrier (fichier .ics), sans serveur.
// L'app Calendrier d'iOS ne met pas à jour un événement déjà importé : lors d'une mise à jour,
// on exporte seulement les rappels modifiés (avec de nouveaux identifiants) et on indique
// lesquels supprimer.
import { MIN, foldTimes, fmt } from './engine.js';

export const PREFIX = 'Levain · ';
const SHIFT_MIN = 5; // écart (min) à partir duquel un rappel est considéré comme déplacé

/** Rappels d'une fournée : étapes où l'on intervient, tours, pain prêt. */
export function bakeEvents(bake) {
  const out = [];
  bake.steps.forEach((s, i) => {
    if (s.completedAt) return;
    if (s.active || s.notify) out.push({ key: `s${i}`, title: s.title, desc: s.detail, start: s.start, minutes: 10 });
    if (s.folds) {
      const offs = i === bake.current ? bake.foldOffsets || {} : {};
      foldTimes(s, offs).forEach((t, k) => {
        if (i === bake.current && k < (bake.foldsDone || 0)) return;
        out.push({ key: `s${i}f${k}`, title: `Pointage – Tour ${k + 1}`, desc: 'Mains mouillées, rabattre la pâte sur elle-même, puis couvrir', start: t, minutes: 5 });
      });
    }
  });
  const last = bake.steps[bake.steps.length - 1];
  out.push({ key: 'end', title: 'Pain prêt', desc: 'Défourner et laisser refroidir 1 h sur une grille', start: last.end, minutes: 30 });
  return out.sort((a, b) => a.start - b.start);
}

/** Différences entre les rappels actuels et ceux déjà exportés (seulement ceux à venir). */
export function calendarDiff(bake, now = Date.now()) {
  const cal = bake.calendar;
  const cur = bakeEvents(bake).filter((e) => e.start > now);
  if (!cal) return { exported: false, changed: [], added: cur, removed: [], toDelete: [], toAdd: cur };
  const old = cal.events || {};
  const changed = [], added = [];
  for (const e of cur) {
    const o = old[e.key];
    if (!o) added.push(e);
    else if (Math.abs(o.start - e.start) >= SHIFT_MIN * MIN) changed.push({ ...e, oldStart: o.start, oldTitle: o.title });
  }
  const keys = new Set(cur.map((e) => e.key));
  const removed = Object.entries(old)
    .filter(([k, o]) => !keys.has(k) && o.start > now && !isDoneKey(bake, k))
    .map(([key, o]) => ({ key, title: o.title, oldStart: o.start }));
  return {
    exported: true, changed, added, removed,
    toDelete: [...changed.map((c) => ({ title: c.oldTitle || c.title, start: c.oldStart })), ...removed.map((r) => ({ title: r.title, start: r.oldStart }))]
      .sort((a, b) => a.start - b.start),
    toAdd: [...changed, ...added].sort((a, b) => a.start - b.start),
  };
}

// Un rappel disparu parce que l'étape ou le tour est fait n'est pas « à supprimer ».
function isDoneKey(bake, key) {
  const m = /^s(\d+)(?:f(\d+))?$/.exec(key);
  if (!m) return false;
  const i = +m[1];
  if (bake.steps[i]?.completedAt) return true;
  if (m[2] != null && i === bake.current && +m[2] < (bake.foldsDone || 0)) return true;
  return false;
}

export const needsUpdate = (bake, now = Date.now()) => {
  if (!bake.calendar) return false;
  const d = calendarDiff(bake, now);
  return d.toDelete.length > 0 || d.toAdd.length > 0;
};

// ───────────── Format iCalendar (RFC 5545) ─────────────
const pad = (n) => String(n).padStart(2, '0');
export const icsDate = (ms) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
};
export const icsEscape = (s = '') => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Plie les lignes à 75 octets (UTF-8), comme l'exige le format. */
export function fold(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts = [];
  let cur = '', size = 0, limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > limit) { parts.push(cur); cur = ''; size = 0; limit = 74; }
    cur += ch; size += n;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

export function toICS(bake, events, rev = 0, now = Date.now()) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Levain//Web app//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Levain'];
  for (const e of events) {
    L.push('BEGIN:VEVENT',
      `UID:${bake.id}-${e.key}-r${rev}@levain`,
      `DTSTAMP:${icsDate(now)}`,
      `DTSTART:${icsDate(e.start)}`,
      `DTEND:${icsDate(e.start + e.minutes * MIN)}`,
      `SUMMARY:${icsEscape(PREFIX + e.title)}`,
      `DESCRIPTION:${icsEscape([bake.recipeName, e.desc].filter(Boolean).join(' — '))}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${icsEscape(PREFIX + e.title)}`, 'END:VALARM',
      'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

/** Mémo des rappels exportés, à enregistrer dans la fournée après l'export. */
export function recordExport(bake, events, full) {
  const prev = full || !bake.calendar ? {} : { ...(bake.calendar.events || {}) };
  const d = full ? null : calendarDiff(bake);
  if (d) d.removed.forEach((r) => delete prev[r.key]);
  for (const e of events) prev[e.key] = { start: e.start, title: e.title };
  return { rev: (bake.calendar?.rev ?? -1) + 1, exportedAt: Date.now(), events: prev };
}

export const describe = (e) => `${PREFIX}${e.title} · ${fmt.day(e.start)} ${fmt.time(e.start)}`;
