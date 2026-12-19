// Onglet Recettes : liste, fiche (planning), rétro-planning, formule, édition.
import { html, useState } from '../ui.js';
import * as E from '../engine.js';
import { S, useApp, update, byId, planContext, createBake, activeBake, selectedStarter } from '../state.js';
import { Icon, Back, Chips, Stepper, Switch, Sheet, Timeline, Loaf, palette, go, toast } from '../components.js';
import { openSheet } from '../sheets.js';
import { seedRecipes } from '../seed.js';
import { CalendarSheet } from './calendar.js';

const hydrationOf = (r) => E.rolePercent(r.ingredients, 'water');
const totalMin = (r) => r.steps.reduce((a, b) => a + (+b.minutes || 0), 0);

export function RecipesList() {
  const st = useApp();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('Tous');
  const cats = ['Tous', ...new Set(st.recipes.map((r) => r.category).filter(Boolean))];
  const list = st.recipes
    .filter((r) => (cat === 'Tous' || r.category === cat) && (!q || (r.name + ' ' + r.ingredients.map((i) => i.name).join(' ')).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return html`<main class="screen">
    <div class="between"><h1>Recettes</h1><a class="iconbtn fill" href="#/recettes/nouvelle" aria-label="Créer une recette"><${Icon} name="plus" /></a></div>
    <label class="row card tight" style="border-radius:14px"><span class="muted"><${Icon} name="search" size=${18} /></span>
      <input class="grow" style="border:0;background:none;font-size:16px;min-height:28px;outline:none" placeholder="Rechercher un pain, une farine…" aria-label="Rechercher une recette" value=${q} onInput=${(e) => setQ(e.target.value)} /></label>
    <div class="chips scroll">${cats.map((c) => html`<button class=${'chip round' + (c === cat ? ' on' : '')} onClick=${() => setCat(c)}>${c}</button>`)}</div>
    ${list.map((r) => html`<${RecipeRow} r=${r} />`)}
    ${!list.length && html`<p class="small muted">Aucune recette ne correspond.</p>`}
  </main>`;
}

export function RecipeRow({ r, href }) {
  const p = palette(r.name);
  return html`<a class="card row" href=${href || '#/recettes/' + r.id} style="text-decoration:none;color:inherit;padding:10px 12px 10px 10px;gap:14px">
    <div style=${`width:80px;height:68px;border-radius:12px;display:grid;place-items:center;flex-shrink:0;background:${p.bg}`}><${Loaf} name=${r.name} /></div>
    <div class="grow"><p class="serif bold" style="font-size:17px">${r.name}</p>
      <p class="xs muted" style="margin-top:3px">${E.fmt.pct(hydrationOf(r))} hydratation · ${E.fmt.dur(totalMin(r))} · ${r.pieces} pièce${r.pieces > 1 ? 's' : ''}</p>
      <span class="pill brown" style="margin-top:6px">${r.difficulty}</span></div>
    <span class="muted"><${Icon} name="chev" size=${16} /></span>
  </a>`;
}

// ───────────── Fiche recette ─────────────
export function RecipeDetail({ id }) {
  const st = useApp();
  const r = byId(st.recipes, id);
  const [target, setTarget] = useState(null);
  if (!r) return html`<main class="screen"><${Back} to="#/recettes" label="Recettes" /><p>Recette introuvable.</p></main>`;
  const ctx = planContext(st);
  const plan = target ? E.planBackward(r.steps, target, ctx) : E.planForward(r.steps, Date.now(), ctx);
  const late = target && plan.start < Date.now() - E.MIN;
  const scaled = E.scale(r.ingredients, r.pieces * r.pieceWeight);
  const starter = selectedStarter(st);
  const start = () => {
    const b = createBake(r, plan, st.settings.kitchenTemp);
    const nb = byId(S.state.bakes, b.id);
    toast(nb.status === 'active' ? 'Fournée démarrée' : activeBake() && plan.start <= Date.now() ? 'Une fournée est déjà en cours : celle-ci est programmée' : 'Fournée programmée · rappels dans Production');
    go(nb.status === 'active' ? '#/production' : '#/planning');
    if (S.state.settings.calendarOffer) setTimeout(() => openSheet(CalendarSheet, { bakeId: b.id }), 50);
  };
  return html`<main class="screen">
    <div class="between"><${Back} to="#/recettes" label="Recettes" /><a class="link" href=${'#/recettes/' + id + '/formule'}>Formule & % ›</a></div>
    <div class="between"><h1 style="font-size:28px">${r.name}</h1><a class="btn sm" href=${'#/recettes/' + id + '/modifier'}>Modifier</a></div>
    <p class="small muted">${r.pieces} × ${E.fmt.grams(r.pieceWeight)} · ${E.fmt.pct(hydrationOf(r))} d’eau</p>
    <section class="card dark between">
      <div><p class="over">Pain prêt le</p><p class="big" style="font-size:21px;margin-top:2px">${E.fmt.day(plan.end)} · ${E.fmt.time(plan.end)}</p>
        <p class="xs" style="color:var(--cream-text);margin-top:2px">Départ : ${E.fmt.relDayTime(plan.start).toLowerCase()} · durée ${E.fmt.dur((plan.end - plan.start) / E.MIN)}</p>
        ${plan.adjusted && html`<p class="xs semi" style="color:#9FD49A">Apprêt ajusté pour éviter la nuit</p>`}</div>
      <button class="btn bright sm" style="min-height:44px" onClick=${() => openSheet(RetroSheet, { recipeId: id, initial: target, onChoose: setTarget })}>Modifier</button>
    </section>
    <div class="grid4">${scaled.map((i) => html`<div class="tile"><p class="serif bold num" style="font-size:17px">${E.fmt.grams(i.grams)}</p><p class="lab" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${i.name}</p></div>`)}</div>
    <div class="between"><h2>Étapes & rappels</h2><span class="xs semi" style="color:var(--green)">${plan.steps.filter((s) => s.active || s.notify).length} rappels</span></div>
    <div class="card"><${Timeline} steps=${plan.steps} /></div>
    <button class="btn primary" disabled=${late} onClick=${start}>${target ? 'Programmer la fournée' : 'Démarrer la fournée'}</button>
    ${starter && html`<p class="xs muted">Rafraîchi calculé pour ${starter.name} à ${st.settings.kitchenTemp} °C.</p>`}
  </main>`;
}

// ───────────── Rétro-planning ─────────────
export function RetroSheet({ recipeId, initial, onChoose, onClose }) {
  const st = useApp();
  const r = byId(st.recipes, recipeId);
  const def = () => { const d = new Date(); d.setDate(d.getDate() + 2); d.setHours(10, 0, 0, 0); return d.getTime(); };
  const [target, setTarget] = useState(initial || def());
  const [kitchen, setKitchen] = useState(st.settings.kitchenTemp);
  const [night, setNight] = useState(st.settings.avoidNight);
  const base = planContext(st, kitchen);
  const ctx = { ...base, quiet: night ? { start: st.settings.quietStart, end: st.settings.quietEnd } : null };
  const plan = E.planBackward(r.steps, target, ctx);
  const late = plan.start < Date.now() - E.MIN;
  const days = [1, 2, 3, 4].map((k) => { const d = new Date(); d.setDate(d.getDate() + k); d.setHours(0, 0, 0, 0); return d.getTime(); });
  const td = new Date(target);
  const setDay = (d) => { const x = new Date(d); x.setHours(td.getHours(), td.getMinutes(), 0, 0); setTarget(x.getTime()); };
  const setHour = (h) => { const x = new Date(target); x.setHours(h, 0, 0, 0); setTarget(x.getTime()); };
  const local = (() => { const d = new Date(target); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); })();
  return html`<${Sheet} full onClose=${onClose} label="Rétro-planning">
    <div class="between"><button class="back" onClick=${onClose}>Annuler</button><button class="btn sm primary" disabled=${late} onClick=${() => { onChoose(target); onClose(); }}>Valider</button></div>
    <h1 style="font-size:28px">Rétro-planning</h1>
    <section class="card stack" style="gap:8px">
      <p class="small semi muted">Je veux du pain cuit le</p>
      <div class="grid4">${days.map((d) => html`<button class=${'chip' + (new Date(d).toDateString() === td.toDateString() ? ' on' : '')} style="min-height:40px" onClick=${() => setDay(d)}>${E.fmt.day(d).split(' ').slice(0, 2).join(' ')}</button>`)}</div>
      <div class="grid4">${[7, 10, 12, 19].map((h) => html`<button class=${'chip' + (td.getHours() === h && td.getMinutes() === 0 ? ' on' : '')} style="min-height:40px" onClick=${() => setHour(h)}>${h}:00</button>`)}</div>
      <label class="between small"><span>Autre date</span><input class="input" style="width:auto" type="datetime-local" value=${local} onChange=${(e) => e.target.value && setTarget(new Date(e.target.value).getTime())} /></label>
      <div class="between"><${Chips} compact options=${[20, 22, 24]} value=${kitchen} onChange=${setKitchen} label=${(v) => v + '°'} />
        <span class="row small">Pas la nuit <${Switch} on=${night} onChange=${setNight} label="Éviter les étapes la nuit" /></span></div>
    </section>
    <section class=${'card ' + (late ? 'warn' : 'dark')}>
      <p class="over" style=${late ? 'color:var(--warn)' : ''}>${late ? 'Trop tard pour cette heure' : 'Commencez le'}</p>
      <p class="big" style="font-size:22px;margin-top:2px">${E.fmt.dayTime(plan.start)}</p>
      <p class="xs" style="margin-top:2px;opacity:.85">${late ? 'Choisissez un jour ou une heure plus tardive.' : plan.conflicts.length ? plan.conflicts.length + ' étape(s) tombent la nuit' : plan.steps[0].title + ' · ' + plan.steps.filter((s) => s.active || s.notify).length + ' rappels'}</p>
    </section>
    <div class="card"><${Timeline} steps=${plan.steps} compact /></div>
  </${Sheet}>`;
}

// ───────────── Formule ─────────────
export function FormulaView({ id }) {
  const st = useApp();
  const r = byId(st.recipes, id);
  const [pieces, setPieces] = useState(r?.pieces || 1);
  const [weight, setWeight] = useState(r?.pieceWeight || 900);
  if (!r) return html`<main class="screen"><${Back} to="#/recettes" label="Recettes" /></main>`;
  const total = pieces * weight;
  const scaled = E.scale(r.ingredients, total);
  const lev = E.levainGrams(r.ingredients, total);
  const starter = selectedStarter(st);
  const weights = [...new Set([350, 500, 900, 1200, r.pieceWeight])].sort((a, b) => a - b);
  return html`<main class="screen">
    <${Back} to=${'#/recettes/' + id} label=${r.name} /><div><h1 style="font-size:28px">Formule</h1><p class="small muted" style="margin-top:4px">En pourcentages du boulanger : farine = 100 %</p></div>
    <section class="card list" style="padding:4px 14px">
      <div class="listrow"><span class="grow">Nombre de pièces</span><${Stepper} value=${pieces} min=${1} max=${12} onChange=${setPieces} label="Nombre de pièces" /></div>
      <div class="listrow"><span class="grow">Poids</span><${Chips} compact options=${weights} value=${weight} onChange=${setWeight} label=${E.fmt.grams} /></div>
    </section>
    <table class="card" style="width:100%;border-collapse:separate;border-spacing:0;padding:4px 0">
      <thead><tr>${[['Ingrédient', 'left', '52%'], ['%', 'right', '20%'], ['Poids', 'right', '28%']].map(([t, a, w]) => html`<th scope="col" style=${`width:${w};text-align:${a};padding:10px 14px 8px;font-size:12px;color:var(--muted);font-weight:600;border-bottom:1px solid var(--line)`}>${t}</th>`)}</tr></thead>
      <tbody>${scaled.map((i) => html`<tr><th scope="row" style="text-align:left;padding:10px 14px;font-weight:500;border-bottom:1px solid var(--line-soft)">${i.name}</th>
        <td style="text-align:right;padding:10px 14px;color:var(--muted);border-bottom:1px solid var(--line-soft)">${E.fmt.pct(i.percent, 1)}</td>
        <td style="text-align:right;padding:10px 14px;font-weight:700;border-bottom:1px solid var(--line-soft)">${E.fmt.grams(i.grams)}</td></tr>`)}</tbody>
      <tfoot><tr><th scope="row" style="text-align:left;padding:10px 14px">Total pâte</th><td style="text-align:right;padding:10px 14px;color:var(--muted);white-space:nowrap">${E.fmt.pct(E.totalPercent(r.ingredients), 1)}</td>
        <td class="serif" style="text-align:right;padding:10px 14px;font-weight:700;font-size:17px">${E.fmt.grams(total)}</td></tr></tfoot>
    </table>
    <div class="grid2">
      <div class="tile"><p class="lab">Hydratation réelle</p><p class="val">${E.fmt.pct(E.trueHydration(r.ingredients, r.levainHydration), 1)}</p><p class="lab">eau du levain comprise</p></div>
      <div class="tile"><p class="lab">Farine totale</p><p class="val">${E.fmt.grams(E.totalFlourGrams(r.ingredients, total, r.levainHydration))}</p><p class="lab">farine du levain comprise</p></div>
    </div>
    <section class="card dark between">
      <div><p class="xs" style="color:var(--cream-label)">Levain à préparer (+10 %)</p><p class="big" style="font-size:20px">${E.fmt.grams(Math.ceil((lev * 1.1) / 5) * 5)}</p></div>
      ${starter && html`<a class="btn bright sm" href=${`#/levain/${starter.id}/rafraichir?target=${Math.round(lev)}`}>Calculer le rafraîchi</a>`}
    </section>
    <button class="btn" onClick=${() => { update((x) => { const y = byId(x.recipes, id); y.pieces = pieces; y.pieceWeight = weight; }); toast('Quantités gardées dans la recette'); }}>Garder ces quantités dans la recette</button>
  </main>`;
}

// ───────────── Édition ─────────────
const ROLE_OPTS = [['flour', 'Farine'], ['water', 'Eau'], ['levain', 'Levain'], ['salt', 'Sel'], ['other', 'Autre']];
export function RecipeEdit({ id }) {
  const st = useApp();
  const src = id ? byId(st.recipes, id) : null;
  const [r, setR] = useState(() => JSON.parse(JSON.stringify(src || { ...seedRecipes()[0], id: null, name: '', builtIn: false, notes: '' })));
  const [open, setOpen] = useState(null);
  const set = (k, v) => setR({ ...r, [k]: v });
  const setIng = (i, k, v) => set('ingredients', r.ingredients.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const setStep = (i, k, v) => set('steps', r.steps.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const move = (list, i, d) => { const a = [...list]; const [x] = a.splice(i, 1); a.splice(Math.max(0, Math.min(a.length, i + d)), 0, x); return a; };
  const save = () => {
    const clean = { ...r, name: r.name.trim(), ingredients: r.ingredients.filter((i) => i.name.trim()) };
    let rid = id;
    update((x) => {
      if (src) Object.assign(byId(x.recipes, id), clean);
      else { rid = E.uid('rec'); x.recipes.push({ ...clean, id: rid, createdAt: Date.now() }); }
    });
    go('#/recettes/' + rid);
  };
  const flourPct = E.rolePercent(r.ingredients, 'flour');
  return html`<main class="screen">
    <${Back} label="Retour" /><h1 style="font-size:28px">${src ? 'Modifier la recette' : 'Nouvelle recette'}</h1>
    <label class="field"><span>Nom</span><input class="input" value=${r.name} onInput=${(e) => set('name', e.target.value)} /></label>
    <div class="grid2">
      <label class="field"><span>Catégorie</span><input class="input" value=${r.category} onInput=${(e) => set('category', e.target.value)} /></label>
      <label class="field"><span>Difficulté</span><select class="input" value=${r.difficulty} onChange=${(e) => set('difficulty', e.target.value)}>${['Facile', 'Intermédiaire', 'Avancé'].map((d) => html`<option>${d}</option>`)}</select></label>
    </div>
    <section class="card list" style="padding:4px 14px">
      <div class="listrow"><span class="grow">Pièces</span><${Stepper} value=${r.pieces} min=${1} max=${12} onChange=${(v) => set('pieces', v)} label="Pièces" /></div>
      <div class="listrow"><span class="grow">Poids par pièce</span><${Stepper} value=${r.pieceWeight} step=${50} min=${100} max=${3000} onChange=${(v) => set('pieceWeight', v)} format=${(v) => v + ' g'} label="Poids par pièce" /></div>
      <div class="listrow"><span class="grow">Hydratation du levain</span><${Stepper} value=${Math.round(r.levainHydration * 100)} step=${5} min=${40} max=${150} onChange=${(v) => set('levainHydration', v / 100)} format=${(v) => v + ' %'} label="Hydratation du levain" /></div>
    </section>
    <div class="between"><h2>Formule (% du boulanger)</h2><span class="xs" style=${`color:${Math.abs(flourPct - 100) < 0.01 ? 'var(--green)' : 'var(--danger)'}`}>Farines ${E.fmt.pct(flourPct, 1)}</span></div>
    <section class="card stack" style="gap:8px">
      ${r.ingredients.map((g, i) => html`<div class="row" style="gap:6px">
        <input class="input grow" style="min-width:0" aria-label="Ingrédient" value=${g.name} onInput=${(e) => setIng(i, 'name', e.target.value)} />
        <select class="input" style="width:96px" aria-label="Type" value=${g.role} onChange=${(e) => setIng(i, 'role', e.target.value)}>${ROLE_OPTS.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select>
        <input class="input" style="width:64px;text-align:right" inputmode="decimal" aria-label="Pourcentage" value=${String(g.percent).replace('.', ',')} onInput=${(e) => setIng(i, 'percent', E.fmt.parseDecimal(e.target.value) ?? 0)} />
        <button class="iconbtn" style="width:36px;height:36px;flex-shrink:0" aria-label="Supprimer" onClick=${() => set('ingredients', r.ingredients.filter((_, j) => j !== i))}><${Icon} name="trash" size=${16} /></button>
      </div>`)}
      <button class="btn sm" onClick=${() => set('ingredients', [...r.ingredients, { id: E.uid('ing'), name: '', percent: 0, role: 'other' }])}>+ Ingrédient</button>
    </section>
    <h2>Étapes</h2>
    <section class="card list" style="padding:4px 14px">
      ${r.steps.map((s, i) => html`<div>
        <div class="listrow"><button class="grow" style="border:0;background:none;text-align:left;padding:0" aria-expanded=${open === i ? 'true' : 'false'} onClick=${() => setOpen(open === i ? null : i)}>
            <p class="small semi">${s.title || 'Sans titre'}</p><p class="xs muted">${E.fmt.dur(s.minutes)}${E.isFlexible(s) ? ' · flexible' : ''}${s.temperatureSensitive ? ' · selon la température' : ''}${s.folds ? ' · ' + s.folds + ' rabats' : ''}</p></button>
          <button class="iconbtn" style="width:34px;height:34px" aria-label="Monter" onClick=${() => set('steps', move(r.steps, i, -1))}>↑</button>
          <button class="iconbtn" style="width:34px;height:34px" aria-label="Descendre" onClick=${() => set('steps', move(r.steps, i, 1))}>↓</button></div>
        ${open === i && html`<div class="stack" style="padding:4px 0 12px">
          <input class="input" aria-label="Titre" value=${s.title} onInput=${(e) => setStep(i, 'title', e.target.value)} />
          <input class="input" aria-label="Détail" placeholder="Détail" value=${s.detail} onInput=${(e) => setStep(i, 'detail', e.target.value)} />
          <select class="input" aria-label="Type d’étape" value=${s.role} onChange=${(e) => setStep(i, 'role', e.target.value)}>${Object.entries(E.ROLES).map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select>
          <div class="between"><span class="small">Durée</span><${Stepper} value=${s.minutes} step=${5} min=${5} max=${2880} onChange=${(v) => setStep(i, 'minutes', v)} format=${E.fmt.dur} label="Durée" /></div>
          <div class="between"><span class="small">Varie avec la température</span><${Switch} on=${!!s.temperatureSensitive} onChange=${(v) => setStep(i, 'temperatureSensitive', v)} label="Varie avec la température" /></div>
          <div class="between"><span class="small">Durée flexible (évite la nuit)</span><${Switch} on=${E.isFlexible(s)} onChange=${(v) => set('steps', r.steps.map((x, j) => (j === i ? { ...x, minMinutes: v ? Math.round(x.minutes * 0.75) : null, maxMinutes: v ? Math.round(x.minutes * 1.25) : null } : x)))} label="Durée flexible" /></div>
          ${E.isFlexible(s) && html`<div class="between"><span class="small">Minimum</span><${Stepper} value=${s.minMinutes} step=${15} min=${5} max=${s.maxMinutes} onChange=${(v) => setStep(i, 'minMinutes', v)} format=${E.fmt.dur} label="Minimum" /></div>
            <div class="between"><span class="small">Maximum</span><${Stepper} value=${s.maxMinutes} step=${15} min=${s.minMinutes} max=${2880} onChange=${(v) => setStep(i, 'maxMinutes', v)} format=${E.fmt.dur} label="Maximum" /></div>`}
          <div class="between"><span class="small">Demande ma présence</span><${Switch} on=${s.isActive !== false} onChange=${(v) => setStep(i, 'isActive', v)} label="Demande ma présence" /></div>
          <div class="between"><span class="small">Mesurer le pH</span><${Switch} on=${!!s.measurePH} onChange=${(v) => setStep(i, 'measurePH', v)} label="Mesurer le pH" /></div>
          <div class="between"><span class="small">Rabats</span><${Stepper} value=${s.folds || 0} min=${0} max=${8} onChange=${(v) => setStep(i, 'folds', v)} label="Rabats" /></div>
          ${s.folds > 0 && html`<div class="between"><span class="small">Intervalle</span><${Stepper} value=${s.foldInterval || 30} step=${5} min=${10} max=${120} onChange=${(v) => setStep(i, 'foldInterval', v)} format=${(v) => v + ' min'} label="Intervalle des rabats" /></div>`}
          <button class="btn sm" style="color:var(--danger)" onClick=${() => { set('steps', r.steps.filter((_, j) => j !== i)); setOpen(null); }}>Supprimer l’étape</button>
        </div>`}
      </div>`)}
      <div class="listrow"><button class="btn sm" onClick=${() => { set('steps', [...r.steps, { id: E.uid('tpl'), title: 'Nouvelle étape', detail: '', role: 'other', minutes: 30, isActive: true, notify: true }]); setOpen(r.steps.length); }}>+ Étape</button></div>
    </section>
    <label class="field"><span>Notes</span><textarea class="input" value=${r.notes} onInput=${(e) => set('notes', e.target.value)}></textarea></label>
    <button class="btn primary" disabled=${!r.name.trim() || !r.steps.length} onClick=${save}>Enregistrer</button>
    ${src && html`<button class="btn" style="color:var(--danger)" onClick=${() => { if (confirm(`Supprimer « ${src.name} » ? Les fournées déjà réalisées sont conservées.`)) { update((x) => { x.recipes = x.recipes.filter((y) => y.id !== id); }); go('#/recettes'); } }}>Supprimer la recette</button>`}
  </main>`;
}
