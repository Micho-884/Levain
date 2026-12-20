// Fournée : feuilles Reporter, Modifier la durée, Mesures, Enregistrer les changements, Fiche de réalisation.
import { html, useState, useRef } from '../ui.js';
import * as E from '../engine.js';
import { S, useApp, byId, update, snoozeTask, changeDuration, saveChanges, foldTimesOf, completeStep, finishBake, cancelBake, beginBake } from '../state.js';
import { Sheet, Chips, Radio, Switch, Stepper, DecimalInput, Stars, Icon, Timeline, Back, PhNote, go, toast } from '../components.js';
import { openSheet, closeSheet } from '../sheets.js';
import { addPhoto, photoURL } from '../services.js';
import { PhotoImg } from './photo.js';
import { CalendarSheet } from './calendar.js';
import { CancelSheet } from './newprod.js';
import { needsUpdate } from '../calendar.js';

/** Après un changement de planning : propose de mettre à jour les rappels du Calendrier, sinon ferme. */
function afterChange(bakeId, onClose) {
  const b = byId(S.state.bakes, bakeId);
  if (b?.calendar && needsUpdate(b)) openSheet(CalendarSheet, { bakeId });
  else onClose();
}

const durLabel = (m) => (m >= 60 ? E.fmt.dur(m) : m + ' min');
const signed = (m) => (m === 0 ? 'Inchangé' : (m > 0 ? '+' : '−') + durLabel(Math.abs(m)));

// ───────────── Reporter une tâche ─────────────
export function ReporterSheet({ task, onClose }) {
  const st = useApp();
  const now = Date.now();
  const [delay, setDelay] = useState(15);
  const [custom, setCustom] = useState(false);
  const [mode, setMode] = useState('keep');
  const bakeTask = ['fold', 'step', 'start'].includes(task.kind);
  const b = task.bakeId ? byId(st.bakes, task.bakeId) : null;

  let modes = [];
  if (bakeTask && b) {
    const late = Math.max(0, Math.round((now - task.at) / E.MIN));
    const total = late + delay;
    const sim = (m) => (task.kind === 'start' ? E.delayStart(b.steps, total, m) : E.extendStep(b.steps, b.current, total, m));
    const keep = sim('keep'), all = sim('all');
    const end0 = b.steps[b.steps.length - 1].end;
    const proofI = b.steps.findIndex((s, j) => j > (task.kind === 'start' ? -1 : b.current) && s.minMinutes != null);
    const keptReady = keep[keep.length - 1].end === end0;
    modes = [
      ['keep', 'Décaler la suite, garder l’heure du pain', keptReady && proofI >= 0
        ? `La suite : +${durLabel(total)}. ${b.steps[proofI].title} passe à ${E.fmt.dur(E.stepMinutes(keep[proofI]))} · pain prêt ${E.fmt.dayTime(end0).toLowerCase()}`
        : `La suite : +${durLabel(total)} · pain prêt ${E.fmt.dayTime(keep[keep.length - 1].end).toLowerCase()} (pas assez de marge sur l’apprêt)`],
      ['all', 'Tout décaler', `Toutes les étapes : +${durLabel(total)} · pain prêt ${E.fmt.dayTime(all[all.length - 1].end).toLowerCase()}`],
      ['only', task.kind === 'fold' ? 'Seulement ce tour' : 'Seulement cette tâche', 'La suite reste à l’heure prévue'],
    ];
  }
  const apply = () => {
    snoozeTask(task, delay, mode, Date.now());
    toast(`« ${task.title} » reporté de ${durLabel(delay)}`);
    if (task.bakeId) afterChange(task.bakeId, onClose); else onClose();
  };
  return html`<${Sheet} onClose=${onClose} label=${'Reporter ' + task.title}>
    <div><h2 style="font-size:24px">Reporter « ${task.title} »</h2>
      <p class="small muted" style="margin-top:4px">Prévu à ${E.fmt.time(task.at)}${task.at < now ? ` · en retard de ${durLabel(Math.round((now - task.at) / E.MIN))}` : ''}</p></div>
    <div class="grid3">
      ${[5, 10, 15, 30, 60].map((d) => html`<button type="button" class=${'chip' + (!custom && d === delay ? ' on' : '')} style="min-height:44px" onClick=${() => { setCustom(false); setDelay(d); }}>${durLabel(d)}</button>`)}
      <button type="button" class=${'chip' + (custom ? ' on' : '')} style="min-height:44px" onClick=${() => setCustom(true)}>Autre…</button>
    </div>
    ${custom && html`<div class="between"><span>Délai personnalisé</span><${Stepper} value=${delay} step=${5} min=${5} max=${600} onChange=${setDelay} format=${durLabel} label="Délai" /></div>`}
    <div class="between card tight" style="background:var(--ground);border:0"><span class="small muted">Nouvelle heure</span><span class="big num">${E.fmt.time(now + delay * E.MIN)}</span></div>
    ${bakeTask && html`<div class="stack" role="radiogroup" aria-label="Et la suite de la fournée ?">
      <p class="small semi muted">Et la suite de la fournée ?</p>
      ${modes.map(([m, t, s]) => html`<${Radio} on=${mode === m} title=${t} sub=${s} onClick=${() => setMode(m)} />`)}
    </div>`}
    <div class="row"><button class="btn" onClick=${onClose}>Annuler</button><button class="btn primary grow" onClick=${apply}>Reporter de ${durLabel(delay)}</button></div>
  </${Sheet}>`;
}

