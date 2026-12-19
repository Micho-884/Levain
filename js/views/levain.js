// Onglet Levain : levains, courbe personnalisée, rafraîchi, mesures.
import { html, useState } from '../ui.js';
import * as E from '../engine.js';
import { S, useApp, update, byId, activeStarters, selectedStarter, sortedFeedings, lastFeeding, starterStatus, starterInput, isNeglected, daysSinceFeed, isRising, predictedPeak, learnedCalibration, newStarter } from '../state.js';
import { Icon, Back, Chips, Stepper, Switch, DecimalInput, Sheet, RiseChart, Jar, go, toast } from '../components.js';
import { openSheet } from '../sheets.js';

const pillTone = (t) => (t === 'green' ? 'green' : t === 'blue' ? 'blue' : 'brown');
const typeLabel = (s) => (s.hydration < E.FERMENT.stiffThreshold ? 'Levain dur ' : 'Liquide ') + E.fmt.pct(s.hydration * 100);

// ───────────── Mon levain ─────────────
export function StarterHome() {
  const st = useApp();
  const list = activeStarters(st);
  const s = selectedStarter(st);
  const now = Date.now();
  return html`<main class="screen">
    <header class="between" style="align-items:flex-start">
      <div><p class="small muted">${E.fmt.headDate(now)}</p><h1>Mon levain</h1></div>
      <a class="iconbtn" href="#/reglages" aria-label="Réglages"><${Icon} name="sliders" /></a>
    </header>
    ${!s ? html`<section class="card empty stack" style="align-items:center">
        <${Jar} w=${70} h=${86} /><h2>Pas encore de levain</h2>
        <p class="small muted">Créez votre levain pour planifier ses rafraîchis, suivre sa courbe de pousse et son pH.</p>
        <a class="btn primary" href="#/levain/nouveau">Créer mon levain</a></section>`
    : html`
      <div class="chips scroll">
        ${list.map((x) => html`<button class=${'chip round' + (x.id === s.id ? ' on' : '')} onClick=${() => update((y) => { y.settings.selectedStarter = x.id; })}>
          ${x.name}${isNeglected(x, st.settings.neglectDays) ? html` <span aria-label="à nourrir" style="display:inline-block;width:8px;height:8px;border-radius:4px;background:#C2410C;margin-left:4px"></span>` : ''}</button>`)}
        <a class="iconbtn" style="width:36px;height:36px;border-style:dashed;flex-shrink:0" href="#/levain/liste" aria-label="Gérer mes levains"><${Icon} name="plus" size=${16} /></a>
      </div>
      <a class="card row" href=${'#/levain/' + s.id} style="text-decoration:none;color:inherit;gap:14px">
        <${Jar} />
        <div class="grow">
          <div class="between"><h2 style="font-size:22px">${s.name}</h2><span class=${'pill ' + pillTone(starterStatus(s).tone)}>${starterStatus(s).label}</span></div>
          <p class="small muted" style="margin-top:4px">${[E.blendLabel(s.blend), E.fmt.pct(s.hydration * 100), s.lastPH != null ? 'pH ' + E.fmt.ph(s.lastPH) : null].filter(Boolean).join(' · ')}</p>
          ${lastFeeding(s) && html`<p class="small muted">Rafraîchi ${E.fmt.day(lastFeeding(s).date).toLowerCase()} à ${E.fmt.time(lastFeeding(s).date)}</p>`}
        </div></a>
      <section class="card dark stack" style="gap:8px">
        <p class="over">Prochain rafraîchi</p>
        ${s.nextFeedAt && s.nextFeedAt > now
          ? html`<p class="big" style="font-size:30px">${E.fmt.relDayTime(s.nextFeedAt)}</p><p class="small" style="color:var(--cream-text)">Sortir ${s.name} du frigo à ${E.fmt.time(s.nextFeedAt - E.HOUR)}.</p>`
          : html`<p class="big" style="font-size:30px">À programmer</p><p class="small" style="color:var(--cream-text)">Rafraîchissez maintenant ou choisissez une date.</p>`}
        <div class="row" style="margin-top:4px"><a class="btn bright grow" href=${'#/levain/' + s.id + '/rafraichir'}>Rafraîchir maintenant</a>
          <a class="iconbtn" style="background:transparent;border-color:#5A4C3E;color:var(--ground);border-radius:14px;width:48px;height:48px" href=${'#/levain/' + s.id} aria-label="Programmer le prochain rafraîchi"><${Icon} name="cal" /></a></div>
      </section>
      ${(() => {
        const f = lastFeeding(s);
        const input = f ? { ...f.input, calibration: learnedCalibration(s) } : starterInput(s);
        return html`<section class="card">
          <div class="between" style="align-items:flex-start"><div><h3>Courbe de pousse</h3>
            <p class="xs muted">${f ? 'Dernier rafraîchi · ' + E.ratioLabel(input.ratio) : 'Modèle · ' + E.ratioLabel(input.ratio) + ' à ' + E.fmt.num(input.roomTemp) + ' °C'}</p></div>
            <a class="link" href=${'#/levain/' + s.id + '/courbe'}>Personnaliser ›</a></div>
          <${RiseChart} input=${input} start=${f?.date} measures=${f?.measures || []} maxHours=${10} />
        </section>`;
      })()}
      <section class="stack">
        <div class="between"><h3>Historique</h3><a class="link" href=${'#/levain/' + s.id}>Tout voir</a></div>
        ${!s.feedings.length && html`<p class="small muted">Aucun rafraîchi enregistré.</p>`}
        ${sortedFeedings(s).slice(0, 3).map((f) => html`<${FeedingRow} f=${f} />`)}
      </section>`}
  </main>`;
}

