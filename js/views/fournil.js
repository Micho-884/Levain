// Mon fournil : galerie des réalisations (plusieurs photos par pain) et détail d'une réalisation.
import { html, useState, useRef, useEffect } from '../ui.js';
import * as E from '../engine.js';
import { useApp, update, byId, doneBakes, deleteBake } from '../state.js';
import { Icon, Back, Loaf, palette, Sheet, go, toast } from '../components.js';
import { openSheet } from '../sheets.js';
import { PhotoImg } from './photo.js';
import { PhotoButtons, ReviewSheet } from './bake.js';

const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const when = (b) => b.finishedAt || b.createdAt;

// ───────────── Photos qui défilent ─────────────
function Dots({ n, i, light = true }) {
  return html`<div class="row" style="gap:4px" aria-hidden="true">${Array.from({ length: n }, (_, k) => html`<span style=${`width:${k === i ? 12 : 5}px;height:5px;border-radius:3px;background:${light ? (k === i ? '#fff' : 'rgba(255,255,255,.5)') : (k === i ? 'var(--accent)' : '#D9CDBD')}`}></span>`)}</div>`;
}

/**
 * Bandeau de photos à faire défiler (glisser au doigt, ou flèches). Sans photo : l'illustration du pain.
 * onExpand(i) ajoute le bouton « plein écran » ; expandAt place ce bouton (tl, tr ou br).
 */
export function PhotoCarousel({ ids = [], name, height, kind = 'thumb', radius = 0, arrows = false, onIndex, goTo, onExpand, expandAt = 'br', tapToExpand = false }) {
  const ref = useRef(null);
  const [i, setI] = useState(0);
  const p = palette(name);
  useEffect(() => { if (goTo != null && ref.current) ref.current.scrollTo({ left: goTo * ref.current.clientWidth, behavior: 'smooth' }); }, [goTo]);
  if (!ids.length) {
    return html`<div style=${`height:${height}px;border-radius:${radius}px;display:grid;place-items:center;background:${p.bg}`}><${Loaf} name=${name} w=${Math.min(260, height * 1.1)} h=${Math.min(172, height * 0.72)} /></div>`;
  }
  const onScroll = (e) => {
    const k = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth);
    if (k !== i) { setI(k); onIndex?.(k); }
  };
  const step = (d) => ref.current?.scrollTo({ left: Math.max(0, Math.min(ids.length - 1, i + d)) * ref.current.clientWidth, behavior: 'smooth' });
  const pos = { tl: 'top:8px;left:8px', tr: 'top:8px;right:8px', br: 'bottom:10px;right:10px' }[expandAt];
  const counterRight = onExpand && expandAt === 'tr' ? 54 : 8;
  return html`<div style="position:relative">
    <div ref=${ref} class="carousel" style=${`height:${height}px;border-radius:${radius}px${tapToExpand ? ';cursor:zoom-in' : ''}`} onScroll=${onScroll} onClick=${tapToExpand && onExpand ? () => onExpand(i) : null}>
      ${ids.map((id) => html`<${PhotoImg} id=${id} kind=${kind} style=${`height:${height}px`} cls="carousel-img" />`)}
    </div>
    ${arrows && ids.length > 1 && html`
      ${i > 0 && html`<button class="carousel-arrow" style="left:10px" aria-label="Photo précédente" onClick=${(e) => { e.preventDefault(); step(-1); }}><${Icon} name="left" size=${18} /></button>`}
      ${i < ids.length - 1 && html`<button class="carousel-arrow" style="right:10px" aria-label="Photo suivante" onClick=${(e) => { e.preventDefault(); step(1); }}><${Icon} name="chev" size=${18} /></button>`}`}
    ${ids.length > 1 && html`<span class="pill" style=${`position:absolute;top:8px;right:${counterRight}px;background:rgba(30,20,12,.62);color:#fff;border:0;pointer-events:none`}><${Icon} name="image" size=${13} />${arrows ? `${i + 1} / ${ids.length}` : ids.length}</span>`}
    ${ids.length > 1 && !arrows && html`<div style="position:absolute;right:10px;bottom:10px;pointer-events:none"><${Dots} n=${ids.length} i=${i} /></div>`}
    ${onExpand && html`<button class="expand-btn" style=${pos} aria-label="Afficher en plein écran" onClick=${(e) => { e.preventDefault(); e.stopPropagation(); onExpand(i); }}><${Icon} name="expand" size=${16} /></button>`}
  </div>`;
}

