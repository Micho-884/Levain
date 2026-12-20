// Onglet Recettes : liste, fiche (planning), rétro-planning, formule, édition.
import { html, useState } from '../ui.js';
import * as E from '../engine.js';
import { S, useApp, update, byId, planContext, createBake, activeBake, selectedStarter , completeRecipe } from '../state.js';
import { Icon, Back, Chips, Stepper, Switch, Segment, Sheet, Timeline, Loaf, palette, go, toast } from '../components.js';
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
  const plan = E.planForward(E.recipeSteps(r), Date.now(), ctx);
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
    <h2>Cuisson</h2>
    <section class="card list" style="padding:4px 14px">
      ${r.bakeSteps.map((b, k) => html`<div class="listrow" style="gap:12px">
        <span style="width:28px;height:28px;border-radius:14px;background:#F6E3D3;color:var(--accent);display:grid;place-items:center;font-size:13px;font-weight:700;flex-shrink:0">${k + 1}</span>
        <span class="serif bold num" style="font-size:20px;width:74px">${b.temp} °C</span>
        <span class="semi num grow">${E.fmt.dur(b.minutes)}</span>
        ${b.note && html`<span class="pill brown">${b.note}</span>`}</div>`)}
      <div class="listrow between"><span class="small muted">Durée totale de cuisson</span><span class="bold num">${E.fmt.dur(r.bakeSteps.reduce((a, b) => a + b.minutes, 0))}</span></div>
    </section>
    <h2>Températures</h2>
    ${(() => {
      const base = r.baseTemp ?? E.doughBase(), dough = r.doughTemp ?? E.METHOD.doughTarget, k = st.settings.kitchenTemp;
      const water = base - k * (E.METHOD.withLevain ? 3 : 2);
      return html`<div class="grid2">
        <div class="tile"><p class="lab">Température de base</p><p class="val">${E.fmt.num(base)} °C</p><p class="lab">${r.baseTemp == null ? 'valeur de la méthode' : 'propre à la recette'}</p></div>
        <div class="tile"><p class="lab">Température de la pâte</p><p class="val">${E.fmt.num(dough)} °C</p><p class="lab">${r.doughTemp == null ? 'valeur de la méthode' : 'propre à la recette'}</p></div>
      </div>
      <section class="card dark row" style="gap:12px"><div class="grow"><p class="xs" style="color:var(--cream-label)">Eau à utiliser · cuisine à ${E.fmt.num(k)} °C</p><p class="big num" style="font-size:24px;color:#F3B37A">${E.fmt.num(Math.round(water))} °C</p></div>
        <p class="xs" style="color:var(--cream-text);max-width:170px;line-height:1.4">Base ${E.fmt.num(base)} − farine ${E.fmt.num(k)} − pièce ${E.fmt.num(k)}${E.METHOD.withLevain ? ` − levain ${E.fmt.num(k)}` : ''}</p></section>`;
    })()}
    <div class="between"><h2>Planification</h2><span class="xs semi" style="color:var(--green)">${plan.steps.filter((s) => s.active || s.notify).length} rappels</span></div>
    <${Segment} options=${[['direct', 'Direct'], ['j1', 'J+1']]} value=${r.schedule} onChange=${(v) => update((x) => { byId(x.recipes, id).schedule = v; })} />
    <p class="xs muted" style="margin-top:-4px;line-height:1.4">${r.schedule === 'j1' ? `J+1 : apprêt au frigo (${E.fmt.dur(r.proof.j1.minutes)} à ${E.fmt.num(E.METHOD.fridgeTemp)} °C), cuisson le lendemain.` : `Direct : tout le même jour, apprêt à température ambiante (${E.fmt.dur(r.proof.direct.minutes)} à ${E.fmt.num(E.METHOD.referenceTemp)} °C), pas de frigo.`}</p>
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
      <tfoot><tr><th scope="row" style="text-align:left;padding:10px 14px">Total pâte</th><td></td>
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
export function RecipeEdit({ id, back }) {
  const st = useApp();
  const src = id ? byId(st.recipes, id) : null;
  const [r, setR] = useState(() => {
    const x = JSON.parse(JSON.stringify(src || { ...seedRecipes()[0], id: null, name: '', builtIn: false, notes: '' }));
    // on édite en grammes ou en % (entiers) ; l'un recalcule l'autre
    x.bakeSteps = x.bakeSteps || [{ temp: 250, minutes: 20, note: 'Couvert' }, { temp: 230, minutes: 25, note: 'Découvert' }];
    if (x.baseTemp === undefined) x.baseTemp = null;
    if (x.doughTemp === undefined) x.doughTemp = null;
    if (!x.proof) x.proof = E.proofSettings(x);
    if (!x.schedule) x.schedule = E.defaultSchedule(x);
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
  const setProof = (mode, v) => set('proof', { ...r.proof, [mode]: { ...r.proof[mode], minutes: v, minMinutes: Math.round(v * (mode === 'j1' ? 0.67 : 0.75)), maxMinutes: Math.round(v * (mode === 'j1' ? 1.3 : 1.5)) } });
  const setBake = (k, f, v) => set('bakeSteps', r.bakeSteps.map((x, j) => (j === k ? { ...x, [f]: v } : x)));
  const setStep = (i, k, v) => set('steps', r.steps.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const move = (list, i, d) => { const a = [...list]; const [x] = a.splice(i, 1); a.splice(Math.max(0, Math.min(a.length, i + d)), 0, x); return a; };
  const cleaned = () => {
    const ings = r.ingredients.filter((i) => i.name.trim());
    const tot = ings.reduce((a, i) => a + (+i.grams || 0), 0);
    const clean = { ...r, name: r.name.trim(), pieceWeight: Math.round(tot / r.pieces),
      ingredients: ings.map(({ grams, ...i }) => ({ ...i, percent: Math.round(+i.percent || 0) })) };
    delete clean.difficulty;
    return clean;
  };
  const done = (rid, msg) => {
    go(back === 'prod' ? '#/production/nouvelle?r=' + rid : '#/recettes/' + rid);
    toast(msg);
  };
  // Recette existante : choisir entre modifier la recette de base et enregistrer une nouvelle recette
  const save = () => {
    if (!src) {
      const rid = E.uid('rec');
      update((x) => { x.recipes.push(completeRecipe({ ...cleaned(), id: rid, createdAt: Date.now(), builtIn: false })); });
      return done(rid, 'Recette créée');
    }
    openSheet(SaveRecipeSheet, { base: src, data: cleaned(), onDone: done });
  };
  const flourG = r.ingredients.filter((i) => i.role === 'flour').reduce((a, i) => a + (+i.grams || 0), 0);
  const totalG = r.ingredients.reduce((a, i) => a + (+i.grams || 0), 0);
  const nFlours = r.ingredients.filter((i) => i.role === 'flour').length;
  const totalPct = r.ingredients.reduce((a, i) => a + (+i.percent || 0), 0);
  const cols = 'display:grid;grid-template-columns:1fr 72px 66px 30px;gap:6px;align-items:start';
  return html`<main class="screen">
    <${Back} label=${back ? 'Nouvelle production' : 'Retour'} /><h1 style="font-size:28px">${src ? 'Modifier la recette' : 'Nouvelle recette'}</h1>
    ${back && html`<p class="small muted" style="margin-top:-6px">À l’enregistrement, vous choisirez de modifier la recette de base ou d’en créer une nouvelle, puis vous reviendrez à la Nouvelle production.</p>`}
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
      ${r.ingredients.map((g, i) => html`<div key=${g.id} style=${cols}>
        <div class="stack" style="gap:4px;min-width:0">
          <input class="input" style="min-width:0" aria-label="Ingrédient" placeholder="Nom" value=${g.name} onInput=${(e) => setIng(i, 'name', e.target.value)} />
          <select class="input" style="min-height:40px;font-size:15px" aria-label=${'Type de ' + (g.name || 'l’ingrédient')} onChange=${(e) => setRole(i, e.target.value)}>${ROLE_OPTS.map(([v, l]) => html`<option value=${v} selected=${g.role === v}>${l}</option>`)}</select>
        </div>
        <input class="input num" style="text-align:right;padding:0 10px" inputmode="decimal" aria-label=${'Grammes de ' + (g.name || 'l’ingrédient')} value=${String(g.grams ?? 0)} onInput=${(e) => setGrams(i, E.fmt.parseDecimal(e.target.value) ?? 0)} />
        <label class="input num" style=${`display:flex;align-items:center;justify-content:flex-end;gap:2px;padding:0 8px;${g.role === 'flour' && nFlours === 1 ? 'background:var(--line-soft, #F1EBE2);color:var(--muted)' : ''}`}>
          <input style="border:0;background:none;width:100%;text-align:right;font:inherit;color:inherit;outline:none;padding:0" inputmode="numeric" aria-label=${'Pourcentage de ' + (g.name || 'l’ingrédient')}
            disabled=${g.role === 'flour' && nFlours === 1} value=${String(Math.round(+g.percent || 0))} onChange=${(e) => setPct(i, E.fmt.parseDecimal(e.target.value) ?? 0)} /><span class="small muted">%</span></label>
        <button class="iconbtn" style="width:32px;height:46px" aria-label="Supprimer" onClick=${() => set('ingredients', r.ingredients.filter((_, j) => j !== i))}><${Icon} name="trash" size=${16} /></button>
      </div>`)}
      <div style=${cols + ';padding-top:8px;border-top:1px solid var(--line)'}>
        <span class="semi">Total pâte</span><span class="semi num" style="text-align:right">${E.fmt.grams(totalG)}</span><span></span><span></span></div>
      ${flourG === 0 ? html`<p class="xs" style="color:var(--danger)">Indiquez au moins une farine (type « Farine ») pour calculer les %.</p>`
        : html`<p class="xs muted">Modifiez les grammes ou les % : l’autre colonne se met à jour. Si vous changez le % d’une farine, les autres farines s’ajustent pour rester à 100 % ; le poids total de pâte est conservé.</p>`}
      <button class="btn sm" onClick=${() => set('ingredients', [...r.ingredients, { id: E.uid('ing'), name: '', grams: 0, percent: 0, role: 'other' }])}>+ Ingrédient</button>
    </section>
    <h2>Cuisson</h2>
    <section class="card stack" style="gap:10px">
      <div style="display:grid;grid-template-columns:84px 92px 1fr 30px;gap:6px;font-size:12px;color:var(--muted);font-weight:600;padding-bottom:6px;border-bottom:1px solid var(--line)">
        <span>Température</span><span>Durée</span><span>Remarque</span><span></span></div>
      ${r.bakeSteps.map((b, k) => html`<div style="display:grid;grid-template-columns:84px 92px 1fr 30px;gap:6px;align-items:center">
        <label class="input num" style="display:flex;align-items:center;gap:2px;padding:0 8px"><input style="border:0;background:none;width:100%;text-align:right;font:inherit;outline:none;padding:0" inputmode="numeric" aria-label=${'Température du palier ' + (k + 1)} value=${b.temp} onChange=${(e) => setBake(k, 'temp', E.fmt.parseDecimal(e.target.value) ?? 0)} /><span class="small muted">°C</span></label>
        <label class="input num" style="display:flex;align-items:center;gap:2px;padding:0 8px"><input style="border:0;background:none;width:100%;text-align:right;font:inherit;outline:none;padding:0" inputmode="numeric" aria-label=${'Durée du palier ' + (k + 1)} value=${b.minutes} onChange=${(e) => setBake(k, 'minutes', E.fmt.parseDecimal(e.target.value) ?? 0)} /><span class="small muted">min</span></label>
        <input class="input" style="min-width:0" placeholder="Couvert, buée…" aria-label=${'Remarque du palier ' + (k + 1)} value=${b.note} onInput=${(e) => setBake(k, 'note', e.target.value)} />
        <button class="iconbtn" style="width:30px;height:46px" aria-label="Supprimer le palier" disabled=${r.bakeSteps.length === 1} onClick=${() => set('bakeSteps', r.bakeSteps.filter((_, j) => j !== k))}><${Icon} name="trash" size=${16} /></button></div>`)}
      <div class="between" style="padding-top:8px;border-top:1px solid var(--line)"><span class="semi">Total</span><span class="semi num">${E.fmt.dur(r.bakeSteps.reduce((a, b) => a + (+b.minutes || 0), 0))}</span></div>
      <p class="xs muted">La durée de l’étape de cuisson du planning suit ce total.</p>
      <button class="btn sm" onClick=${() => set('bakeSteps', [...r.bakeSteps, { temp: r.bakeSteps[r.bakeSteps.length - 1]?.temp ?? 230, minutes: 10, note: '' }])}>+ Température</button>
    </section>
    <h2>Températures</h2>
    <section class="card list" style="padding:4px 14px">
      <div class="listrow"><div class="grow"><p class="small">Température de base</p><p class="xs muted">${r.baseTemp == null ? 'Méthode : ' + E.fmt.num(E.doughBase()) + ' °C' : 'Propre à cette recette'}</p></div>
        <${Stepper} value=${r.baseTemp ?? E.doughBase()} step=${1} min=${30} max=${100} onChange=${(v) => set('baseTemp', v)} format=${(v) => v + ' °C'} label="Température de base" /></div>
      <div class="listrow"><div class="grow"><p class="small">Température de la pâte</p><p class="xs muted">${r.doughTemp == null ? 'Méthode : ' + E.fmt.num(E.METHOD.doughTarget) + ' °C' : 'Propre à cette recette'}</p></div>
        <${Stepper} value=${r.doughTemp ?? E.METHOD.doughTarget} step=${0.5} min=${18} max=${30} onChange=${(v) => set('doughTemp', v)} format=${(v) => E.fmt.num(v) + ' °C'} label="Température de la pâte" /></div>
      ${(r.baseTemp != null || r.doughTemp != null) && html`<div class="listrow"><button class="link" onClick=${() => setR({ ...r, baseTemp: null, doughTemp: null })}>Reprendre les valeurs de la méthode</button></div>`}
    </section>
    <h2>Planification</h2>
    <section class="card stack" style="gap:8px">
      <p class="small semi">Mode habituel</p>
      <${Segment} options=${[['direct', 'Direct'], ['j1', 'J+1']]} value=${r.schedule} onChange=${(v) => set('schedule', v)} />
      <div class="list">
        <div class="listrow"><div class="grow"><p class="small">Apprêt direct</p><p class="xs muted">À ${E.fmt.num(E.METHOD.referenceTemp)} °C, ajusté selon la cuisine</p></div>
          <${Stepper} value=${r.proof.direct.minutes} step=${15} min=${30} max=${480} onChange=${(v) => setProof('direct', v)} format=${E.fmt.dur} label="Apprêt direct" /></div>
        <div class="listrow"><div class="grow"><p class="small">Apprêt au frigo (J+1)</p><p class="xs muted">À ${E.fmt.num(E.METHOD.fridgeTemp)} °C</p></div>
          <${Stepper} value=${r.proof.j1.minutes} step=${30} min=${240} max=${1440} onChange=${(v) => setProof('j1', v)} format=${E.fmt.dur} label="Apprêt au frigo" /></div>
      </div>
      <p class="xs muted">Le mode peut aussi être changé à chaque Nouvelle production.</p>
    </section>
    <p class="small semi muted" style="margin:4px 0 -4px">Étapes de la recette</p>
    <section class="card list" style="padding:4px 14px">
      ${r.steps.map((s, i) => html`<div>
        <div class="listrow"><button class="grow" style="border:0;background:none;text-align:left;padding:0" aria-expanded=${open === i ? 'true' : 'false'} onClick=${() => setOpen(open === i ? null : i)}>
            <p class="small semi">${i === E.proofIndex(r.steps) ? (r.schedule === 'j1' ? 'Apprêt au frigo' : 'Apprêt à température ambiante') : s.title || 'Sans titre'}</p><p class="xs muted">${i === E.proofIndex(r.steps) ? E.fmt.dur(r.proof[r.schedule].minutes) + (r.schedule === 'j1' ? ' · J+1, au frigo' : ' · Direct, selon la température') : s.role === 'bake' && r.bakeSteps?.length ? E.fmt.dur(r.bakeSteps.reduce((a, b) => a + (+b.minutes || 0), 0)) + ' · selon la cuisson' : E.fmt.dur(s.minutes)}${E.isFlexible(s) && i !== E.proofIndex(r.steps) ? ' · flexible' : ''}${s.temperatureSensitive ? ' · selon la température' : ''}${s.cold && i !== E.proofIndex(r.steps) ? ' · au frigo' : ''}${s.folds ? ' · ' + s.folds + ' tour' + (s.folds > 1 ? 's' : '') : ''}</p></button>
          <button class="iconbtn" style="width:34px;height:34px" aria-label="Monter" onClick=${() => set('steps', move(r.steps, i, -1))}>↑</button>
          <button class="iconbtn" style="width:34px;height:34px" aria-label="Descendre" onClick=${() => set('steps', move(r.steps, i, 1))}>↓</button></div>
        ${open === i && html`<div class="stack" style="padding:4px 0 12px">
          <input class="input" aria-label="Titre" value=${s.title} onInput=${(e) => setStep(i, 'title', e.target.value)} />
          <input class="input" aria-label="Détail" placeholder="Détail" value=${s.detail} onInput=${(e) => setStep(i, 'detail', e.target.value)} />
          <select class="input" aria-label="Type d’étape" onChange=${(e) => setStep(i, 'role', e.target.value)}>${Object.entries(E.ROLES).map(([v, l]) => html`<option value=${v} selected=${s.role === v}>${l}</option>`)}</select>
          ${i === E.proofIndex(r.steps) && html`<div class="between"><span class="small">Durée de l’apprêt ${r.schedule === 'j1' ? '(J+1, au frigo)' : '(Direct)'}</span>
            <${Stepper} value=${r.proof[r.schedule].minutes} step=${r.schedule === 'j1' ? 30 : 15} min=${r.schedule === 'j1' ? 240 : 30} max=${r.schedule === 'j1' ? 1440 : 480} onChange=${(v) => setProof(r.schedule, v)} format=${E.fmt.dur} label="Durée de l’apprêt" /></div>
            <p class="xs muted">L’autre mode garde sa propre durée (réglable dans Planification, au-dessus).</p>`}
${i !== E.proofIndex(r.steps) && !(s.role === 'bake' && r.bakeSteps?.length) && html`          <div class="between"><span class="small">Durée</span><${Stepper} value=${s.minutes} step=${5} min=${5} max=${2880} onChange=${(v) => setStep(i, 'minutes', v)} format=${E.fmt.dur} label="Durée" /></div>
          <div class="between"><span class="small">Varie avec la température de la cuisine</span><${Switch} on=${!!s.temperatureSensitive} onChange=${(v) => set('steps', r.steps.map((x, j) => (j === i ? { ...x, temperatureSensitive: v, cold: v ? false : x.cold } : x)))} label="Varie avec la température de la cuisine" /></div>
          <div class="between"><span class="small">Au frigo (varie avec la température du frigo)</span><${Switch} on=${!!s.cold} onChange=${(v) => set('steps', r.steps.map((x, j) => (j === i ? { ...x, cold: v, temperatureSensitive: v ? false : x.temperatureSensitive } : x)))} label="Au frigo" /></div>
          <div class="between"><span class="small">Durée flexible (évite la nuit)</span><${Switch} on=${E.isFlexible(s)} onChange=${(v) => set('steps', r.steps.map((x, j) => (j === i ? { ...x, minMinutes: v ? Math.round(x.minutes * 0.75) : null, maxMinutes: v ? Math.round(x.minutes * 1.25) : null } : x)))} label="Durée flexible" /></div>
          ${E.isFlexible(s) && html`<div class="between"><span class="small">Minimum</span><${Stepper} value=${s.minMinutes} step=${15} min=${5} max=${s.maxMinutes} onChange=${(v) => setStep(i, 'minMinutes', v)} format=${E.fmt.dur} label="Minimum" /></div>
            <div class="between"><span class="small">Maximum</span><${Stepper} value=${s.maxMinutes} step=${15} min=${s.minMinutes} max=${2880} onChange=${(v) => setStep(i, 'maxMinutes', v)} format=${E.fmt.dur} label="Maximum" /></div>`}
`}
          <div class="between"><span class="small">Demande ma présence</span><${Switch} on=${s.isActive !== false} onChange=${(v) => setStep(i, 'isActive', v)} label="Demande ma présence" /></div>
          <div class="between"><span class="small">Mesurer le pH</span><${Switch} on=${!!s.measurePH} onChange=${(v) => setStep(i, 'measurePH', v)} label="Mesurer le pH" /></div>
          <div class="between"><span class="small">Tours</span><${Stepper} value=${s.folds || 0} min=${0} max=${8} onChange=${(v) => setStep(i, 'folds', v)} label="Tours" /></div>
          ${s.folds > 0 && html`<p class="xs muted">Répartis de façon égale : un tour toutes les ${E.fmt.dur(E.round5(s.minutes / (s.folds + 1)))} (à ${E.fmt.num(E.METHOD.referenceTemp)} °C ; l’écart suit la durée réelle de l’étape).</p>`}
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

/** Enregistrer les changements : modifier la recette de base ou créer une nouvelle recette. */
export function SaveRecipeSheet({ base, data, onDone, onClose }) {
  const [mode, setMode] = useState('update');
  const [name, setName] = useState(data.name === base.name ? `${base.name} (variante)` : data.name);
  const ok = mode === 'update' || name.trim();
  const confirm = () => {
    onClose();
    if (mode === 'update') {
      update((x) => { Object.assign(byId(x.recipes, base.id), { ...data, id: base.id }); });
      onDone(base.id, `« ${data.name} » mise à jour`);
    } else {
      const rid = E.uid('rec');
      update((x) => { x.recipes.push(completeRecipe({ ...data, id: rid, name: name.trim(), createdAt: Date.now(), builtIn: false })); });
      onDone(rid, `Nouvelle recette « ${name.trim()} » créée`);
    }
  };
  const opt = (v, title, sub) => html`<button type="button" role="radio" aria-checked=${mode === v ? 'true' : 'false'} class="card row" style=${`text-align:left;gap:12px;${mode === v ? 'border:2px solid var(--accent);background:#FBF1E8' : ''}`} onClick=${() => setMode(v)}>
    <span aria-hidden="true" style=${`width:22px;height:22px;border-radius:50%;flex-shrink:0;${mode === v ? 'border:7px solid var(--accent)' : 'border:2px solid #CDBFAE'}`}></span>
    <div class="grow"><p class="semi">${title}</p><p class="xs muted" style="line-height:1.35">${sub}</p></div></button>`;
  return html`<${Sheet} onClose=${onClose} label="Enregistrer la recette">
    <h2 style="font-size:23px">Enregistrer les changements</h2>
    <div class="stack" style="gap:8px" role="radiogroup" aria-label="Comment enregistrer">
      ${opt('update', `Modifier la recette de base`, `« ${base.name} » est remplacée par cette version, pour toutes les prochaines productions.`)}
      ${opt('new', 'Enregistrer comme nouvelle recette', `« ${base.name} » reste inchangée ; une nouvelle recette est créée.`)}
    </div>
    ${mode === 'new' && html`<label class="field"><span>Nom de la nouvelle recette</span><input class="input" value=${name} onInput=${(e) => setName(e.target.value)} /></label>`}
    <button class="btn primary" disabled=${!ok} onClick=${confirm}>${mode === 'update' ? 'Modifier la recette' : 'Créer la nouvelle recette'}</button>
    <button class="btn" onClick=${onClose}>Annuler</button>
  </${Sheet}>`;
}