function FeedingRow({ f }) {
  return html`<div class="card tight between">
    <div><p class="small semi">${E.fmt.day(f.date)} · ratio ${E.ratioLabel(f.input.ratio)}</p>
      <p class="xs muted">${E.fmt.grams(f.starterG)} levain · ${E.fmt.grams(f.waterG)} eau · ${E.fmt.grams(f.flourG)} farine</p></div>
    <div style="text-align:right">${f.peakAt && html`<p class="small semi" style="color:var(--green)">${f.peakRise ? '×' + E.fmt.num(f.peakRise) + ' en ' : 'Pic en '}${E.fmt.durH((f.peakAt - f.date) / E.HOUR)}</p>`}
      ${f.ph != null && html`<p class="xs" style="color:var(--blue)">pH ${E.fmt.ph(f.ph)}</p>`}</div>
  </div>`;
}

// ───────────── Mes levains ─────────────
export function StartersList() {
  const st = useApp();
  const list = activeStarters(st);
  const sel = selectedStarter(st);
  const set = (k, v) => update((x) => { x.settings[k] = v; });
  return html`<main class="screen">
    <${Back} to="#/levain" label="Mon levain" /><h1 style="font-size:28px">Mes levains</h1>
    ${list.map((s) => {
      const neglected = isNeglected(s, st.settings.neglectDays);
      const f = lastFeeding(s);
      return html`<section class="card stack" style=${`gap:6px;${s.id === sel?.id ? 'border:2px solid var(--ink)' : ''}`}>
        <div class="between"><h2 style="font-size:20px">${s.name}</h2>
          ${neglected ? html`<span class="pill warn">À nourrir</span>` : s.id === sel?.id ? html`<span class="pill dark">Actif</span>` : isRising(s) ? html`<span class="pill green">En pousse</span>` : ''}</div>
        <p class="small muted">${[typeLabel(s), E.blendLabel(s.blend), s.lastPH != null ? 'pH ' + E.fmt.ph(s.lastPH) : null].filter(Boolean).join(' · ')}</p>
        ${neglected ? html`<div class="row card tight" style="background:#FDF1E7;border:0"><span style="color:var(--warn)"><${Icon} name="warn" size=${18} /></span>
            <p class="small grow" style="color:#7C2D12">Pas nourri depuis ${daysSinceFeed(s)} jours</p>
            <a class="btn sm primary" href=${'#/levain/' + s.id + '/rafraichir'}>Rafraîchir</a></div>`
          : html`<div class="between"><span class=${'pill ' + pillTone(starterStatus(s).tone)}>${starterStatus(s).label}</span>
            <span class="small semi">${isRising(s) && f ? 'Pic prévu ' + E.fmt.time(predictedPeak(f)) : s.nextFeedAt ? 'Rafraîchi ' + E.fmt.relDayTime(s.nextFeedAt).toLowerCase() : ''}</span></div>`}
        <div class="row" style="gap:16px;margin-top:2px">
          ${s.id !== sel?.id && html`<button class="link" onClick=${() => set('selectedStarter', s.id)}>Choisir</button>`}
          <a class="link" href=${'#/levain/' + s.id}>Détails</a><a class="link" href=${'#/levain/' + s.id + '/modifier'}>Modifier</a></div>
      </section>`;
    })}
    <a class="btn" href="#/levain/nouveau" style="border-style:dashed;background:transparent">+ Ajouter un levain</a>
    <section class="card list" style="padding:4px 16px">
      <div class="listrow"><div class="grow"><p>Alerte « pas nourri »</p><p class="xs muted">Au-delà de ${st.settings.neglectDays} jours</p></div>
        <${Stepper} value=${st.settings.neglectDays} min=${2} max=${30} onChange=${(v) => set('neglectDays', v)} format=${(v) => v + ' j'} label="Délai d’alerte" /></div>
      <div class="listrow"><div class="grow"><p>Rappel de sortie du frigo</p><p class="xs muted">1 h avant chaque rafraîchi</p></div>
        <${Switch} on=${st.settings.takeOutReminder} onChange=${(v) => set('takeOutReminder', v)} label="Rappel de sortie du frigo" /></div>
    </section>
  </main>`;
}