// ───────────── Galerie ─────────────
const full = (b, k) => openViewer({ ids: b.photoIds, start: k, title: b.recipeName, sub: E.fmt.day(when(b)) });

function Tile({ b, height }) {
  return html`<a href=${'#/realisation/' + b.id} class="gtile" aria-label=${`${b.recipeName}, ${E.fmt.day(when(b))}`}>
    <${PhotoCarousel} ids=${b.photoIds} name=${b.recipeName} height=${height} radius=${16} onExpand=${b.photoIds?.length ? (k) => full(b, k) : null} expandAt="tl" />
    <div class="gcap"><p class="small semi" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${b.recipeName}</p><p class="xs" style="opacity:.85">${E.fmt.day(when(b))}</p></div>
  </a>`;
}

export function Fournil() {
  const st = useApp();
  const all = doneBakes(st);
  const [filter, setFilter] = useState('all');
  const names = [...new Set(all.map((b) => b.recipeName))];
  const list = all.filter((b) => (filter === 'all' ? true : filter === 'photos' ? b.photoIds?.length : b.recipeName === filter));
  const nPhotos = all.reduce((a, b) => a + (b.photoIds?.length || 0), 0);
  const [hero, ...rest] = list;
  const cols = [[], []];
  rest.forEach((b, k) => cols[k % 2].push([b, (k % 4 === 0 || k % 4 === 3) ? 200 : 150]));
  const chip = (v, l) => html`<button type="button" class=${'chip round' + (filter === v ? ' on' : '')} aria-pressed=${filter === v ? 'true' : 'false'} onClick=${() => setFilter(v)}>${l}</button>`;
  return html`<main class="screen">
    <div class="between" style="align-items:flex-end">
      <div><p class="small muted">${plural(all.length, 'fournée')} · ${plural(nPhotos, 'photo')}</p><h1>Mon fournil</h1></div>
      ${all.length > 0 && html`<button class="iconbtn fill" aria-label="Ajouter des photos" onClick=${() => openSheet(AddPhotosSheet, { bakeId: all[0].id })}><${Icon} name="camera" /></button>`}
    </div>
    ${!all.length && html`<section class="card stack" style="text-align:center;padding:28px 18px"><h2>Pas encore de réalisation</h2>
      <p class="small muted">Vos pains apparaîtront ici à la fin de chaque production, avec leurs photos et vos commentaires.</p></section>`}
    ${hero && html`<a href=${'#/realisation/' + hero.id} class="gtile" style="border-radius:22px">
      <${PhotoCarousel} ids=${hero.photoIds} name=${hero.recipeName} height=${230} kind="full" radius=${22} onExpand=${hero.photoIds?.length ? (k) => full(hero, k) : null} expandAt="tr" />
      <span class="pill" style="position:absolute;top:12px;left:12px;background:var(--accent);color:#fff;border:0">${filter === 'all' ? 'Dernière fournée' : 'La plus récente'}</span>
      <div class="gcap" style="padding:40px 16px 14px"><p class="serif bold" style="font-size:22px">${hero.recipeName}</p>
        <p class="small" style="opacity:.9">${[E.fmt.day(when(hero)), hero.schedule === 'j1' ? 'J+1' : hero.schedule === 'direct' ? 'Direct' : ''].filter(Boolean).join(' · ')}</p></div></a>`}
    ${all.length > 1 && html`<div class="hscroll" style="margin:0 -16px;padding:0 16px">${chip('all', 'Toutes')}${names.map((n) => chip(n, n))}${nPhotos > 0 && chip('photos', 'Avec photos')}</div>`}
    ${rest.length > 0 && html`<div class="grid2" style="align-items:start">${cols.map((c) => html`<div class="stack" style="gap:12px">${c.map(([b, h]) => html`<${Tile} b=${b} height=${h} />`)}</div>`)}</div>`}
    ${filter !== 'all' && !list.length && html`<p class="small muted">Aucune réalisation pour ce filtre.</p>`}
    <a class="card row" href="#/fournil/farines" style="text-decoration:none;color:inherit;gap:10px;margin-top:4px">
      <span style="color:var(--accent)"><${Icon} name="wheat" /></span><span class="grow semi">Mes farines</span><span class="small muted">${st.flours.length}</span><${Icon} name="chev" size=${16} /></a>
  </main>`;
}

