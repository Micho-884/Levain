// Aperçu : Réglages › Méthode et fermentation (paramètres « chimiques » des calculs).
import { html, useState } from '../ui.js';
import * as E from '../engine.js';
import { useApp, setMethod, resetMethod, planContext } from '../state.js';
import { Back, Stepper, Switch, Icon, toast } from '../components.js';

const num = (v, d = 1, keep = false) => { let t = (+v).toFixed(d); if (!keep) t = t.replace(/\.?0+$/, ''); return t.replace('.', ','); };

function Row({ label, hint, children }) {
  return html`<div class="listrow" style="align-items:center;gap:10px"><div class="grow" style="min-width:0"><p class="small">${label}</p>${hint && html`<p class="xs muted" style="line-height:1.35">${hint}</p>`}</div>${children}</div>`;
}

export function MethodView() {
  const st = useApp();
  const m = st.settings.method;
  const [rid, setRid] = useState(st.recipes[0]?.id);
  const ref = m.referenceTemp, dpd = m.degreesPerDoubling, dough = m.doughTarget, friction = m.friction, withLevain = m.withLevain;
  const peak = m.peak, stiff = m.stiffSlowdown, before = m.feedBefore, after = m.feedAfter, flours = m.flours, ph = m.ph;
  const setRef = (v) => setMethod({ referenceTemp: v }), setDpd = (v) => setMethod({ degreesPerDoubling: v });
  const setDough = (v) => setMethod({ doughTarget: v }), setFriction = (v) => setMethod({ friction: v }), setWithLevain = (v) => setMethod({ withLevain: v });
  const setPeak = (v) => setMethod({ peak: v }), setStiff = (v) => setMethod({ stiffSlowdown: v });
  const setBefore = (v) => setMethod({ feedBefore: v }), setAfter = (v) => setMethod({ feedAfter: v });
  const setFlours = (v) => setMethod({ flours: v }), setPh = (v) => setMethod({ ph: v });

  const share = async () => {
    const file = new File([JSON.stringify({ app: 'levain', kind: 'methode', method: m }, null, 2)], 'Levain methode.json', { type: 'application/json' });
    try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: file.name }); return; } } catch { return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  };
  const importFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j.method) throw new Error();
      setMethod(j.method); toast('Méthode importée');
    } catch { toast('Ce fichier n’est pas une méthode Levain'); }
  };
  const r = st.recipes.find((x) => x.id === rid) || st.recipes[0];
  // durée totale réelle, calculée par le même moteur que le planning (levain choisi compris)
  const total = (t) => E.durations(E.recipeSteps(r), planContext(st, t)).reduce((a, b) => a + b, 0);
  const temps = [18, 20, 22, 24, 26, 28];
  const max = Math.max(...temps.map(total));
  const kitchen = st.settings.kitchenTemp;
  const base = E.doughBase();
  const water = E.waterTemp(kitchen);

  return html`<main class="screen">
    <${Back} to="#/reglages" label="Réglages" />
    <h1 style="font-size:28px">Méthode et fermentation</h1>
    <p class="small muted" style="line-height:1.45">Ces valeurs pilotent tous les calculs de durées, de levain et de température. Ce sont des <b>valeurs génériques</b> : remplacez-les par celles de votre méthode (École internationale de boulangerie).</p>

    <p class="over muted">1 · Température et durées</p>
    <section class="card list" style="padding:4px 14px">
      <${Row} label="Température de référence" hint="Les durées saisies dans les recettes valent à cette température">
        <${Stepper} value=${ref} step=${0.5} min=${16} max=${30} onChange=${setRef} format=${(v) => num(v) + ' °C'} label="Température de référence" /><//>
      <${Row} label="Écart qui double les durées" hint=${`${num(dpd)} °C de moins = étapes 2 fois plus longues ; ${num(dpd)} °C de plus = 2 fois plus courtes`}>
        <${Stepper} value=${dpd} step=${0.5} min=${4} max=${15} onChange=${setDpd} format=${(v) => num(v) + ' °C'} label="Écart qui double les durées" /><//>
      <${Row} label="Température du frigo" hint=${`Recettes écrites pour ${E.FRIDGE_REF_TEMP} °C : à ${num(m.fridgeTemp)} °C, les étapes au frigo durent ×${num(E.fridgeFactor(), 2, true)}`}>
        <${Stepper} value=${m.fridgeTemp} step=${0.5} min=${1} max=${10} onChange=${(v) => setMethod({ fridgeTemp: v })} format=${(v) => num(v) + ' °C'} label="Température du frigo" /><//>
    </section>
    <section class="card stack" style="gap:10px">
      <div class="between" style="gap:8px"><h3 style="font-size:17px">Impact sur la durée totale</h3>
        <select class="input" style="width:auto;min-height:36px;font-size:14px;max-width:190px" aria-label="Recette" onChange=${(e) => setRid(e.target.value)}>${st.recipes.map((x) => html`<option value=${x.id} selected=${x.id === r.id}>${x.name}</option>`)}</select></div>
      ${temps.map((t) => html`<div class="row" style="gap:10px">
        <span class=${'small num' + (t === kitchen ? ' bold' : '')} style="width:44px">${t} °C</span>
        <div class="grow" style="height:22px;background:var(--line-soft, #F1EBE2);border-radius:6px;overflow:hidden">
          <div style=${`height:100%;width:${(total(t) / max) * 100}%;background:${t === kitchen ? 'var(--accent)' : t === ref ? '#2B241E' : '#C9B9A6'};border-radius:6px`}></div></div>
        <span class=${'small num' + (t === kitchen ? ' bold' : '')} style="width:66px;text-align:right">${E.fmt.dur(Math.round(total(t) / 5) * 5)}</span></div>`)}
      <p class="xs muted" style="line-height:1.4">En orange : votre cuisine (${num(kitchen)} °C). En brun : la référence. Les étapes « selon la température » changent (rafraîchi, pointage, apprêt à température ambiante) ; les étapes au frigo suivent la température du frigo ; la cuisson ne bouge pas.</p>
    </section>

    <p class="over muted">2 · Température de la pâte</p>
    <section class="card list" style="padding:4px 14px">
      <${Row} label="Température de pâte visée" hint="En fin de pétrissage"><${Stepper} value=${dough} step=${0.5} min=${20} max=${28} onChange=${setDough} format=${(v) => num(v) + ' °C'} label="Température de pâte visée" /><//>
      <${Row} label="Échauffement au pétrissage" hint="À la main ≈ 2 °C · pétrin ≈ 6 à 10 °C"><${Stepper} value=${friction} step=${1} min=${0} max=${14} onChange=${setFriction} format=${(v) => num(v) + ' °C'} label="Échauffement au pétrissage" /><//>
      <${Row} label="Compter la température du levain" hint="Calcul à 4 températures au lieu de 3"><${Switch} on=${withLevain} onChange=${setWithLevain} label="Compter la température du levain" /><//>
    </section>
    <section class="card dark stack" style="gap:6px">
      <div class="between"><span class="small" style="color:var(--cream-label)">Température de base</span><span class="bold num" style="font-size:20px">${num(base)} °C</span></div>
      <div class="between"><span class="small" style="color:var(--cream-label)">Eau à utiliser</span><span class="bold num" style="font-size:20px;color:#F3B37A">${num(water)} °C</span></div>
      <p class="xs" style="color:var(--cream-text);line-height:1.4">Avec farine${withLevain ? ' et levain' : ''} à la température de la cuisine (${num(kitchen)} °C). Pendant une production, la température de l’eau s’affiche à l’étape où l’on verse l’eau.</p>
    </section>

    <p class="over muted">3 · Levain</p>
    <section class="card list" style="padding:4px 14px">
      <p class="xs muted" style="padding:10px 0 2px">Temps jusqu'au pic à ${num(ref)} °C (levain liquide, T80)</p>
      ${[['r111', '1:1:1'], ['r122', '1:2:2'], ['r155', '1:5:5'], ['r11010', '1:10:10']].map(([k, l]) => html`<${Row} label=${'Ratio ' + l}>
        <${Stepper} value=${peak[k]} step=${0.5} min=${1} max=${24} onChange=${(v) => setPeak({ ...peak, [k]: v })} format=${(v) => E.fmt.durH(v)} label=${'Pic au ratio ' + l} /><//>`)}
      <${Row} label="Levain dur" hint="Durées multipliées par"><${Stepper} value=${stiff} step=${0.05} min=${1} max=${2} onChange=${setStiff} format=${(v) => '×' + num(v, 2, true)} label="Levain dur" /><//>
      <${Row} label="Utilisable avant le pic" hint="Pour éviter une étape la nuit"><${Stepper} value=${before} step=${15} min=${0} max=${180} onChange=${setBefore} format=${E.fmt.dur} label="Utilisable avant le pic" /><//>
      <${Row} label="Utilisable après le pic"><${Stepper} value=${after} step=${15} min=${0} max=${240} onChange=${setAfter} format=${E.fmt.dur} label="Utilisable après le pic" /><//>
    </section>

    <p class="over muted">4 · Farines</p>
    <section class="card list" style="padding:4px 14px">
      <p class="xs muted" style="padding:10px 0 2px;line-height:1.4">Facteur de durée du levain (T80 = 1). En dessous de 1, le levain monte plus vite (farines complètes, seigle) ; au-dessus, plus lentement.</p>
      ${Object.entries(E.FLOURS).filter(([k]) => k !== 'autre').map(([k, v]) => html`<${Row} label=${v.label}>
        <${Stepper} value=${flours[k]} step=${0.05} min=${0.5} max=${1.5} onChange=${(x) => setFlours({ ...flours, [k]: x })} format=${(x) => '×' + num(x, 2, true)} label=${'Vitesse ' + v.label} /><//>`)}
    </section>

    <p class="over muted">5 · Acidité (pH)</p>
    <section class="card list" style="padding:4px 14px">
      <p class="xs muted" style="padding:10px 0 2px;line-height:1.4">Repères : une mesure hors de la plage s'affiche en orange, avec un conseil.</p>
      ${[['lev', 'Levain au pic'], ['bulk', 'Fin de pointage'], ['bread', 'Pain cuit']].map(([k, l]) => html`<div class="stack" style="gap:6px;padding:10px 0;border-top:1px solid var(--line-soft, #EEE6DB)">
        <p class="small">${l}</p>
        <div class="row" style="gap:8px;justify-content:space-between"><${Stepper} value=${ph[k][0]} step=${0.1} min=${3} max=${ph[k][1]} onChange=${(v) => setPh({ ...ph, [k]: [v, ph[k][1]] })} format=${(v) => num(v, 1, true)} label=${l + ' minimum'} />
        <span class="small muted">à</span><${Stepper} value=${ph[k][1]} step=${0.1} min=${ph[k][0]} max=${7} onChange=${(v) => setPh({ ...ph, [k]: [ph[k][0], v] })} format=${(v) => num(v, 1, true)} label=${l + ' maximum'} /></div></div>`)}
    </section>

    <div class="row"><button class="btn grow" onClick=${share}><${Icon} name="share" size=${18} />Partager</button>
      <label class="btn grow" style="cursor:pointer">Importer<input type="file" accept="application/json,.json" class="sr" onChange=${importFile} /></label></div>
    <button class="btn" style="color:var(--danger)" onClick=${() => { if (confirm('Rétablir toutes les valeurs génériques ?')) { resetMethod(); toast('Valeurs génériques rétablies'); } }}>Rétablir les valeurs génériques</button>
  </main>`;
}