// ───────────── Création / modification ─────────────
export function StarterEdit({ id }) {
  const st = useApp();
  const s = id ? byId(st.starters, id) : null;
  const sorted = s ? [...s.blend].sort((a, b) => b.share - a.share) : [];
  const [name, setName] = useState(s?.name || '');
  const [hyd, setHyd] = useState(s ? Math.round(s.hydration * 100) : 100);
  const [main, setMain] = useState(sorted[0]?.kind || 't80');
  const [second, setSecond] = useState(sorted[1]?.kind || 'seigle');
  const [share, setShare] = useState(sorted[1] ? Math.round(sorted[1].share * 100) : s ? 0 : 20);
  const [storage, setStorage] = useState(s?.storage || 'fridge');
  const [fridge, setFridge] = useState(s?.fridgeTemp ?? 5);
  const [notes, setNotes] = useState(s?.notes || '');
  const blend = () => (share <= 0 || second === main ? [{ kind: main, share: 1 }] : share >= 100 ? [{ kind: second, share: 1 }]
    : [{ kind: main, share: 1 - share / 100 }, { kind: second, share: share / 100 }]);
  const save = () => {
    const data = { name: name.trim(), hydration: hyd / 100, blend: blend(), storage, fridgeTemp: fridge, notes };
    let newId = id;
    update((x) => {
      if (s) Object.assign(byId(x.starters, id), data, { pref: { ...byId(x.starters, id).pref } });
      else { const n = newStarter(data); newId = n.id; x.starters.push(n); x.settings.selectedStarter = n.id; }
    });
    go('#/levain/' + newId);
  };
  const flourOpts = Object.entries(E.FLOURS).map(([k, v]) => html`<option value=${k}>${v.label}</option>`);
  return html`<main class="screen">
    <${Back} label="Retour" /><h1 style="font-size:28px">${s ? 'Modifier ' + s.name : 'Nouveau levain'}</h1>
    <label class="field"><span>Nom</span><input class="input" placeholder="Ex. Gaston" value=${name} onInput=${(e) => setName(e.target.value)} /></label>
    <div class="field"><span>Consistance</span>
      <${Chips} options=${[100, 50]} value=${hyd >= 75 ? 100 : 50} onChange=${setHyd} label=${(v) => (v === 100 ? 'Liquide' : 'Dur')} />
      <div class="between"><span class="small">Hydratation</span><${Stepper} value=${hyd} step=${5} min=${40} max=${150} onChange=${setHyd} format=${(v) => v + ' %'} label="Hydratation" /></div></div>
    <div class="grid2">
      <label class="field"><span>Farine principale</span><select class="input" value=${main} onChange=${(e) => setMain(e.target.value)}>${flourOpts}</select></label>
      <label class="field"><span>Seconde farine</span><select class="input" value=${second} onChange=${(e) => setSecond(e.target.value)}>${flourOpts}</select></label>
    </div>
    <div class="between"><span class="small">Part de la seconde farine</span><${Stepper} value=${share} step=${5} min=${0} max=${100} onChange=${setShare} format=${(v) => v + ' %'} label="Part de la seconde farine" /></div>
    <div class="field"><span>Conservation</span><${Chips} options=${['fridge', 'room']} value=${storage} onChange=${setStorage} label=${(v) => (v === 'fridge' ? 'Au frigo' : 'Température ambiante')} /></div>
    ${storage === 'fridge' && html`<div class="between"><span class="small">Température du frigo</span><${Stepper} value=${fridge} min=${1} max=${10} onChange=${setFridge} format=${(v) => v + ' °C'} label="Température du frigo" /></div>`}
    <label class="field"><span>Notes</span><textarea class="input" value=${notes} onInput=${(e) => setNotes(e.target.value)} placeholder="Origine, habitudes…"></textarea></label>
    <button class="btn primary" disabled=${!name.trim()} onClick=${save}>Enregistrer</button>
    ${s && html`<button class="btn" style="color:var(--danger)" onClick=${() => { if (confirm(`Archiver ${s.name} ? Son historique est conservé dans la sauvegarde.`)) { update((x) => { byId(x.starters, id).archived = true; if (x.settings.selectedStarter === id) x.settings.selectedStarter = null; }); go('#/levain/liste'); } }}>Archiver ce levain</button>`}
  </main>`;
}