function AddPhotosSheet({ bakeId, onClose }) {
  const st = useApp();
  const [id, setId] = useState(bakeId);
  const bakes = doneBakes(st).slice(0, 12);
  return html`<${Sheet} onClose=${onClose} label="Ajouter des photos">
    <h2 style="font-size:22px">Ajouter des photos</h2>
    <label class="field"><span>Pour la fournée</span><select class="input" onChange=${(e) => setId(e.target.value)}>
      ${bakes.map((b) => html`<option value=${b.id} selected=${b.id === id}>${b.recipeName} · ${E.fmt.day(when(b))}</option>`)}</select></label>
    <${PhotoButtons} bakeId=${id} onAdded=${() => { onClose(); go('#/realisation/' + id); }} />
  </${Sheet}>`;
}

// ───────────── Détail d'une réalisation ─────────────
function ovenTemps(b, r) {
  const ph = b.bakePhases?.length ? b.bakePhases : r?.bakeSteps;
  let t = ph?.length ? ph.map((p) => +p.temp) : [...(b.steps.find((s) => s.role === 'bake')?.detail || '').matchAll(/(\d{3})\s?°C/g)].map((m) => +m[1]);
  t = t.filter((v, k) => v && v !== t[k - 1]);
  return t.length ? t.join(' → ') + ' °C' : '—';
}

