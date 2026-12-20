// « Nouvelle production » : choisir la recette, puis planifier (maintenant ou pain prêt à une heure donnée).
// Et la confirmation « Annuler la production ».
import { html, useState } from '../ui.js';
import * as E from '../engine.js';
import { S, useApp, update, byId, planContext, createBake, activeBake, deleteBake } from '../state.js';
import { Sheet, Chips, Switch, Segment, Timeline, Back, Icon, Loaf, palette, go, toast } from '../components.js';
import { openSheet } from '../sheets.js';
import { CalendarSheet } from './calendar.js';

const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const totalMin = (r, m) => E.recipeSteps(r, m).reduce((a, s) => a + s.minutes, 0);

export function NewProduction({ recipeId }) {
  const st = useApp();
  const [rid, setRid] = useState(recipeId || null);
  const [when, setWhen] = useState('now');
  const def = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); return d.getTime(); };
  const [target, setTarget] = useState(def());
  const [kitchen, setKitchen] = useState(st.settings.kitchenTemp);
  const [night, setNight] = useState(st.settings.avoidNight);
  const [modeSel, setMode] = useState(null); // null = mode de la recette
  const r = rid && byId(st.recipes, rid);
  const mode = modeSel || r?.schedule || 'direct';
  const busy = !!activeBake(st);

  let plan = null, late = false, alt = null;
  if (r) {
    const ctx = { ...planContext(st, kitchen), quiet: night ? { start: st.settings.quietStart, end: st.settings.quietEnd } : null };
    const steps = E.recipeSteps(r, mode);
    plan = when === 'now' ? E.planForward(steps, Date.now(), ctx) : E.planBackward(steps, target, ctx);
    late = when === 'target' && plan.start < Date.now() - E.MIN;
    if (when === 'target' && night && (late || plan.conflicts.length)) alt = E.nearestQuietReady(E.recipeSteps(r, mode), target, ctx);
  }
  const days = [0, 1, 2, 3].map((k) => { const d = new Date(); d.setDate(d.getDate() + k); d.setHours(0, 0, 0, 0); return d.getTime(); });
  const td = new Date(target);
  const setDay = (d) => { const x = new Date(d); x.setHours(td.getHours(), td.getMinutes(), 0, 0); setTarget(x.getTime()); };
  const setHour = (h) => { const x = new Date(target); x.setHours(h, 0, 0, 0); setTarget(x.getTime()); };
  const local = (() => { const d = new Date(target); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); })();
  const startsNow = plan && plan.start <= Date.now() + 5 * E.MIN;

  const launch = () => {
    const b = createBake(r, plan, kitchen);
    update((x) => { const y = byId(x.bakes, b.id); if (y) y.schedule = mode; });
    const nb = byId(S.state.bakes, b.id);
    toast(nb.status === 'active' ? 'Production lancée' : 'Production programmée');
    go('#/production');
    if (S.state.settings.calendarOffer) setTimeout(() => openSheet(CalendarSheet, { bakeId: b.id }), 50);
  };

  return html`<main class="screen">
    <${Back} to="#/production" label="Production" />
    <h1 style="font-size:30px">Nouvelle production</h1>

    <p class="over muted">1 · Recette</p>
    <section class="card row" style="gap:12px;padding:12px">
      ${r ? html`<div style=${`width:56px;height:44px;border-radius:12px;display:grid;place-items:center;background:${palette(r.name).bg};flex-shrink:0`}><${Loaf} name=${r.name} w=${46} h=${30} /></div>`
        : html`<div style="width:56px;height:44px;border-radius:12px;display:grid;place-items:center;background:var(--line);flex-shrink:0;color:var(--muted)"><${Icon} name="oven" /></div>`}
      <div class="grow stack" style="gap:4px">
        <select class="input" aria-label="Recette" style="font-weight:600;min-height:46px" onChange=${(e) => setRid(e.target.value || null)}>
          <option value="" selected=${!rid}>Choisir une recette…</option>
          ${st.recipes.map((x) => html`<option value=${x.id} selected=${x.id === rid}>${x.name}</option>`)}
        </select>
        ${r && html`<p class="xs muted" style="padding-left:4px">${r.pieces} × ${E.fmt.grams(r.pieceWeight)} · ${E.fmt.pct(E.rolePercent(r.ingredients, 'water'))} d’eau · ${E.fmt.dur(totalMin(r, mode))}</p>`}
      </div>
    </section>

    ${r && html`
      <p class="over muted">2 · Planification</p>
      <${Segment} options=${[['direct', 'Direct'], ['j1', 'J+1']]} value=${mode} onChange=${setMode} />
      <p class="xs muted" style="margin-top:-4px">${mode === 'j1' ? 'Apprêt au frigo pendant la nuit, cuisson le lendemain.' : 'Tout le même jour : apprêt à température ambiante, pas de frigo.'}${r.schedule === mode ? ' Mode habituel de la recette.' : ''}</p>
      <p class="over muted">3 · Quand ?</p>
      <${Segment} options=${[['now', 'Commencer maintenant'], ['target', 'Pain prêt à une heure']]} value=${when} onChange=${setWhen} />
      ${when === 'target' && html`<section class="card stack" style="gap:8px">
        <p class="small semi muted">Je veux du pain cuit le</p>
        <div class="grid4">${days.map((d, k) => html`<button class=${'chip' + (new Date(d).toDateString() === td.toDateString() ? ' on' : '')} style="min-height:40px" onClick=${() => setDay(d)}>${k === 0 ? 'Auj.' : k === 1 ? 'Demain' : E.fmt.day(d).split(' ').slice(0, 2).join(' ')}</button>`)}</div>
        <div class="grid4">${[7, 10, 12, 19].map((h) => html`<button class=${'chip' + (td.getHours() === h && td.getMinutes() === 0 ? ' on' : '')} style="min-height:40px" onClick=${() => setHour(h)}>${h}:00</button>`)}</div>
        <label class="between small"><span>Autre date</span><input class="input" style="width:auto" type="datetime-local" value=${local} onChange=${(e) => e.target.value && setTarget(new Date(e.target.value).getTime())} /></label>
      </section>`}
      <div class="between"><span class="small">Cuisine <${Chips} compact options=${[20, 22, 24]} value=${kitchen} onChange=${setKitchen} label=${(v) => v + '°'} /></span>
        <span class="row small">Pas la nuit <${Switch} on=${night} onChange=${setNight} label="Éviter les étapes la nuit" /></span></div>

      <p class="over muted">4 · Planning des étapes</p>
      <section class=${'card ' + (late ? 'warn' : 'dark')} style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div><p class="over" style=${late ? 'color:var(--warn)' : ''}>${late ? 'Trop tard' : 'Début'}</p><p class="bold" style="font-size:18px;margin-top:2px">${startsNow ? 'Maintenant' : E.fmt.dayTime(plan.start)}</p></div>
        <div><p class="over" style=${late ? 'color:var(--warn)' : ''}>Pain prêt</p><p class="bold" style="font-size:18px;margin-top:2px">${E.fmt.dayTime(plan.end)}</p></div>
        <p class="xs" style="grid-column:1/-1;opacity:.85">${late ? 'Choisissez un jour ou une heure plus tardive.' : `${plan.steps.length} étapes · ${plan.steps.filter((s) => s.active || s.notify).length} rappels · durée ${E.fmt.dur((plan.end - plan.start) / E.MIN)}`}</p>
      </section>
      ${!late && night && (plan.delayed > 0 || plan.adjusted) && !plan.conflicts.length && html`<section class="card row" style="gap:10px;background:#EAF3E6;border-color:#BFD9B6">
        <span style="color:var(--green)"><${Icon} name="moon" /></span>
        <p class="small grow" style="line-height:1.4"><b>Aucune étape la nuit</b> (${hm(st.settings.quietStart)}–${hm(st.settings.quietEnd)})${' : '}${[plan.delayed > 0 && `début décalé de ${E.fmt.dur(plan.delayed)}`, plan.steps.some((s) => s.adjusted && s.role === 'feed') && 'levain utilisé un peu avant ou après son pic', plan.steps.some((s) => s.adjusted && s.role === 'proof') && 'apprêt ajusté'].filter(Boolean).join(', ')}.</p></section>`}
      ${late && alt && html`<button class="btn sm" style="align-self:flex-start" onClick=${() => setTarget(alt.end)}><${Icon} name="moon" size=${16} />Au plus tôt sans nuit : pain prêt ${E.fmt.dayTime(alt.end).toLowerCase()}</button>`}
      ${!late && plan.conflicts.length > 0 && html`<section class="card stack" style="gap:8px;background:#FDF1E7;border-color:#F3C9A6">
        <p class="small" style="line-height:1.4"><b>${plan.conflicts.length} étape${plan.conflicts.length > 1 ? 's' : ''} tombe${plan.conflicts.length > 1 ? 'nt' : ''} la nuit</b>${night ? ' : impossible de l’éviter avec cette heure de pain prêt.' : '. Activez « Pas la nuit » pour l’éviter.'}</p>
        ${alt && html`<button class="btn sm" style="align-self:flex-start" onClick=${() => setTarget(alt.end)}><${Icon} name="moon" size=${16} />Pain prêt ${E.fmt.dayTime(alt.end).toLowerCase()} : sans étape la nuit</button>`}
      </section>`}
      <div class="card"><${Timeline} steps=${plan.steps} compact kitchen=${kitchen} /></div>
      ${busy && startsNow && html`<p class="xs muted">Une production est déjà en cours : celle-ci sera programmée et démarrera à la fin de l’autre.</p>`}
      ${when === 'now' && !startsNow && !late && html`<p class="xs muted" style="text-align:center">La production démarrera ${E.fmt.dayTime(plan.start).toLowerCase()} : un rappel vous préviendra.</p>`}
      <button class="btn primary" disabled=${late} onClick=${launch}>${when === 'now' ? 'Commencer la production' : 'Programmer la production'}</button>
      <a class="btn" href=${`#/recettes/${r.id}/modifier?back=prod`}><${Icon} name="pencil" size=${18} />Modifier la recette ou le planning</a>
      <p class="xs muted" style="text-align:center;margin-top:-4px">Ingrédients, cuisson, températures, mode Direct / J+1, durées des étapes</p>`}
    ${!r && html`<p class="small muted">Choisissez une recette pour voir le planning de ses étapes.</p>`}
  </main>`;
}