// ───────────── Modifier la durée de l'étape en cours ─────────────
const REASONS = ['Pâte froide', 'Levain lent', 'Pâte trop active', 'Autre'];
export function DurationSheet({ bakeId, onClose }) {
  const st = useApp();
  const b = byId(st.bakes, bakeId);
  const [extra, setExtra] = useState(15);
  const [keep, setKeep] = useState(true);
  const [reason, setReason] = useState(null);
  if (!b) return null;
  const s = b.steps[b.current];
  const sim = E.extendStep(b.steps, b.current, extra, keep ? 'keep' : 'all');
  const rows = b.steps.map((x, i) => ({ x, y: sim[i], i })).filter((r) => r.i > b.current);
  const apply = () => {
    changeDuration(bakeId, extra, keep, reason);
    toast('Durée modifiée. Elle vous sera proposée en fin de fournée.');
    afterChange(bakeId, onClose);
  };
  const cell = (old, now) => old === now ? html`<span class="small bold" style="min-width:80px;text-align:right">${now}</span>`
    : html`<span class="xs muted" style="text-decoration:line-through">${old}</span><span class="small bold" style="min-width:80px;text-align:right;color:var(--accent)">${now}</span>`;
  return html`<${Sheet} onClose=${onClose} label="Modifier la durée">
    <div><h2 style="font-size:24px">Modifier la durée</h2>
      <p class="small muted" style="margin-top:4px">${s.title} · commencé à ${E.fmt.time(s.start)} · prévu ${E.fmt.dur(s.origMinutes ?? E.stepMinutes(s))}</p></div>
    <div class="between card tight" style="background:var(--ground);border:0">
      <button class="iconbtn" style="border-radius:12px" aria-label="Raccourcir de 15 minutes" onClick=${() => setExtra(Math.max(-(E.stepMinutes(s) - 5), extra - 15))}>−</button>
      <div style="text-align:center"><p class="big num">${E.fmt.dur(E.stepMinutes(s) + extra)}</p>
        <p class="small semi" style=${`color:${extra ? 'var(--accent)' : 'var(--muted)'}`}>${signed(extra)} · fin à ${E.fmt.time(s.end + extra * E.MIN)}</p></div>
      <button class="iconbtn" style="border-radius:12px" aria-label="Allonger de 15 minutes" onClick=${() => setExtra(extra + 15)}>+</button>
    </div>
    <${Chips} options=${[-30, -15, 15, 30, 60]} value=${extra} onChange=${setExtra} label=${(v) => (v > 0 ? '+' : '−') + (Math.abs(v) >= 60 ? '1 h' : Math.abs(v))} />
    <div><p class="small semi muted" style="margin-bottom:6px">Pourquoi ? <span style="font-weight:400">(aide à affiner vos recettes)</span></p>
      <div class="chips wrap">${REASONS.map((r) => html`<button type="button" class=${'chip round' + (reason === r ? ' soft-on' : '')} onClick=${() => setReason(reason === r ? null : r)}>${r}</button>`)}</div></div>
    <div class="between"><div><p>Garder l’heure du pain prêt</p><p class="xs muted">L’apprêt compense</p></div><${Switch} on=${keep} onChange=${setKeep} label="Garder l’heure du pain prêt" /></div>
    <div class="card list" style="padding:4px 14px">
      ${rows.map(({ x, y }) => html`<div class="listrow" style="min-height:38px;gap:8px">
        <span class="grow small">${x.title}</span>
        ${x.minMinutes != null ? cell(E.fmt.dur(E.stepMinutes(x)), E.fmt.dur(E.stepMinutes(y))) : cell(E.fmt.time(x.start), E.fmt.time(y.start))}
      </div>`)}
      <div class="listrow" style="min-height:38px;gap:8px"><span class="grow small semi">Pain prêt</span>${cell(E.fmt.dayTime(x_end(b.steps)), E.fmt.dayTime(x_end(sim)))}</div>
    </div>
    <div class="row"><button class="btn" onClick=${onClose}>Annuler</button><button class="btn primary grow" onClick=${apply} disabled=${!extra}>Appliquer</button></div>
    <p class="xs muted" style="text-align:center;margin-top:-6px">Modification retenue : en fin de fournée, vous pourrez l’enregistrer comme nouvelle recette.</p>
  </${Sheet}>`;
}
const x_end = (steps) => steps[steps.length - 1].end;