/** Récit : une ligne par étape, avec ce qui s'est réellement passé. */
function storyRows(b) {
  // le pH du levain se mesure en l'incorporant à la pâte ; à défaut, au rafraîchi
  let firstPH = b.steps.findIndex((s) => s.measurePH && (s.role === 'mix' || s.role === 'autolyse'));
  if (firstPH < 0) firstPH = b.steps.findIndex((s) => s.measurePH);
  const rows = b.steps.map((s, i) => {
    const logs = (b.log || []).filter((l) => (l.step != null ? l.step === i : l.text?.startsWith(s.title + ' ')));
    const flags = [];
    logs.forEach((l) => {
      if (l.kind === 'duration' || (!l.kind && / : [+-]\d+ min/.test(l.text))) {
        const m = l.minutes ?? +(/ : ([+-]?\d+) min/.exec(l.text)?.[1] || 0);
        flags.push({ t: `${m > 0 ? '+' : ''}${m} min`, warn: true });
      } else if (l.kind === 'snooze' || l.kind === 'fold' || (!l.kind && /reporté/.test(l.text))) {
        flags.push({ t: l.kind === 'fold' ? `Rabat reporté` : `Reporté de ${l.minutes ?? /(\d+) min/.exec(l.text)?.[1]} min`, warn: true });
      }
    });
    let ph = null;
    if (i === firstPH && b.phStarter != null) ph = ['lev', b.phStarter, 'levain'];
    if (s.role === 'bulk' && b.phEndBulk != null) ph = ['bulk', b.phEndBulk, 'fin de pointage'];
    flags.sort((x, y) => (y.t.startsWith('+') || y.t.startsWith('-')) - (x.t.startsWith('+') || x.t.startsWith('-')));
    if (ph) flags.push({ t: `pH ${E.fmt.ph(ph[1])}`, warn: ['low', 'high'].includes(E.phStatus(ph[0], ph[1])) });
    const photos = Object.entries(b.photoSteps || {}).filter(([, k]) => k === i).map(([id]) => id);
    const notes = logs.filter((l) => l.kind !== 'done' || Math.abs(l.minutes || 0) >= 15).map((l) => l.text);
    const color = s.role === 'feed' || s.cold || s.role === 'takeout' ? 'var(--blue)' : 'var(--accent)';
    return { key: 's' + i, at: s.start, title: s.title, color, detail: [s.detail, E.fmt.dur(E.stepMinutes(s))].filter(Boolean).join(' · '), flags, notes, photos, ph };
  });
  const last = b.steps[b.steps.length - 1];
  const real = (last.end - b.steps[0].start) / E.MIN;
  const planned = b.steps.reduce((a, s) => a + (s.origMinutes ?? s.minutes), 0);
  const fl = b.phBread != null ? [{ t: `pH ${E.fmt.ph(b.phBread)}`, warn: ['low', 'high'].includes(E.phStatus('bread', b.phBread)) }] : [];
  rows.push({ key: 'end', at: last.end, title: 'Pain prêt', color: 'var(--green)', flags: fl, notes: [], photos: [],
    detail: `Durée totale ${E.fmt.dur(Math.round(real))}${Math.abs(real - planned) >= 5 ? ` (prévue ${E.fmt.dur(planned)})` : ''}`, ph: b.phBread != null ? ['bread', b.phBread, 'pain'] : null });
  return rows;
}

function StoryRow({ row, open, onToggle, last }) {
  const flag = (f) => html`<span class="pill" style=${`padding:2px 8px;font-size:11px;border:0;${f.warn ? 'background:#FDF1E7;color:var(--warn)' : 'background:#E6F0E1;color:var(--green)'}`}>${f.t}</span>`;
  return html`<div class="story-row" style=${last ? 'border-bottom:0' : ''}>
    <button type="button" class="story-head" aria-expanded=${open ? 'true' : 'false'} onClick=${onToggle}>
      <span class="num bold small" style="text-align:right">${E.fmt.time(row.at)}</span>
      <span style=${`width:10px;height:10px;border-radius:5px;background:${row.color};margin-top:5px`}></span>
      <span class="row wrap" style="gap:6px;min-width:0"><span class=${'small' + (open ? ' semi' : '')} style="font-size:14px">${row.title}</span>${(open ? row.flags : row.flags.slice(0, 1)).map(flag)}</span>
      <span class="muted"><${Icon} name=${open ? 'up' : 'down'} size=${16} /></span>
    </button>
    ${open && html`<div style="padding:0 0 10px 66px" class="stack">
      ${row.detail && html`<p class="xs muted" style="line-height:1.4">${row.detail}</p>`}
      ${row.ph && html`<p class="xs" style="line-height:1.4">pH ${row.ph[2]} : <b>${E.fmt.ph(row.ph[1])}</b> <span class="muted">(repère ${E.METHOD.ph[row.ph[0]].map((v) => E.fmt.ph(v)).join('–')})</span></p>`}
      ${row.notes.map((t) => html`<p class="xs" style="line-height:1.4;background:#FBF4EA;border-radius:10px;padding:6px 8px">${t}</p>`)}
      ${row.photos.length > 0 && html`<div class="hscroll">${row.photos.map((id) => html`<${PhotoImg} id=${id} style="width:72px;height:56px;object-fit:cover;border-radius:10px;flex-shrink:0" />`)}</div>`}
    </div>`}
  </div>`;
}