/** Confirmation « Annuler la production » : supprime la fournée sans rien enregistrer. */
export function CancelSheet({ bakeId, onClose }) {
  const st = useApp();
  const b = byId(st.bakes, bakeId);
  if (!b) return null;
  const started = b.status === 'active';
  const changes = (b.log?.length || 0) + (b.photoIds?.length || 0);
  const confirm = async () => {
    const hadCal = !!b.calendar;
    onClose();
    await deleteBake(bakeId);
    go('#/production');
    toast(hadCal ? 'Production annulée · supprimez ses rappels « Levain · » du Calendrier' : 'Production annulée');
  };
  return html`<${Sheet} onClose=${onClose} label="Annuler la production">
    <div style="width:52px;height:52px;border-radius:16px;background:var(--warn-soft);color:var(--danger);display:grid;place-items:center"><${Icon} name="warn" size=${28} /></div>
    <h2 style="font-size:23px">Êtes-vous sûr de vouloir annuler cette production ?</h2>
    <p class="small" style="line-height:1.45">« ${b.recipeName} »${started ? ` · étape ${b.current + 1}/${b.steps.length}` : ` · prévue ${E.fmt.dayTime(b.steps[0].start).toLowerCase()}`} sera supprimée.</p>
    <ul class="small" style="margin:0;padding-left:20px;line-height:1.6">
      <li>Les modifications ne seront <b>pas enregistrées</b>${changes ? ` (${b.log.length} ajustement${b.log.length > 1 ? 's' : ''} de durée${b.photoIds?.length ? `, ${b.photoIds.length} photo${b.photoIds.length > 1 ? 's' : ''}` : ''})` : ''} ;</li>
      <li>aucune nouvelle recette ne sera proposée ;</li>
      <li>rien n’apparaîtra dans Mon fournil.</li>
      ${b.calendar && html`<li>pensez à supprimer ses rappels « Levain · » dans le Calendrier.</li>`}
    </ul>
    <p class="xs muted">Cette action est définitive.</p>
    <button class="btn" style="background:var(--danger);color:#fff;border-color:var(--danger)" onClick=${confirm}>Oui, annuler la production</button>
    <button class="btn" onClick=${onClose}>Non, continuer</button>
  </${Sheet}>`;
}