// ───────────── Mesures (pH, température) ─────────────
export function MeasureSheet({ bakeId, onClose }) {
  const b = byId(S.state.bakes, bakeId);
  const [v, setV] = useState({ phStarter: b.phStarter, phEndBulk: b.phEndBulk, phBread: b.phBread, doughTemp: b.doughTemp });
  const set = (k) => (x) => setV({ ...v, [k]: x });
  const save = () => { update((x) => Object.assign(byId(x.bakes, bakeId), v)); onClose(); };
  return html`<${Sheet} onClose=${onClose} label="Mesures">
    <h2 style="font-size:22px">Mesures</h2>
    <div class="card list" style="padding:4px 14px">
      <div class="listrow"><span class="grow">pH du levain</span><${DecimalInput} value=${v.phStarter} onChange=${set('phStarter')} label="pH du levain" /></div>
      <${PhNote} kind="lev" value=${v.phStarter} />
      <div class="listrow"><span class="grow">pH fin de pointage</span><${DecimalInput} value=${v.phEndBulk} onChange=${set('phEndBulk')} label="pH fin de pointage" /></div>
      <${PhNote} kind="bulk" value=${v.phEndBulk} />
      <div class="listrow"><span class="grow">pH du pain</span><${DecimalInput} value=${v.phBread} onChange=${set('phBread')} label="pH du pain" /></div>
      <${PhNote} kind="bread" value=${v.phBread} />
      <div class="listrow"><span class="grow">Température de la pâte (°C)</span><${DecimalInput} value=${v.doughTemp} onChange=${set('doughTemp')} label="Température de la pâte" /></div>
    </div>
    <button class="btn primary block" onClick=${save}>Enregistrer</button>
  </${Sheet}>`;
}

// ───────────── Fin de fournée ─────────────
export function endFlow(bakeId) {
  const b = byId(S.state.bakes, bakeId);
  if (!b) return;
  const changes = E.changedSteps(b.steps);
  if (changes.length && byId(S.state.recipes, b.recipeId) && !b.changesHandled) openSheet(SaveChangesSheet, { bakeId });
  else openSheet(ReviewSheet, { bakeId });
}