export function Realisation({ id }) {
  const st = useApp();
  const b = byId(st.bakes, id);
  const [openRows, setOpen] = useState(() => new Set());
  const [all, setAll] = useState(false);
  const [goTo, setGoTo] = useState(null);
  const [cur, setCur] = useState(0);
  if (!b) return html`<main class="screen"><${Back} to="#/fournil" label="Mon fournil" /><p>Réalisation introuvable.</p></main>`;
  const r = byId(st.recipes, b.recipeId);
  const photos = b.photoIds || [];
  const k = E.proofIndex(b.steps), proof = k >= 0 ? b.steps[k] : null;
  const bake = b.steps.find((s) => s.role === 'bake');
  const total = (b.steps[b.steps.length - 1].end - b.steps[0].start) / E.MIN;
  const pieces = b.pieces ?? r?.pieces, weight = b.pieceWeight ?? r?.pieceWeight;
  const rows = storyRows(b);
  const isOpen = (key) => all || openRows.has(key);
  const toggle = (key) => { const s = new Set(all ? rows.map((x) => x.key) : openRows); s.has(key) ? s.delete(key) : s.add(key); setAll(false); setOpen(s); };
  let lastDay = '';
  const share = async () => {
    const text = [`${b.recipeName} — ${E.fmt.long(when(b))}`, `Hydratation ${E.fmt.pct(b.hydration)} · levain ${E.fmt.pct(b.levainPct)}`, b.notes, b.nextTime && 'La prochaine fois : ' + b.nextTime].filter(Boolean).join('\n');
    try {
      let files = [];
      if (photos[cur]) { const ph = await (await import('../store.js')).getPhoto(photos[cur]); if (ph) files = [new File([ph.full], 'pain.jpg', { type: 'image/jpeg' })]; }
      if (navigator.share) await navigator.share(files.length && navigator.canShare?.({ files }) ? { title: b.recipeName, text, files } : { title: b.recipeName, text });
      else { await navigator.clipboard.writeText(text); toast('Texte copié'); }
    } catch { /* partage annulé */ }
  };
  const metric = (l, v, sub) => html`<div class="tile"><p class="lab">${l}</p><p class="val" style="white-space:normal;overflow:visible;line-height:1.2">${v}</p>${sub && html`<p class="lab">${sub}</p>`}</div>`;
  return html`<main class="screen">
    <div class="between"><${Back} to="#/fournil" label="Mon fournil" />
      <div class="row" style="gap:6px">
        <button class="iconbtn" aria-label="Partager" onClick=${share}><${Icon} name="share" size=${18} /></button>
        <button class="iconbtn" aria-label="Modifier mes commentaires et mesures" onClick=${() => openSheet(ReviewSheet, { bakeId: id })}><${Icon} name="pencil" size=${18} /></button>
        <button class="iconbtn" aria-label="Supprimer la réalisation" style="color:var(--danger)" onClick=${async () => { if (confirm('Supprimer cette réalisation et ses photos ?')) { await deleteBake(id); go('#/fournil'); } }}><${Icon} name="trash" size=${18} /></button>
      </div></div>
    <div style="margin:0 -16px"><${PhotoCarousel} ids=${photos} name=${b.recipeName} height=${270} kind="full" arrows tapToExpand onIndex=${setCur} goTo=${goTo} onExpand=${photos.length ? (k) => openViewer({ ids: photos, start: k, title: b.recipeName, sub: E.fmt.day(when(b)) }) : null} /></div>
    ${photos.length > 1 && html`<div class="row" style="justify-content:center;margin-top:-4px"><${Dots} n=${photos.length} i=${cur} light=${false} /></div>`}
    <div class="hscroll">
      ${photos.map((pid, n) => html`<button type="button" aria-label=${'Photo ' + (n + 1)} onClick=${() => setGoTo(n)} style=${`border:0;padding:0;background:none;border-radius:10px;flex-shrink:0;${n === cur ? 'outline:2px solid var(--accent);outline-offset:1px' : 'opacity:.85'}`}>
        <${PhotoImg} id=${pid} style="width:56px;height:44px;object-fit:cover;border-radius:10px;display:block" /></button>`)}
      <button type="button" aria-label="Ajouter des photos" onClick=${() => openSheet(AddPhotosSheet, { bakeId: id })} style="width:56px;height:44px;border-radius:10px;border:1.5px dashed #CDBFAE;background:none;color:var(--muted);display:grid;place-items:center;flex-shrink:0"><${Icon} name="camera" size=${18} /></button>
    </div>
    <div><h1 style="font-size:28px">${b.recipeName}</h1>
      <p class="small muted">${[E.fmt.day(when(b)), b.schedule === 'j1' ? 'J+1' : b.schedule === 'direct' ? 'Direct' : '', pieces && weight ? `${plural(pieces, 'pièce')} de ${E.fmt.grams(weight)}` : ''].filter(Boolean).join(' · ')}</p></div>
    <div class="grid3">
      ${metric('Hydratation', E.fmt.pct(b.hydration))}
      ${metric('Levain', E.fmt.pct(b.levainPct))}
      ${metric('Cuisson', bake ? E.fmt.dur(E.stepMinutes(bake)) : '—')}
      ${metric('Four', ovenTemps(b, r))}
      ${metric('Durée totale', E.fmt.dur(Math.round(total)))}
      ${metric('Apprêt', proof ? E.fmt.dur(E.stepMinutes(proof)) : '—', proof ? (proof.cold ? 'au frigo' : 'à température ambiante') : '')}
    </div>
    <section class="card stack" style="gap:6px">
      <div class="between"><h3>Mes notes</h3><button class="link" onClick=${() => openSheet(ReviewSheet, { bakeId: id })}>${b.notes || b.nextTime ? 'Modifier' : 'Ajouter'}</button></div>
      ${b.tags?.length > 0 && html`<div class="row wrap" style="gap:6px">${b.tags.map((t) => html`<span class="pill green">${t}</span>`)}</div>`}
      ${b.notes ? html`<p class="small" style="line-height:1.45">${b.notes}</p>` : !b.nextTime && html`<p class="small muted">Pas encore de commentaire.</p>`}
      ${b.nextTime && html`<p class="small" style="line-height:1.45"><b>La prochaine fois :</b> ${b.nextTime}</p>`}
    </section>
    <section class="card" style="padding:12px 14px 4px">
      <div class="between"><h3>Récit de la fournée</h3><button class="link" onClick=${() => { setAll(!all); setOpen(new Set()); }}>${all ? 'Tout replier' : 'Tout afficher'}</button></div>
      ${rows.map((row, n) => {
        const d = E.fmt.weekday(row.at) + ' ' + E.fmt.day(row.at).split(' ').slice(1).join(' ');
        const head = d !== lastDay ? html`<p class="over muted" style="margin-top:8px">${E.fmt.day(row.at)}</p>` : null;
        lastDay = d;
        return html`${head}<${StoryRow} row=${row} open=${isOpen(row.key)} onToggle=${() => toggle(row.key)} last=${n === rows.length - 1} />`;
      })}
    </section>
    ${r ? html`<a class="btn primary" href=${'#/production/nouvelle?r=' + r.id}><${Icon} name="redo" size=${20} />Refaire cette recette</a>`
      : html`<p class="xs muted" style="text-align:center">La recette de ce pain a été supprimée.</p>`}
  </main>`;
}

