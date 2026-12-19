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
      ${r.category && html`<span class="pill brown" style="margin-top:6px">${r.category}</span>`}</div>
    <span class="muted"><${Icon} name="chev" size=${16} /></span>
  </a>`;
}

// ───────────── Fiche recette ─────────────
export function RecipeDetail({ id }) {
  const st = useApp();
  const r = byId(st.recipes, id);
  if (!r) return html`<main class="screen"><${Back} to="#/recettes" label="Recettes" /><p>Recette introuvable.</p></main>`;
  const ctx = { ...planContext(st), quiet: null };
  const plan = E.planForward(r.steps, Date.now(), ctx);
  const scaled = E.scale(r.ingredients, r.pieces * r.pieceWeight);
  const starter = selectedStarter(st);
  return html`<main class="screen">
    <${Back} to="#/recettes" label="Recettes" />
    <div class="between"><h1 style="font-size:28px">${r.name}</h1><a class="btn sm" href=${'#/recettes/' + id + '/modifier'}>Modifier</a></div>
    <p class="small muted">${r.pieces} × ${E.fmt.grams(r.pieceWeight)} · ${E.fmt.pct(hydrationOf(r))} d’eau</p>
    <section class="card dark">
      <p class="over">Si vous commencez maintenant</p>
      <p class="big" style="font-size:21px;margin-top:2px">Pain prêt ${E.fmt.dayTime(plan.end).toLowerCase()}</p>
      <p class="xs" style="color:var(--cream-text);margin-top:2px">Durée ${E.fmt.dur((plan.end - plan.start) / E.MIN)} · l’heure se choisit dans « Faire cette recette »</p>
    </section>
    <div class="grid4">${scaled.map((i) => html`<div class="tile"><p class="serif bold num" style="font-size:17px">${E.fmt.grams(i.grams)}</p><p class="lab" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${i.name}</p></div>`)}</div>
    <a class="btn" href=${'#/recettes/' + id + '/formule'}>Liste des ingrédients en %</a>
    <div class="between"><h2>Étapes & rappels</h2><span class="xs semi" style="color:var(--green)">${plan.steps.filter((s) => s.active || s.notify).length} rappels</span></div>
    <div class="card"><${Timeline} steps=${plan.steps} kitchen=${st.settings.kitchenTemp} /></div>
    <a class="btn primary" href=${'#/production/nouvelle?r=' + id}><${Icon} name="oven" size=${18} />Faire cette recette</a>
    ${starter && html`<p class="xs muted">Rafraîchi calculé pour ${starter.name} à ${st.settings.kitchenTemp} °C.</p>`}
    <button class="btn" style="color:var(--danger);margin-top:8px" onClick=${() => openSheet(DeleteRecipeSheet, { id })}><${Icon} name="trash" size=${18} />Supprimer cette recette</button>
  </main>`;
}

// ───────────── Rétro-planning ─────────────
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
        <td style="text-align:right;padding:10px 14px;color:var(--muted);border-bottom:1px solid var(--line-soft)">${E.fmt.pct(i.percent, 0)}</td>
        <td style="text-align:right;padding:10px 14px;font-weight:700;border-bottom:1px solid var(--line-soft)">${E.fmt.grams(i.grams)}</td></tr>`)}</tbody>
      <tfoot><tr><th scope="row" style="text-align:left;padding:10px 14px">Total pâte</th><td style="text-align:right;padding:10px 14px;color:var(--muted);white-space:nowrap">${E.fmt.pct(E.totalPercent(r.ingredients), 0)}</td>
        <td class="serif" style="text-align:right;padding:10px 14px;font-weight:700;font-size:17px">${E.fmt.grams(total)}</td></tr></tfoot>
    </table>
    <p class="small" style="padding:0 4px">Eau à <b>${E.fmt.num(Math.round(E.waterTemp(st.settings.kitchenTemp)))} °C</b> pour une pâte à ${E.fmt.num(E.METHOD.doughTarget)} °C (cuisine à ${E.fmt.num(st.settings.kitchenTemp)} °C)</p>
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
  const [r, setR] = useState(() => {
    const x = JSON.parse(JSON.stringify(src || { ...seedRecipes()[0], id: null, name: '', builtIn: false, notes: '' }));
    // on édite en grammes ou en % (entiers) ; l'un recalcule l'autre
    const pr = E.roundPercents(x.ingredients);
    x.ingredients = E.scale(pr, x.pieces * x.pieceWeight).map((g) => ({ ...g, grams: Math.round(g.grams) }));
    return x;
  });
  const [open, setOpen] = useState(null);
  const set = (k, v) => setR({ ...r, [k]: v });
  const setIng = (i, k, v) => set('ingredients', r.ingredients.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const setGrams = (i, v) => set('ingredients', E.percentsFromGrams(r.ingredients.map((x, j) => (j === i ? { ...x, grams: v } : x))));
  const setRole = (i, v) => set('ingredients', E.percentsFromGrams(r.ingredients.map((x, j) => (j === i ? { ...x, role: v } : x))));
  const setPct = (i, v) => set('ingredients', E.setPercent(r.ingredients, i, v));
  const setStep = (i, k, v) => set('steps', r.steps.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const move = (list, i, d) => { const a = [...list]; const [x] = a.splice(i, 1); a.splice(Math.max(0, Math.min(a.length, i + d)), 0, x); return a; };
  const save = () => {
    const ings = r.ingredients.filter((i) => i.name.trim());
    const tot = ings.reduce((a, i) => a + (+i.grams || 0), 0);
    const clean = { ...r, name: r.name.trim(), pieceWeight: Math.round(tot / r.pieces),
      ingredients: ings.map(({ grams, ...i }) => ({ ...i, percent: Math.round(+i.percent || 0) })) };
    delete clean.difficulty;
    let rid = id;
    update((x) => {
      if (src) Object.assign(byId(x.recipes, id), clean);
      else { rid = E.uid('rec'); x.recipes.push({ ...clean, id: rid, createdAt: Date.now() }); }
    });
    go('#/recettes/' + rid);
  };
  const flourG = r.ingredients.filter((i) => i.role === 'flour').reduce((a, i) => a + (+i.grams || 0), 0);
  const totalG = r.ingredients.reduce((a, i) => a + (+i.grams || 0), 0);
  const nFlours = r.ingredients.filter((i) => i.role === 'flour').length;
  const totalPct = r.ingredients.reduce((a, i) => a + (+i.percent || 0), 0);
  const cols = 'display:grid;grid-template-columns:1fr 72px 66px 30px;gap:6px;align-items:start';
  return html`<main class="screen">
    <${Back} label="Retour" /><h1 style="font-size:28px">${src ? 'Modifier la recette' : 'Nouvelle recette'}</h1>
    <label class="field"><span>Nom</span><input class="input" value=${r.name} onInput=${(e) => set('name', e.target.value)} /></label>
    <label class="field"><span>Catégorie</span><input class="input" value=${r.category} onInput=${(e) => set('category', e.target.value)} /></label>
    <section class="card list" style="padding:4px 14px">
      <div class="listrow"><span class="grow">Pièces</span><${Stepper} value=${r.pieces} min=${1} max=${12} onChange=${(v) => set('pieces', v)} label="Pièces" /></div>
      <div class="listrow"><span class="grow">Poids par pièce</span><span class="semi num">${E.fmt.grams(Math.round(totalG / r.pieces))}</span></div>
      <div class="listrow"><span class="grow">Hydratation du levain</span><${Stepper} value=${Math.round(r.levainHydration * 100)} step=${5} min=${40} max=${150} onChange=${(v) => set('levainHydration', v / 100)} format=${(v) => v + ' %'} label="Hydratation du levain" /></div>
    </section>
    <div class="between"><h2>Ingrédients</h2><span class="xs muted">% du boulanger : farines = 100 %</span></div>
    <section class="card stack" style="gap:10px">
      <div style=${cols + ';font-size:12px;color:var(--muted);font-weight:600;padding-bottom:6px;border-bottom:1px solid var(--line)'}>
        <span>Ingrédient</span><span style="text-align:right">Grammes</span><span style="text-align:right">%</span><span></span></div>
      ${r.ingredients.map((g, i) => html`<div style=${cols}>
        <div class="stack" style="gap:4px;min-width:0">
          <input class="input" style="min-width:0" aria-label="Ingrédient" placeholder="Nom" value=${g.name} onInput=${(e) => setIng(i, 'name', e.target.value)} />
          <select class="input" style="min-height:30px;padding:2px 28px 2px 10px;font-size:13px;width:auto;align-self:flex-start" aria-label="Type" value=${g.role} onChange=${(e) => setRole(i, e.target.value)}>${ROLE_OPTS.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select>
        </div>
        <input class="input num" style="text-align:right;padding:0 10px" inputmode="decimal" aria-label=${'Grammes de ' + (g.name || 'l’ingrédient')} value=${String(g.grams ?? 0)} onInput=${(e) => setGrams(i, E.fmt.parseDecimal(e.target.value) ?? 0)} />
        <label class="input num" style=${`display:flex;align-items:center;justify-content:flex-end;gap:2px;padding:0 8px;${g.role === 'flour' && nFlours === 1 ? 'background:var(--line-soft, #F1EBE2);color:var(--muted)' : ''}`}>
          <input style="border:0;background:none;width:100%;text-align:right;font:inherit;color:inherit;outline:none;padding:0" inputmode="numeric" aria-label=${'Pourcentage de ' + (g.name || 'l’ingrédient')}
            disabled=${g.role === 'flour' && nFlours === 1} value=${String(Math.round(+g.percent || 0))} onChange=${(e) => setPct(i, E.fmt.parseDecimal(e.target.value) ?? 0)} /><span class="small muted">%</span></label>
        <button class="iconbtn" style="width:32px;height:46px" aria-label="Supprimer" onClick=${() => set('ingredients', r.ingredients.filter((_, j) => j !== i))}><${Icon} name="trash" size=${16} /></button>
      </div>`)}
      <div style=${cols + ';padding-top:8px;border-top:1px solid var(--line)'}>
        <span class="semi">Total pâte</span><span class="semi num" style="text-align:right">${E.fmt.grams(totalG)}</span><span class="small muted num" style="text-align:right;padding-right:8px">${Math.round(totalPct)} %</span><span></span></div>
      ${flourG === 0 ? html`<p class="xs" style="color:var(--danger)">Indiquez au moins une farine (type « Farine ») pour calculer les %.</p>`
        : html`<p class="xs muted">Modifiez les grammes ou les % : l’autre colonne se met à jour. Si vous changez le % d’une farine, les autres farines s’ajustent pour rester à 100 % ; le poids total de pâte est conservé.</p>`}
      <button class="btn sm" onClick=${() => set('ingredients', [...r.ingredients, { id: E.uid('ing'), name: '', grams: 0, percent: 0, role: 'other' }])}>+ Ingrédient</button>
    </section>
    <h2>Étapes</h2>
    <section class="card list" style="padding:4px 14px">
      ${r.steps.map((s, i) => html`<div>
        <div class="listrow"><button class="grow" style="border:0;background:none;text-align:left;padding:0" aria-expanded=${open === i ? 'true' : 'false'} onClick=${() => setOpen(open === i ? null : i)}>
            <p class="small semi">${s.title || 'Sans titre'}</p><p class="xs muted">${E.fmt.dur(s.minutes)}${E.isFlexible(s) ? ' · flexible' : ''}${s.temperatureSensitive ? ' · selon la température' : ''}${s.cold ? ' · au frigo' : ''}${s.folds ? ' · ' + s.folds + ' rabats' : ''}</p></button>
          <button class="iconbtn" style="width:34px;height:34px" aria-label="Monter" onClick=${() => set('steps', move(r.steps, i, -1))}>↑</button>
          <button class="iconbtn" style="width:34px;height:34px" aria-label="Descendre" onClick=${() => set('steps', move(r.steps, i, 1))}>↓</button></div>
        ${open === i && html`<div class="stack" style="padding:4px 0 12px">
          <input class="input" aria-label="Titre" value=${s.title} onInput=${(e) => setStep(i, 'title', e.target.value)} />
          <input class="input" aria-label="Détail" placeholder="Détail" value=${s.detail} onInput=${(e) => setStep(i, 'detail', e.target.value)} />
          <select class="input" aria-label="Type d’étape" value=${s.role} onChange=${(e) => setStep(i, 'role', e.target.value)}>${Object.entries(E.ROLES).map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select>
          <div class="between"><span class="small">Durée</span><${Stepper} value=${s.minutes} step=${5} min=${5} max=${2880} onChange=${(v) => setStep(i, 'minutes', v)} format=${E.fmt.dur} label="Durée" /></div>
          <div class="between"><span class="small">Varie avec la température de la cuisine</span><${Switch} on=${!!s.temperatureSensitive} onChange=${(v) => set('steps', r.steps.map((x, j) => (j === i ? { ...x, temperatureSensitive: v, cold: v ? false : x.cold } : x)))} label="Varie avec la température de la cuisine" /></div>
          <div class="between"><span class="small">Au frigo (varie avec la température du frigo)</span><${Switch} on=${!!s.cold} onChange=${(v) => set('steps', r.steps.map((x, j) => (j === i ? { ...x, cold: v, temperatureSensitive: v ? false : x.temperatureSensitive } : x)))} label="Au frigo" /></div>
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
    <button class="btn primary" disabled=${!r.name.trim() || !r.steps.length || flourG === 0} onClick=${save}>Enregistrer</button>
    ${src && html`<button class="btn" style="color:var(--danger)" onClick=${() => { if (confirm(`Supprimer « ${src.name} » ? Les fournées déjà réalisées sont conservées.`)) { update((x) => { x.recipes = x.recipes.filter((y) => y.id !== id); }); go('#/recettes'); } }}>Supprimer la recette</button>`}
  </main>`;
}

/** Confirmation « Supprimer cette recette ». */
export function DeleteRecipeSheet({ id, onClose }) {
  const st = useApp();
  const r = byId(st.recipes, id);
  if (!r) return null;
  const used = st.bakes.filter((b) => b.recipeId === id && (b.status === 'active' || b.status === 'planned')).length;
  const done = st.bakes.filter((b) => b.recipeId === id && b.status === 'done').length;
  const del = () => {
    onClose();
    update((x) => { x.recipes = x.recipes.filter((y) => y.id !== id); });
    go('#/recettes');
    toast(`Recette « ${r.name} » supprimée`);
  };
  return html`<${Sheet} onClose=${onClose} label="Supprimer cette recette">
    <div style="width:52px;height:52px;border-radius:16px;background:var(--warn-soft);color:var(--danger);display:grid;place-items:center"><${Icon} name="trash" size=${26} /></div>
    <h2 style="font-size:23px">Êtes-vous sûr de vouloir supprimer « ${r.name} » ?</h2>
    <ul class="small" style="margin:0;padding-left:20px;line-height:1.6">
      <li>la formule et les étapes seront définitivement supprimées ;</li>
      <li>${done ? `vos ${done} réalisation${done > 1 ? 's' : ''} restent dans Mon fournil` : 'Mon fournil n’est pas modifié'}${used ? ` ; la production en cours ou programmée continue normalement` : ''}.</li>
    </ul>
    <button class="btn" style="background:var(--danger);color:#fff;border-color:var(--danger)" onClick=${del}>Oui, supprimer la recette</button>
    <button class="btn" onClick=${onClose}>Non, garder</button>
  </${Sheet}>`;
}
