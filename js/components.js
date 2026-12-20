// Composants d'interface réutilisables.
import { html, useState, useEffect, useRef } from './ui.js';
import * as E from './engine.js';

// ───────────── Icônes (traits) ─────────────
const P = {
  jar: '<path d="M8 3h8M9 3v3a5 5 0 0 0-3 4.6V19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8.4A5 5 0 0 0 15 6V3"/><path d="M6 13h12"/>',
  book: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h11"/>',
  dash: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  oven: '<path d="M3 15c0-5 4-8 9-8s9 3 9 8v3H3z"/><path d="M9 10l2 3M13 9l2 3"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  snooze: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  redo: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  wheat: '<path d="M12 21V9"/><path d="M12 9c-3 0-4-2-4-5 3 0 4 2 4 5zM12 9c3 0 4-2 4-5-3 0-4 2-4 5z"/><path d="M12 14c-3 0-4-2-4-5 3 0 4 2 4 5zM12 14c3 0 4-2 4-5-3 0-4 2-4 5z"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  percent: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l4 6M21 9l-4 6"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M9 12l2 2 4-4"/>',
};
export function Icon({ name, size = 20, stroke = 2, label }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${stroke}
    stroke-linecap="round" stroke-linejoin="round" aria-hidden=${label ? undefined : 'true'} role=${label ? 'img' : undefined}
    aria-label=${label} dangerouslySetInnerHTML=${{ __html: P[name] || '' }}></svg>`;
}

// ───────────── Navigation ─────────────
export const go = (hash) => { location.hash = hash; };
export function Back({ to, label }) {
  return html`<button class="back" onClick=${() => (to ? go(to) : history.back())}>‹ ${label}</button>`;
}

const TABS = [
  ['#/production', 'Production', 'dash'], ['#/levain', 'Levain', 'jar'], ['#/recettes', 'Recettes', 'book'],
  ['#/fournil', 'Mon fournil', 'oven'],
];
export function TabBar({ route }) {
  const alias = { planning: 'production', fournee: 'production', realisation: 'fournil', reglages: 'production' };
  const seg = route.split('/')[1] || 'production';
  const top = '#/' + (alias[seg] || seg);
  return html`<nav class="tabbar" aria-label="Onglets">
    ${TABS.map(([h, l, i]) => html`<a href=${h} aria-current=${top === h ? 'page' : undefined}><${Icon} name=${i} size=${24} stroke=${1.8} />${l}</a>`)}
  </nav>`;
}

// ───────────── Feuilles ─────────────
export function Sheet({ onClose, children, full, label }) {
  const ref = useRef(null);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', k);
    ref.current?.querySelector('button, input, a')?.focus({ preventScroll: true });
    return () => document.removeEventListener('keydown', k);
  }, []);
  return html`<div class="scrim" onClick=${(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
    <section ref=${ref} class=${'sheet' + (full ? ' full' : '')} role="dialog" aria-modal="true" aria-label=${label}>
      ${!full && html`<div class="grab" aria-hidden="true"></div>`}
      ${children}
    </section>
  </div>`;
}

// ───────────── Contrôles ─────────────
export function Stepper({ value, onChange, step = 1, min = -Infinity, max = Infinity, format = (v) => v, label }) {
  return html`<div class="stepper" role="group" aria-label=${label}>
    <button type="button" aria-label="Moins" onClick=${() => onChange(Math.max(min, +(value - step).toFixed(2)))}>−</button>
    <output>${format(value)}</output>
    <button type="button" aria-label="Plus" onClick=${() => onChange(Math.min(max, +(value + step).toFixed(2)))}>+</button>
  </div>`;
}
export function Switch({ on, onChange, label }) {
  return html`<button type="button" class="switch" role="switch" aria-checked=${on ? 'true' : 'false'} aria-label=${label} onClick=${() => onChange(!on)}></button>`;
}
export function Chips({ options, value, onChange, label = (o) => o, eq = (a, b) => a === b, compact }) {
  return html`<div class="chips" role="radiogroup">
    ${options.map((o) => html`<button type="button" role="radio" aria-checked=${eq(o, value) ? 'true' : 'false'}
      class=${'chip' + (eq(o, value) ? ' on' : '')} style=${compact ? 'flex:0 0 auto' : ''} onClick=${() => onChange(o)}>${label(o)}</button>`)}
  </div>`;
}
export function Segment({ options, value, onChange }) {
  return html`<div class="segment" style=${`grid-template-columns:repeat(${options.length},minmax(0,1fr))`} role="tablist">
    ${options.map(([v, l]) => html`<button type="button" role="tab" aria-selected=${v === value ? 'true' : 'false'} class=${v === value ? 'on' : ''} onClick=${() => onChange(v)}>${l}</button>`)}
  </div>`;
}
export function Radio({ on, title, sub, onClick }) {
  return html`<button type="button" role="radio" aria-checked=${on ? 'true' : 'false'} class=${'radio' + (on ? ' on' : '')} onClick=${onClick}>
    <span class="dot" aria-hidden="true"></span>
    <span class="stack" style="gap:2px"><span class="semi">${title}</span>${sub && html`<span class="small muted">${sub}</span>`}</span>
  </button>`;
}
/** Champ décimal (accepte la virgule). */
export function DecimalInput({ value, onChange, placeholder = '—', label, width = 76 }) {
  const [t, setT] = useState(value != null ? E.fmt.ph(value) : '');
  useEffect(() => { if (value == null && t !== '') setT(''); }, [value]);
  return html`<input class="input" inputmode="decimal" aria-label=${label} placeholder=${placeholder} value=${t}
    style=${`width:${width}px;text-align:center;font-weight:700`}
    onInput=${(e) => { setT(e.target.value); onChange(E.fmt.parseDecimal(e.target.value)); }} />`;
}
export function Stars({ value, onChange, size = 26 }) {
  return html`<div class="row" style="gap:4px" role=${onChange ? 'radiogroup' : 'img'} aria-label=${`Note : ${value} sur 5`}>
    ${[1, 2, 3, 4, 5].map((i) => onChange
      ? html`<button type="button" aria-label=${`${i} étoile${i > 1 ? 's' : ''}`} style=${`border:0;background:none;padding:2px;font-size:${size}px;color:var(--accent);line-height:1`} onClick=${() => onChange(i === value ? 0 : i)}>${i <= value ? '★' : '☆'}</button>`
      : html`<span style=${`font-size:${size}px;color:var(--accent)`} aria-hidden="true">${i <= value ? '★' : '☆'}</span>`)}
  </div>`;
}

// ───────────── Illustrations ─────────────
export function palette(name = '') {
  const n = name.toLowerCase();
  if (n.includes('seigle')) return { crust: '#5E3A20', top: '#7D5232', bg: '#E2D6C8', rx: 52, ry: 24 };
  if (n.includes('baguette')) return { crust: '#C17A35', top: '#DFA060', bg: '#EEE0C6', rx: 56, ry: 16 };
  if (n.includes('complet') || n.includes('graine')) return { crust: '#8F5528', top: '#AC6E3A', bg: '#E8DCC4', rx: 46, ry: 28 };
  if (n.includes('fougasse')) return { crust: '#B9843F', top: '#D7A55E', bg: '#E6DFC4', rx: 54, ry: 20 };
  return { crust: '#B86A2E', top: '#D4904F', bg: '#EBD9BF', rx: 50, ry: 26 };
}
export function Loaf({ name, w = 66, h = 44 }) {
  const p = palette(name);
  return html`<svg width=${w} height=${h} viewBox="0 0 120 80" aria-hidden="true"><ellipse cx="60" cy="48" rx=${p.rx} ry=${p.ry} fill=${p.crust}/><ellipse cx="60" cy="45" rx=${p.rx - 4} ry=${p.ry - 4} fill=${p.top}/><path d="M32 40q28-14 56 0" stroke="#F3D9B1" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
}
export function Jar({ w = 52, h = 64 }) {
  return html`<svg width=${w} height=${h} viewBox="0 0 56 68" aria-hidden="true"><rect x="14" y="2" width="28" height="8" rx="3" fill="#A8481A"/><path d="M10 12h36v46a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8z" fill="#EFE6D8" stroke="#2A2118" stroke-width="2"/><path d="M12 30h32v28a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6z" fill="#E9D3AE"/><circle cx="22" cy="44" r="2.5" fill="#FFFDF9"/><circle cx="33" cy="52" r="2" fill="#FFFDF9"/><circle cx="30" cy="38" r="1.5" fill="#FFFDF9"/></svg>`;
}

// ───────────── Courbe de pousse ─────────────
export function RiseChart({ input, reference, measures = [], start, maxHours = 14, height = 150 }) {
  const W = 320, H = height, x0 = 30, x1 = W - 6, yTop = 14, yBot = H - 20;
  const X = (t) => x0 + (t / maxHours) * (x1 - x0);
  const Y = (v) => Math.max(yTop - 6, yBot - ((v - 1) / 1.6) * (yBot - yTop));
  const path = (i) => E.curve(i, maxHours, 0.25).map(([t, v], k) => (k ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ');
  const p = E.peakHours(input), v = E.peakRise(input);
  const ticks = [];
  for (let t = 0; t <= maxHours; t += maxHours > 12 ? 4 : 2) ticks.push(t);
  const peakLabel = 'Pic ×' + E.fmt.num(v) + (start ? ' · ' + E.fmt.time(start + p * E.HOUR) : '');
  const lx = Math.min(X(p) + 8, W - 112);
  return html`<svg viewBox=${`0 0 ${W} ${H}`} width="100%" role="img" aria-label=${`Courbe de pousse : pic ×${E.fmt.num(v)} après ${E.fmt.durH(p)}`} style="display:block">
    <line x1=${x0} y1=${Y(1)} x2=${x1} y2=${Y(1)} stroke="#E6DCCD"/>
    <line x1=${x0} y1=${Y(2)} x2=${x1} y2=${Y(2)} stroke="#E6DCCD" stroke-dasharray="4 4"/>
    <text x="2" y=${Y(1) + 4} font-size="10" fill="#6B5E50">×1</text>
    <text x="2" y=${Y(2) + 4} font-size="10" fill="#6B5E50">×2</text>
    ${ticks.map((t) => html`<text x=${X(t) - 6} y=${H - 4} font-size="10" fill="#6B5E50">${t} h</text>`)}
    ${reference && html`<path d=${path(reference)} fill="none" stroke="#9C8F80" stroke-width="2" stroke-dasharray="5 4"/>`}
    <path d=${path(input)} fill="none" stroke="#A8481A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    ${measures.map((m) => html`<circle cx=${X(m.h)} cy=${Y(m.rise)} r="4" fill="#1F5A7A"/>`)}
    ${p <= maxHours && html`<circle cx=${X(p)} cy=${Y(v)} r="5" fill="#A8481A" stroke="#FFFDF9" stroke-width="2"/>
      <text x=${lx} y=${Math.max(11, Y(v) - 8)} font-size="11" font-weight="600" fill="#2A2118">${peakLabel}</text>`}
  </svg>`;
}

// ───────────── Planning ─────────────
export function Timeline({ steps, current, compact, kitchen, foldOffsets = {}, foldsDone = 0 }) {
  const wi = kitchen != null ? E.waterStepIndex(steps) : -1;
  return html`<div class="tl">
    ${steps.flatMap((s, i) => {
      const done = !!s.completedAt;
      const color = done ? 'var(--green)' : i === current ? 'var(--accent)' : (['takeOut', 'feed', 'proof'].includes(s.role) ? 'var(--blue)' : 'var(--accent)');
      const sub = s.quiet ? 'Tombe la nuit · ' + E.fmt.dur(E.stepMinutes(s)) : [s.detail, i === wi && !done ? `eau à ${E.fmt.num(Math.round(E.waterTemp(kitchen)))} °C` : null, E.fmt.dur(E.stepMinutes(s)) + (s.adjusted ? ' (ajusté)' : '')].filter(Boolean).join(' · ');
      const main = html`<div class="it" style=${compact ? 'min-height:38px' : ''}>
        <div class="tm"><p class="small bold num" style=${s.quiet ? 'color:var(--danger)' : ''}>${E.fmt.time(s.start)}</p><p class="xs muted">${E.fmt.weekday(s.start)}</p></div>
        <div class="rail"><i style=${`background:${color}`}></i><b></b></div>
        <div class="tx">
          <p class="small" style=${`font-weight:${i === current ? 700 : 600};${done ? 'text-decoration:line-through;color:var(--muted)' : ''}`}>${s.folds > 0 ? `${s.title} – Début` : s.title}</p>
          <p class="xs" style=${`color:${s.quiet ? 'var(--danger)' : s.adjusted ? 'var(--green)' : 'var(--muted)'}`}>${sub}</p>
        </div>
        ${s.measurePH && html`<span class="pill blue" style="padding:2px 6px;align-self:flex-start">pH</span>`}
      </div>`;
      if (!(s.folds > 0)) return [main];
      // tours répartis pendant l'étape, puis la fin de l'étape
      const subRow = (t, label, gone) => html`<div class="it sub">
        <div class="tm"><p class="xs bold num" style=${gone ? 'color:var(--muted)' : ''}>${E.fmt.time(t)}</p></div>
        <div class="rail"><i style=${`background:${gone ? 'var(--green)' : color}`}></i><b></b></div>
        <div class="tx"><p class="xs" style=${`font-weight:600;${gone ? 'text-decoration:line-through;color:var(--muted)' : ''}`}>${label}</p></div></div>`;
      const offs = i === current ? foldOffsets : {};
      const tours = E.foldTimes(s, offs).map((t, k) => subRow(t, `${s.title} – Tour ${k + 1}`, done || (i === current && k < foldsDone)));
      return [main, ...tours, subRow(s.end, `${s.title} – Fin`, done)];
    })}
  </div>`;
}

export function Progress({ count, current, dark }) {
  return html`<div class="progress" style=${`grid-template-columns:repeat(${count},minmax(0,1fr))`} aria-label=${`Étape ${current + 1} sur ${count}`} role="img">
    ${Array.from({ length: count }, (_, i) => html`<span style=${`background:${i < current ? (dark ? '#6FA36B' : 'var(--green)') : i === current ? 'var(--accent-bright)' : dark ? 'var(--dark-line)' : 'var(--line)'}`}></span>`)}
  </div>`;
}

export function Ring({ fraction, label, sub, size = 120, dark }) {
  const r = 78, c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));
  return html`<div style=${`position:relative;width:${size}px;height:${size}px;flex-shrink:0`}>
    <svg width=${size} height=${size} viewBox="0 0 180 180" aria-hidden="true">
      <circle cx="90" cy="90" r=${r} fill="none" stroke=${dark ? '#4A3D31' : '#EFE7DA'} stroke-width="13"/>
      <circle cx="90" cy="90" r=${r} fill="none" stroke=${sub === 'de retard' ? '#E5484D' : '#E07B3C'} stroke-width="13" stroke-linecap="round"
        stroke-dasharray=${c} stroke-dashoffset=${c * (1 - f)} transform="rotate(-90 90 90)"/>
    </svg>
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">
      <span class="serif num" style="font-size:30px;font-weight:700">${label}</span>
      <span class="xs" style=${`color:${dark ? '#CFC2B2' : 'var(--muted)'}`}>${sub}</span>
    </div>
  </div>`;
}

// ───────────── Messages ─────────────
let toastSet = null;
export function toast(text) { toastSet?.(text); }
export function Toaster() {
  const [t, setT] = useState(null);
  useEffect(() => { toastSet = (x) => { setT(x); clearTimeout(toastSet.tm); toastSet.tm = setTimeout(() => setT(null), 3200); }; }, []);
  return t && html`<div class="toast" role="status">${t}</div>`;
}

/** Repère de pH sous une saisie : rien si dans la plage, sinon un conseil en orange. */
export function PhNote({ kind, value }) {
  const st = E.phStatus(kind, value);
  if (!st || st === 'ok') return st === 'ok' ? html`<p class="xs" style="color:var(--green);padding:0 0 8px">Dans la plage repère (${E.METHOD.ph[kind].map((v) => E.fmt.ph(v)).join('–')})</p>` : null;
  return html`<p class="xs" style="color:var(--warn);padding:0 0 8px;line-height:1.4">Hors repère (${E.METHOD.ph[kind].map((v) => E.fmt.ph(v)).join('–')}) : ${E.PH_TIPS[kind][st]}</p>`;
}