// ───────────── Mes farines ─────────────
export function FloursPage() {
  const st = useApp();
  const bakes = doneBakes(st);
  return html`<main class="screen">
    <div class="between"><${Back} to="#/fournil" label="Mon fournil" /><a class="iconbtn fill" href="#/fournil/farine/nouvelle" aria-label="Ajouter une farine"><${Icon} name="plus" /></a></div>
    <h1>Mes farines</h1>
    ${!st.flours.length && html`<p class="small muted">Ajoutez vos farines (moulin, lot, date d’ouverture) pour savoir laquelle a servi à chaque pain.</p>`}
    ${st.flours.map((f) => {
      const used = bakes.filter((b) => b.flourId === f.id).length;
      return html`<a class="card row" href=${'#/fournil/farine/' + f.id} style="text-decoration:none;color:inherit;gap:12px">
        <span class="bold small" style="width:46px;height:46px;border-radius:12px;display:grid;place-items:center;background:#EBD9BF;color:#6B3A12;flex-shrink:0">${E.flourLabel(f.kind)}</span>
        <div class="grow"><p class="semi">${f.name}</p><p class="xs muted">${[f.mill, f.lot && 'lot ' + f.lot].filter(Boolean).join(' · ')}</p>
          ${f.openedAt && html`<p class="xs muted">Ouverte le ${E.fmt.day(f.openedAt).toLowerCase()}${f.remaining ? ' · reste ≈ ' + E.fmt.grams(f.remaining) : ''}</p>`}</div>
        <p class="xs muted">${plural(used, 'fournée')}</p></a>`;
    })}
  </main>`;
}