export function SaveChangesSheet({ bakeId, onClose }) {
  const b = byId(S.state.bakes, bakeId);
  const r = byId(S.state.recipes, b.recipeId);
  const changes = E.changedSteps(b.steps);
  const changed = Object.fromEntries(changes.map((c) => [c.i, c]));
  const [mode, setMode] = useState('new');
  const main = [...changes].sort((x, y) => Math.abs(y.after - y.before) - Math.abs(x.after - x.before))[0];
  const [name, setName] = useState(r.name + ' · ' + (main ? main.title.toLowerCase().split(' ')[0] + (main.after > main.before ? ' long' : ' court') : 'variante'));
  const [keep, setKeep] = useState(b.steps.map((_, i) => i));
  const toggle = (i) => setKeep(keep.includes(i) ? keep.filter((k) => k !== i) : [...keep, i].sort((a, c) => a - c));
  const done = () => {
    saveChanges(bakeId, mode, name.trim(), keep);
    if (mode === 'new') toast(`Recette « ${name.trim()} » créée`);
    if (mode === 'update') toast(`Recette « ${r.name} » mise à jour`);
    openSheet(ReviewSheet, { bakeId });
  };
  const later = () => { openSheet(ReviewSheet, { bakeId }); };
  return html`<${Sheet} full onClose=${later} label="Enregistrer vos changements">
    <div class="between"><button class="back" onClick=${later}>Plus tard</button><span class="pill green">Fournée terminée</span></div>
    <div><h1 style="font-size:28px">Enregistrer vos changements ?</h1>
      <p class="small muted" style="margin-top:6px;line-height:1.4">Pendant cette fournée de ${r.name.toLowerCase()}, vous avez modifié ${changes.length} étape${changes.length > 1 ? 's' : ''}.</p></div>
    <div class="stack" role="radiogroup">
      <${Radio} on=${mode === 'none'} title="Ne rien enregistrer" sub="Les changements restent dans le journal de cette fournée" onClick=${() => setMode('none')} />
      <${Radio} on=${mode === 'update'} title=${`Mettre à jour « ${r.name} »`} sub="Remplace les durées de la recette actuelle" onClick=${() => setMode('update')} />
      <${Radio} on=${mode === 'new'} title="Créer une nouvelle recette" sub="Copie de la recette avec vos nouvelles durées" onClick=${() => setMode('new')} />
    </div>
    ${mode === 'new' && html`
      <label class="field"><span>Nom de la nouvelle recette</span><input class="input" value=${name} onInput=${(e) => setName(e.target.value)} /></label>
      <div class="card" style="padding:4px 14px">
        <div class="between" style="min-height:44px;border-bottom:1px solid var(--line)"><span class="small bold">Étapes à conserver</span><span class="small muted">${keep.length} sur ${b.steps.length}</span></div>
        ${b.steps.map((s, i) => {
          const on = keep.includes(i), c = changed[i];
          return html`<button type="button" role="checkbox" aria-checked=${on ? 'true' : 'false'} onClick=${() => toggle(i)}
            style="width:100%;display:flex;align-items:center;gap:12px;min-height:46px;border:0;border-bottom:1px solid var(--line-soft);background:none;text-align:left;padding:0">
            <span class=${'check' + (on ? ' on' : '')} aria-hidden="true">${on ? '✓' : ''}</span>
            <span class="grow small" style=${on ? '' : 'color:var(--muted)'}>${s.title}</span>
            ${c && html`<span class="xs muted" style="text-decoration:line-through">${E.fmt.dur(c.before)}</span>`}
            <span class="small bold" style=${`min-width:56px;text-align:right;color:${c ? 'var(--accent)' : on ? 'var(--ink)' : 'var(--muted)'}`}>${E.fmt.dur(E.stepMinutes(s))}</span>
          </button>`;
        })}
      </div>
      <p class="xs muted">Les étapes décochées ne figureront pas dans la nouvelle recette. La recette d’origine n’est pas modifiée.</p>`}
    <button class="btn primary block" style="margin-top:auto" disabled=${mode === 'new' && (!keep.length || !name.trim())} onClick=${done}>
      ${mode === 'new' ? `Créer la recette (${keep.length} étape${keep.length > 1 ? 's' : ''})` : mode === 'update' ? 'Mettre à jour la recette' : 'Terminer sans enregistrer'}
    </button>
  </${Sheet}>`;
}