// ───────────── Détail d'un levain ─────────────
const toLocalInput = (ms) => { const d = new Date(ms); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export function StarterDetail({ id }) {
  const st = useApp();
  const s = byId(st.starters, id);
  if (!s) return html`<main class="screen"><${Back} to="#/levain" label="Mon levain" /><p>Levain introuvable.</p></main>`;
  const f = lastFeeding(s);
  const setNext = (ms) => update((x) => { byId(x.starters, id).nextFeedAt = ms; });
  return html`<main class="screen">
    <${Back} to="#/levain" label="Mon levain" />
    <div class="between"><h1 style="font-size:28px">${s.name}</h1><a class="btn sm" href=${'#/levain/' + id + '/modifier'}>Modifier</a></div>
    <p class="small muted">${[typeLabel(s), E.blendLabel(s.blend), starterStatus(s).label].join(' · ')}</p>
    <section class="card stack">
      <div class="between"><h3>Prochain rafraîchi</h3><${Switch} on=${!!s.nextFeedAt} onChange=${(v) => setNext(v ? Date.now() + E.DAY : null)} label="Programmer le prochain rafraîchi" /></div>
      ${s.nextFeedAt && html`<input class="input" type="datetime-local" aria-label="Date et heure du prochain rafraîchi" value=${toLocalInput(s.nextFeedAt)} onChange=${(e) => e.target.value && setNext(new Date(e.target.value).getTime())} />
        <p class="xs muted">Rappel dans l’onglet Production${st.settings.takeOutReminder ? ', avec la sortie du frigo 1 h avant' : ''}.</p>`}
      <a class="btn primary" href=${'#/levain/' + id + '/rafraichir'}>Rafraîchir maintenant</a>
    </section>
    ${f && html`<section class="card stack">
      <h3>Dernier rafraîchi</h3>
      <p class="small">${E.fmt.dayTime(f.date)} · ${E.ratioLabel(f.input.ratio)} · ${E.fmt.grams(f.starterG)} + ${E.fmt.grams(f.waterG)} + ${E.fmt.grams(f.flourG)}</p>
      <div class="chips wrap">${f.ph != null && html`<span class="pill blue">pH ${E.fmt.ph(f.ph)}</span>`}
        ${f.peakAt ? html`<span class="pill green">Pic en ${E.fmt.durH((f.peakAt - f.date) / E.HOUR)}</span>` : html`<span class="pill brown">Pic prévu ${E.fmt.time(predictedPeak(f))}</span>`}
        ${f.measures?.length > 0 && html`<span class="pill brown">${f.measures.length} mesure${f.measures.length > 1 ? 's' : ''}</span>`}</div>
      <div class="row"><button class="btn grow" onClick=${() => openSheet(MeasureFeedSheet, { starterId: id, feedingId: f.id })}>+ Mesure (hauteur, pH)</button>
        ${!f.peakAt && html`<button class="btn grow" onClick=${() => update((x) => { const ff = byId(byId(x.starters, id).feedings, f.id); ff.peakAt = Date.now(); ff.peakRise = Math.max(0, ...(ff.measures || []).map((m) => m.rise)) || null; })}>Au pic maintenant</button>`}</div>
    </section>`}
    <section class="stack"><h3>Historique</h3>
      ${!s.feedings.length && html`<p class="small muted">Aucun rafraîchi.</p>`}
      ${sortedFeedings(s).map((x) => html`<${FeedingRow} f=${x} />`)}</section>
    <section class="card"><h3>Apprentissage</h3>
      <p class="small" style="margin-top:6px">Correction de la courbe : <b>×${E.fmt.num(learnedCalibration(s), 2)}</b></p>
      <p class="xs muted" style="margin-top:4px">Calculée à partir des pics que vous notez : plus vous mesurez, plus les prévisions collent à votre levain.</p></section>
  </main>`;
}

export function MeasureFeedSheet({ starterId, feedingId, onClose }) {
  const f = byId(byId(S.state.starters, starterId).feedings, feedingId);
  const [h, setH] = useState(Math.max(0.5, Math.round(((Date.now() - f.date) / E.HOUR) * 2) / 2));
  const [rise, setRise] = useState(1.5);
  const [ph, setPh] = useState(null);
  const save = () => {
    update((x) => {
      const s = byId(x.starters, starterId);
      const ff = byId(s.feedings, feedingId);
      ff.measures = [...(ff.measures || []), { h, rise, ph }].sort((a, b) => a.h - b.h);
      if (ph != null) { ff.ph = ph; s.lastPH = ph; }
      const best = ff.measures.reduce((a, b) => (b.rise > a.rise ? b : a));
      if (ff.measures[ff.measures.length - 1].rise < best.rise) { ff.peakAt = ff.date + best.h * E.HOUR; ff.peakRise = best.rise; }
    });
    toast('Mesure ajoutée');
    onClose();
  };
  return html`<${Sheet} onClose=${onClose} label="Nouvelle mesure">
    <h2 style="font-size:22px">Nouvelle mesure</h2>
    <div class="card list" style="padding:4px 14px">
      <div class="listrow"><span class="grow">Temps écoulé</span><${Stepper} value=${h} step=${0.5} min=${0.5} max=${24} onChange=${setH} format=${E.fmt.durH} label="Temps écoulé" /></div>
      <div class="listrow"><span class="grow">Volume</span><${Stepper} value=${rise} step=${0.1} min=${1} max=${3.5} onChange=${setRise} format=${(v) => '×' + E.fmt.num(v)} label="Volume" /></div>
      <div class="listrow"><span class="grow">pH (facultatif)</span><${DecimalInput} value=${ph} onChange=${setPh} label="pH" /></div>
    </div>
    <p class="xs muted">Astuce : un élastique autour du bocal au niveau de départ permet de lire le volume d’un coup d’œil.</p>
    <button class="btn primary block" onClick=${save}>Ajouter</button>
  </${Sheet}>`;
}

// ───────────── Courbe personnalisée ─────────────
const REF = { ratio: E.RATIOS.r122, blend: [{ kind: 't80', share: 1 }], waterTemp: 24, flourTemp: 24, roomTemp: 24, calibration: 1 };
export function CurveView({ id }) {
  const st = useApp();
  const s = byId(st.starters, id);
  const [inp, setInp] = useState(() => (s ? starterInput(s) : E.defaultInput()));
  if (!s) return html`<main class="screen"><${Back} to="#/levain" label="Mon levain" /></main>`;
  const stiff = E.isStiff(inp);
  const eff = { ...inp, calibration: learnedCalibration(s) };
  const mainFlour = [...inp.blend].sort((a, b) => b.share - a.share)[0]?.kind;
  const set = (k, v) => setInp({ ...inp, [k]: v });
  const f = lastFeeding(s);
  const temp = (k, label) => html`<div class="tile" style="text-align:center;background:var(--ground);border:0">
    <p class="lab">${label}</p>
    <div class="between"><button class="link" style="text-decoration:none;font-size:20px;min-width:30px;min-height:34px" aria-label=${label + ' : moins un degré'} onClick=${() => set(k, inp[k] - 1)}>−</button>
      <span class="bold num">${inp[k]}°</span>
      <button class="link" style="text-decoration:none;font-size:20px;min-width:30px;min-height:34px" aria-label=${label + ' : plus un degré'} onClick=${() => set(k, inp[k] + 1)}>+</button></div></div>`;
  return html`<main class="screen">
    <${Back} to="#/levain" label=${s.name} /><div><h1 style="font-size:28px">Courbe personnalisée</h1><p class="small muted" style="margin-top:4px">Réglez vos paramètres : la courbe se recalcule.</p></div>
    <section class="card stack" style="gap:6px">
      <div class="between"><p class="serif bold" style="font-size:20px">Pic ≈ ${E.fmt.durH(E.peakHours(eff))}</p><p class="small semi" style="color:var(--accent)">×${E.fmt.num(E.peakRise(eff))}</p></div>
      <div class="row xs muted" style="gap:14px"><span>━ Ma courbe</span><span>╌ Modèle</span><span style="color:var(--blue)">● Mes mesures</span></div>
      <${RiseChart} input=${eff} reference=${REF} measures=${f?.measures || []} height=${170} />
    </section>
    <section class="card list" style="padding:4px 14px">
      <div class="listrow"><span class="grow small semi">Ratio</span><${Chips} compact options=${stiff ? [E.RATIOS.stiff112, E.RATIOS.stiff125] : [E.RATIOS.r111, E.RATIOS.r122, E.RATIOS.r155]} value=${inp.ratio} eq=${E.sameRatio} label=${E.ratioLabel} onChange=${(v) => set('ratio', v)} /></div>
      <div class="listrow"><span class="grow small semi">Levain</span><${Chips} compact options=${[false, true]} value=${stiff} label=${(v) => (v ? 'Dur 50 %' : 'Liquide 100 %')} onChange=${(v) => set('ratio', v ? E.RATIOS.stiff112 : E.RATIOS.r122)} /></div>
      <div class="listrow"><span class="grow small semi">Farine</span><${Chips} compact options=${['t65', 't80', 't110', 'seigle']} value=${mainFlour} label=${E.flourLabel} onChange=${(k) => set('blend', [{ kind: k, share: 1 }])} /></div>
      <div style="padding:10px 0"><p class="small semi muted" style="margin-bottom:6px">Températures · levain au mélange ≈ ${Math.round(E.mixTemperature(inp))} °C</p>
        <div class="grid3">${temp('waterTemp', 'Eau')}${temp('flourTemp', 'Farine')}${temp('roomTemp', 'Pièce')}</div></div>
    </section>
    <div class="row">
      <button class="btn primary grow" onClick=${() => { update((x) => { const y = byId(x.starters, id); y.pref = { ratio: inp.ratio, waterTemp: inp.waterTemp, flourTemp: inp.flourTemp, roomTemp: inp.roomTemp }; y.blend = inp.blend; }); toast('Enregistré pour ' + s.name); }}>Enregistrer pour ${s.name}</button>
      <button class="btn" disabled=${!f} onClick=${() => openSheet(MeasureFeedSheet, { starterId: id, feedingId: f.id })}>+ Mesure</button>
    </div>
    ${!f && html`<p class="xs muted">Les mesures se rattachent à un rafraîchi : rafraîchissez d’abord votre levain.</p>`}
  </main>`;
}

// ───────────── Rafraîchir ─────────────
export function FeedView({ id, target }) {
  const st = useApp();
  const s = byId(st.starters, id);
  const pref = s ? starterInput(s) : E.defaultInput();
  const [ratio, setRatio] = useState(pref.ratio);
  const [grams, setGrams] = useState(target ? E.starterNeeded(target, pref.ratio) : 50);
  const [room, setRoom] = useState(st.settings.kitchenTemp);
  const [water, setWater] = useState(pref.waterTemp);
  const [ph, setPh] = useState(null);
  const [fridge, setFridge] = useState(true);
  const [days, setDays] = useState(6);
  if (!s) return html`<main class="screen"><${Back} to="#/levain" label="Mon levain" /></main>`;
  const input = { ...pref, ratio, roomTemp: room, waterTemp: water };
  const plan = E.feedingPlan(grams, ratio, s.blend);
  const ph_ = E.peakHours(input);
  const now = Date.now();
  const peak = now + ph_ * E.HOUR;
  const ratios = s.hydration < E.FERMENT.stiffThreshold ? [E.RATIOS.stiff112, E.RATIOS.stiff125, E.RATIOS.r111] : [E.RATIOS.r111, E.RATIOS.r122, E.RATIOS.r155];
  const launch = () => {
    update((x) => {
      const y = byId(x.starters, id);
      y.feedings.push({ id: E.uid('feed'), date: now, starterG: plan.starter, waterG: plan.water, flourG: plan.flour, input: { ...input, blend: y.blend },
        ph, peakAt: null, peakRise: null, fridgeAt: fridge ? peak : null, measures: [], notes: '' });
      if (ph != null) y.lastPH = ph;
      y.pref = { ...y.pref, ratio, waterTemp: water };
      y.storage = fridge ? 'fridge' : 'room';
      y.nextFeedAt = now + days * E.DAY;
    });
    toast('Rafraîchi lancé · rappels dans l’onglet Production');
    go('#/levain');
  };
  const rows = [
    [E.fmt.time(now), 'Mélanger', `${E.fmt.grams(plan.starter)} levain + ${E.fmt.grams(plan.water)} eau + ${E.fmt.grams(plan.flour)} farine`, 'var(--accent)'],
    [E.fmt.time(now), `Pousse à ${room} °C`, `Doit doubler de volume · ≈ ${E.fmt.durH(ph_)}`, 'var(--accent)'],
    [E.fmt.time(peak), 'Pic d’activité', `×${E.fmt.num(E.peakRise(input))} · prêt à utiliser · noter le pH`, 'var(--accent)'],
    [E.fmt.time(peak), fridge ? `Au frigo à ${E.fmt.num(s.fridgeTemp)} °C` : 'Reste à température ambiante', `Prochain rafraîchi dans ${days} jours`, 'var(--blue)'],
  ];
  return html`<main class="screen">
    <${Back} label=${s.name} /><h1 style="font-size:28px">Rafraîchir ${s.name}</h1>
    ${target && html`<p class="small muted">Pour obtenir ${E.fmt.grams(target)} de levain (+10 % de marge).</p>`}
    <div class="field"><span>Ratio levain : eau : farine</span>
      <div class="segment" style="grid-template-columns:repeat(3,minmax(0,1fr))">${ratios.map((r) => html`<button class=${E.sameRatio(r, ratio) ? 'on' : ''} onClick=${() => { setRatio(r); if (target) setGrams(E.starterNeeded(target, r)); }}>${E.ratioLabel(r)}</button>`)}</div></div>
    <section class="card list" style="padding:4px 14px">
      <div class="listrow"><span class="grow">Levain de départ</span><${Stepper} value=${grams} step=${10} min=${10} max=${500} onChange=${setGrams} format=${(v) => v + ' g'} label="Levain de départ" /></div>
      <div class="listrow"><span class="grow">Cuisine</span><${Chips} compact options=${[20, 22, 24, 26]} value=${room} onChange=${setRoom} label=${(v) => v + '°'} /></div>
      <div class="listrow"><span class="grow">Eau</span><${Stepper} value=${water} min=${5} max=${40} onChange=${setWater} format=${(v) => v + ' °C'} label="Température de l’eau" /></div>
      <div class="listrow"><span class="grow">pH au pic <span class="xs muted">· facultatif</span></span><${DecimalInput} value=${ph} onChange=${setPh} label="pH au pic" /></div>
    </section>
    <section class="card dark stack" style="gap:8px">
      <div class="grid3">${[['Levain', plan.starter], [`Eau à ${water} °C`, plan.water], ['Farine', plan.flour]].map(([l, g]) => html`<div><p class="xs" style="color:var(--cream-label)">${l}</p><p class="big num">${E.fmt.grams(g)}</p></div>`)}</div>
      <p class="small" style="color:var(--cream-text)">${plan.split.length > 1 ? 'dont ' + plan.split.map((x) => `${E.fmt.grams(x.grams)} de ${E.flourLabel(x.kind)}`).join(' et ') + ' · ' : ''}total ${E.fmt.grams(plan.total)}</p>
    </section>
    <section class="card"><h3 style="margin-bottom:8px">Planning</h3>
      <div class="tl">${rows.map(([t, a, b, c]) => html`<div class="it"><div class="tm" style="text-align:left;width:46px"><p class="small bold num">${t}</p></div>
        <div class="rail"><i style=${'background:' + c}></i><b></b></div><div class="tx"><p class="small semi">${a}</p><p class="xs muted">${b}</p></div></div>`)}</div>
      <div class="between" style="margin-top:6px"><span class="small">Mettre au frigo après le pic</span><${Switch} on=${fridge} onChange=${setFridge} label="Mettre au frigo après le pic" /></div>
      <div class="between" style="margin-top:8px"><span class="small">Prochain rafraîchi</span><${Stepper} value=${days} min=${1} max=${14} onChange=${setDays} format=${(v) => 'dans ' + v + ' j'} label="Prochain rafraîchi" /></div>
    </section>
    <button class="btn primary" onClick=${launch}><${Icon} name="bell" />Lancer et programmer les rappels</button>
  </main>`;
}