// ───────────── Plein écran ─────────────
let viewerHost = null;
/** Ouvre la visionneuse : { ids, start, title, sub }. */
export function openViewer(props) { viewerHost?.(props); }

/** Une photo zoomable : pincer, double-toucher, déplacer quand elle est agrandie. */
function ZoomPhoto({ id, active, onZoom }) {
  const [z, setZ] = useState({ s: 1, x: 0, y: 0 });
  const pts = useRef(new Map());
  const g = useRef(null);
  const lastTap = useRef(0);
  useEffect(() => { if (!active) setZ({ s: 1, x: 0, y: 0 }); }, [active]);
  useEffect(() => { onZoom?.(z.s > 1.01); }, [z.s > 1.01]);
  const clamp = (v) => ({ ...v, s: Math.min(4, Math.max(1, v.s)), ...(v.s <= 1 ? { x: 0, y: 0 } : {}) });
  const down = (e) => {
    pts.current.set(e.pointerId, [e.clientX, e.clientY]);
    const p = [...pts.current.values()];
    if (p.length === 2) g.current = { d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), z };
    else if (p.length === 1) {
      const now = Date.now();
      if (now - lastTap.current < 280) {
        const r = e.currentTarget.getBoundingClientRect();
        const cx = e.clientX - r.left - r.width / 2, cy = e.clientY - r.top - r.height / 2;
        setZ(z.s > 1.01 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: -cx * 1.5, y: -cy * 1.5 });
        lastTap.current = 0;
      } else lastTap.current = now;
      g.current = { start: [e.clientX, e.clientY], z };
    }
  };
  const move = (e) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, [e.clientX, e.clientY]);
    const p = [...pts.current.values()];
    if (p.length === 2 && g.current?.d) {
      const d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
      setZ(clamp({ ...g.current.z, s: g.current.z.s * (d / g.current.d) }));
    } else if (p.length === 1 && g.current?.start && z.s > 1.01) {
      setZ({ ...g.current.z, x: g.current.z.x + e.clientX - g.current.start[0], y: g.current.z.y + e.clientY - g.current.start[1] });
    }
  };
  const up = (e) => { pts.current.delete(e.pointerId); if (pts.current.size < 2 && g.current?.d) g.current = null; if (!pts.current.size) setZ((v) => clamp(v)); };
  return html`<div class="viewer-slide" style=${z.s > 1.01 ? 'touch-action:none' : 'touch-action:pan-x'}
      onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}>
    <div style=${`position:absolute;inset:0;transform:translate(${z.x}px,${z.y}px) scale(${z.s});transition:${pts.current.size ? 'none' : 'transform .2s'}`}>
      <${PhotoImg} id=${id} kind="full" cls="viewer-img" />
    </div>
  </div>`;
}