// ───────────── Fiche de réalisation ─────────────
export const TAGS = ['Belle grigne', 'Mie alvéolée', 'Croûte croustillante', 'Bien levé', 'Mie serrée', 'Trop cuit', 'Pas assez levé', 'Trop acide'];

export function PhotoButtons({ bakeId, onAdded }) {
  const cam = useRef(null), lib = useRef(null);
  const [busy, setBusy] = useState(false);
  const handle = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    try {
      const ids = [];
      let saved = 0;
      for (const f of files) { const p = await addPhoto(f, bakeId); ids.push(p.id); saved += p.originalBytes - p.bytes; }
      update((x) => {
        const b = byId(x.bakes, bakeId);
        b.photoIds = [...(b.photoIds || []), ...ids];
        if (b.status === 'active') { b.photoSteps = { ...(b.photoSteps || {}) }; ids.forEach((id) => { b.photoSteps[id] = b.current; }); }
      });
      toast(`${ids.length} photo${ids.length > 1 ? 's' : ''} ajoutée${ids.length > 1 ? 's' : ''}${saved > 0 ? ` · ${Math.round(saved / 1e6 * 10) / 10} Mo économisés` : ''}`);
      onAdded?.(ids);
    } catch (err) { toast('Photo illisible'); }
    setBusy(false);
  };
  return html`<div class="row">
    <input ref=${cam} type="file" accept="image/*" capture="environment" class="sr" onChange=${handle} aria-label="Prendre une photo" />
    <input ref=${lib} type="file" accept="image/*" multiple class="sr" onChange=${handle} aria-label="Choisir des photos" />
    <button class="btn grow" disabled=${busy} onClick=${() => cam.current.click()}><${Icon} name="camera" />Prendre</button>
    <button class="btn grow" disabled=${busy} onClick=${() => lib.current.click()}><${Icon} name="image" />Photothèque</button>
  </div>`;
}

export function ReviewSheet({ bakeId, onClose }) {
  const st = useApp();
  const b = byId(st.bakes, bakeId);
  if (!b) return null;
  const set = (k, v) => update((x) => { byId(x.bakes, bakeId)[k] = v; });
  return html`<${Sheet} full onClose=${onClose} label="Ma réalisation">
    <div class="between"><span class="pill green">Fournée terminée</span><button class="btn sm primary" onClick=${() => { onClose(); go('#/realisation/' + bakeId); }}>Enregistrer</button></div>
    <h1 style="font-size:28px">${b.recipeName}</h1>
    <div class="stack"><p class="small semi muted">Appréciations</p>
      <div class="chips wrap">${TAGS.map((t) => html`<button type="button" class=${'chip round' + (b.tags.includes(t) ? ' soft-on' : '')} aria-pressed=${b.tags.includes(t) ? 'true' : 'false'}
        onClick=${() => set('tags', b.tags.includes(t) ? b.tags.filter((x) => x !== t) : [...b.tags, t])}>${t}</button>`)}</div></div>
    <div class="stack"><p class="small semi muted">Photos (optimisées automatiquement)</p>
      ${b.photoIds?.length > 0 && html`<div class="hscroll">${b.photoIds.map((id) => html`<${PhotoImg} id=${id} style="width:84px;height:84px;object-fit:cover;border-radius:12px;flex-shrink:0" />`)}</div>`}
      <${PhotoButtons} bakeId=${bakeId} /></div>
    <div class="card list" style="padding:4px 14px">
      <div class="listrow"><span class="grow">pH du levain</span><${DecimalInput} value=${b.phStarter} onChange=${(v) => set('phStarter', v)} label="pH du levain" /></div>
      <${PhNote} kind="lev" value=${b.phStarter} />
      <div class="listrow"><span class="grow">pH fin de pointage</span><${DecimalInput} value=${b.phEndBulk} onChange=${(v) => set('phEndBulk', v)} label="pH fin de pointage" /></div>
      <${PhNote} kind="bulk" value=${b.phEndBulk} />
      <div class="listrow"><span class="grow">pH du pain</span><${DecimalInput} value=${b.phBread} onChange=${(v) => set('phBread', v)} label="pH du pain" /></div>
      <${PhNote} kind="bread" value=${b.phBread} />
    </div>
    <label class="field"><span>Farine utilisée</span>
      <select class="input" value=${b.flourId || ''} onChange=${(e) => set('flourId', e.target.value || null)}>
        <option value="">Non renseignée</option>${st.flours.map((f) => html`<option value=${f.id}>${f.name}</option>`)}
      </select></label>
    <label class="field"><span>Mes notes</span><textarea class="input" placeholder="Oreille, mie, croûte, goût…" value=${b.notes} onInput=${(e) => set('notes', e.target.value)}></textarea></label>
    <label class="field"><span>La prochaine fois</span><textarea class="input" placeholder="Ce que je changerai" value=${b.nextTime} onInput=${(e) => set('nextTime', e.target.value)}></textarea></label>
    <button class="btn primary block" onClick=${() => { onClose(); go('#/realisation/' + bakeId); }}>Enregistrer ma réalisation</button>
  </${Sheet}>`;
}