/** Visionneuse plein écran : fond noir, photo entière, glisser pour changer, zoom, s'adapte à l'orientation. */
export function PhotoViewer() {
  const [v, setV] = useState(null);
  const [i, setI] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const ref = useRef(null);
  const iRef = useRef(0);
  viewerHost = (p) => { setV(p); setI(p.start || 0); iRef.current = p.start || 0; setZoomed(false); };
  const close = () => setV(null);
  const goTo = (k) => { const el = ref.current; if (el && v) el.scrollTo({ left: Math.max(0, Math.min(v.ids.length - 1, k)) * el.clientWidth, behavior: 'smooth' }); };
  useEffect(() => {
    if (!v || !ref.current) return;
    const el = ref.current;
    el.scrollLeft = iRef.current * el.clientWidth;
    document.body.style.overflow = 'hidden';
    // garde la même photo à l'écran quand on pivote l'iPhone
    const keep = () => requestAnimationFrame(() => { el.scrollLeft = iRef.current * el.clientWidth; });
    const key = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') goTo(iRef.current + 1); if (e.key === 'ArrowLeft') goTo(iRef.current - 1); };
    window.addEventListener('resize', keep);
    window.addEventListener('orientationchange', keep);
    document.addEventListener('keydown', key);
    return () => { document.body.style.overflow = ''; window.removeEventListener('resize', keep); window.removeEventListener('orientationchange', keep); document.removeEventListener('keydown', key); };
  }, [v]);
  if (!v) return null;
  const share = async () => {
    try {
      const ph = await (await import('../store.js')).getPhoto(v.ids[i]);
      const file = ph && new File([ph.full], `${v.title}.jpg`, { type: 'image/jpeg' });
      if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: v.title });
      else toast('Partage de photo non disponible sur cet appareil');
    } catch { /* partage annulé */ }
  };
  return html`<div class="viewer" role="dialog" aria-modal="true" aria-label=${`Photo ${i + 1} sur ${v.ids.length} en plein écran`}>
    <div ref=${ref} class="viewer-track" style=${zoomed ? 'overflow-x:hidden' : ''}
      onScroll=${(e) => { const k = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth); if (k !== iRef.current) { iRef.current = k; setI(k); } }}>
      ${v.ids.map((id, k) => html`<${ZoomPhoto} key=${id} id=${id} active=${k === i} onZoom=${k === i ? setZoomed : null} />`)}
    </div>
    <div class="viewer-top">
      <button class="viewer-btn" aria-label="Fermer" onClick=${close}><${Icon} name="close" size=${22} /></button>
      <span class="viewer-count">${v.ids.length > 1 ? `${i + 1} / ${v.ids.length}` : ''}</span>
      <button class="viewer-btn" aria-label="Partager la photo" onClick=${share}><${Icon} name="share" size=${20} /></button>
    </div>
    ${v.ids.length > 1 && !zoomed && html`
      ${i > 0 && html`<button class="viewer-btn viewer-nav" style="left:calc(env(safe-area-inset-left) + 12px)" aria-label="Photo précédente" onClick=${() => goTo(i - 1)}><${Icon} name="left" size=${20} /></button>`}
      ${i < v.ids.length - 1 && html`<button class="viewer-btn viewer-nav" style="right:calc(env(safe-area-inset-right) + 12px)" aria-label="Photo suivante" onClick=${() => goTo(i + 1)}><${Icon} name="chev" size=${20} /></button>`}`}
    <div class="viewer-bottom" style=${zoomed ? 'opacity:0' : ''}><p class="semi">${v.title}</p><p class="xs" style="opacity:.75">${v.sub}</p>
      ${v.ids.length > 1 && html`<div class="row viewer-dots" style="gap:5px;justify-content:center;margin-top:8px">${v.ids.map((_, k) => html`<span style=${`width:${k === i ? 14 : 6}px;height:6px;border-radius:3px;background:${k === i ? '#fff' : 'rgba(255,255,255,.4)'}`}></span>`)}</div>`}</div>
  </div>`;
}