// ───────────── Page « fournée » (détails) ─────────────
export function BakePage({ id }) {
  const st = useApp();
  const b = byId(st.bakes, id);
  if (!b) return html`<main class="screen"><${Back} to="#/production" label="Production" /><p>Fournée introuvable.</p></main>`;
  const end = () => { if (confirm('Terminer la fournée maintenant ?')) { finishBake(id); endFlow(id); } };
  return html`<main class="screen">
    <${Back} to="#/production" label="Production" />
    <h1>${b.recipeName}</h1>
    <p class="small muted">${b.status === 'planned' ? 'Programmée · début ' + E.fmt.dayTime(b.steps[0].start).toLowerCase() : 'Pain prêt ' + E.fmt.dayTime(b.steps[b.steps.length - 1].end).toLowerCase()} · cuisine ${E.fmt.temp(b.kitchenTemp)}</p>
    ${b.status === 'planned' && html`<button class="btn primary" onClick=${() => { beginBake(id); go('#/production'); }}>Démarrer maintenant</button>`}
    ${b.status !== 'done' && b.status !== 'cancelled' && html`<button class="btn" onClick=${() => openSheet(CalendarSheet, { bakeId: id })}><${Icon} name="cal" />${b.calendar ? (needsUpdate(b) ? 'Mettre à jour les rappels du Calendrier' : 'Rappels du Calendrier (à jour)') : 'Ajouter les rappels au Calendrier'}</button>`}
    <div class="card"><${Timeline} steps=${b.steps} current=${b.status === 'active' ? b.current : null} kitchen=${b.kitchenTemp ?? S.state.settings.kitchenTemp} foldOffsets=${b.foldOffsets || {}} foldsDone=${b.foldsDone || 0} /></div>
    ${b.log?.length > 0 && html`<div class="card"><h3 style="margin-bottom:8px">Journal</h3>${b.log.map((l) => html`<p class="small" style="margin:4px 0"><span class="muted">${E.fmt.time(l.at)}</span> · ${l.text}</p>`)}</div>`}
    ${b.status === 'active' && html`<button class="btn dark" onClick=${end}>Terminer la fournée</button>`}
    ${b.status !== 'done' && b.status !== 'cancelled' && html`<button class="btn" style="color:var(--danger)" onClick=${() => openSheet(CancelSheet, { bakeId: id })}>Annuler la production</button>`}
  </main>`;
}
