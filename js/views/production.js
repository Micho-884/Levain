// Onglet Production : remplace widgets, Live Activity, Dynamic Island et notifications.
import { html, useState, useEffect } from '../ui.js';
import * as E from '../engine.js';
import { S, useApp, update, activeBake, plannedBakes, activeStarters, foldDone, completeStep, beginBake, ack, byId, starterStatus, isNeglected, daysSinceFeed, lastFeeding, isRising, predictedPeak, foldTimesOf } from '../state.js';
import { dueTasks, upcomingTasks } from '../tasks.js';
import { Icon, Ring, Progress, go, toast } from '../components.js';
import { openSheet } from '../sheets.js';
import { ReporterSheet, DurationSheet, MeasureSheet, endFlow } from './bake.js';
import { keepAwake, isAwake, wakeLockSupported, unlockAudio } from '../services.js';
import { CalendarSheet, calendarStatus } from './calendar.js';
import { CancelSheet } from './newprod.js';

export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

export function doTask(t) {
  unlockAudio();
  switch (t.kind) {
    case 'fold': foldDone(t.bakeId); toast(`${t.title} noté`); break;
    case 'step': if (completeStep(t.bakeId)) endFlow(t.bakeId); break;
    case 'start': beginBake(t.bakeId); toast('Fournée démarrée'); break;
    case 'feed': go('#/levain/' + t.starterId + '/rafraichir'); break;
    case 'fridge':
      update((x) => { const s = byId(x.starters, t.starterId); if (s) s.storage = 'fridge'; x.acks[t.id] = Date.now(); });
      break;
    default: ack(t.id);
  }
}

export function Production() {
  const st = useApp();
  const now = useNow(1000);
  const due = dueTasks(st, now);
  const next = upcomingTasks(st, now, 8);
  const b = activeBake(st);
  const planned = plannedBakes(st);
  const starters = activeStarters(st);
  const [awake, setAwake] = useState(isAwake());

  const toggleAwake = async () => {
    unlockAudio();
    const on = !st.settings.wakeLock;
    update((x) => { x.settings.wakeLock = on; });
    setAwake(await keepAwake(on));
    if (on && !wakeLockSupported()) toast('Écran allumé non disponible sur cet appareil');
  };
  useEffect(() => { const t = setInterval(() => setAwake(isAwake()), 3000); return () => clearInterval(t); }, []);

  return html`<main class="screen">
    <header class="stack" style="gap:6px">
      <div class="between"><p class="small muted">${E.fmt.headDate(now)} · ${E.fmt.time(now)}</p>
        <a class="iconbtn" href="#/reglages" aria-label="Réglages" style="width:38px;height:38px"><${Icon} name="sliders" size=${18} /></a></div>
      <div class="between"><h1>Production</h1>
        <div class="row" style="gap:8px">
        <button class=${'btn sm' + (awake ? ' dark' : '')} aria-pressed=${st.settings.wakeLock ? 'true' : 'false'} onClick=${toggleAwake}><${Icon} name="sun" size=${16} />Écran allumé</button></div>
      </div>
      <div class="chips wrap">
        <span class="pill green">Hors ligne · tout est sur l’appareil</span>
        <button class=${'pill ' + (st.settings.sound ? 'blue' : 'brown')} style="border:0" onClick=${() => { unlockAudio(); update((x) => { x.settings.sound = !x.settings.sound; }); }}>
          <${Icon} name=${st.settings.sound ? 'sound' : 'mute'} size=${14} />Son des rappels : ${st.settings.sound ? 'activé' : 'coupé'}</button>
      </div>
      <a class="btn primary" href="#/production/nouvelle" style="margin-top:6px"><${Icon} name="plus" size=${18} />Nouvelle production</a>
    </header>

    ${due.length > 0 && html`<${DueBanner} task=${due[0]} more=${due.length - 1} now=${now} />`}

    ${b ? html`<${BakeCard} b=${b} now=${now} />` : html`<section class="card empty stack">
        <h2>Aucune production en cours</h2>
        <p class="small muted">Touchez « Nouvelle production » : choisissez une recette, l’heure où vous voulez votre pain, et suivez ici chaque étape.</p>
      </section>`}

    ${b && html`<div class="grid4">
      <div class="tile"><p class="lab">Pâte</p><p class="val">${b.doughTemp != null ? E.fmt.temp(b.doughTemp) : '—'}</p></div>
      <div class="tile"><p class="lab">pH pâte</p><p class="val" style=${(() => { const k = b.phEndBulk != null ? 'bulk' : 'lev'; const t = E.phStatus(k, b.phEndBulk ?? b.phStarter); return t && t !== 'ok' ? 'color:var(--warn)' : ''; })()}>${b.phEndBulk != null ? E.fmt.ph(b.phEndBulk) : b.phStarter != null ? E.fmt.ph(b.phStarter) : '—'}</p></div>
      <div class="tile"><p class="lab">Cuisine</p><p class="val">${E.fmt.temp(b.kitchenTemp)}</p></div>
      <button class="btn sm" style="border-style:dashed;min-height:52px;background:transparent" onClick=${() => openSheet(MeasureSheet, { bakeId: b.id })}>+ Mesure</button>
    </div>`}

    ${next.length > 0 && html`<section class="card">
      <div class="between" style="margin-bottom:6px"><h2>Prochaines tâches</h2><span class="xs muted">fournée + levains</span></div>
      <div class="list">${next.map((t) => html`<div class="listrow" style="min-height:46px">
        <div style="width:52px;flex-shrink:0"><p class="small bold num">${E.fmt.time(t.at)}</p><p class="xs muted">${E.fmt.weekday(t.at)}</p></div>
        <div class="grow"><p class="small semi">${t.title}</p><p class="xs muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t.sub}</p></div>
        <span class=${'pill ' + (t.tag === 'Levain' ? 'blue' : 'brown')}>${t.tag}</span>
      </div>`)}</div>
    </section>`}

    <section class="stack">
      <div class="between"><h2>Mes levains</h2><a class="link" href="#/levain/liste">Tout voir</a></div>
      ${starters.length ? html`<div class="grid3">${starters.slice(0, 3).map((s) => html`<${StarterMini} s=${s} st=${st} now=${now} />`)}</div>`
        : html`<a class="card" href="#/levain" style="text-decoration:none;color:inherit"><p class="semi">Créer mon levain ›</p></a>`}
    </section>

    ${planned.length > 0 && html`<section class="stack">
      <h2>Productions programmées</h2>
      ${planned.map((p) => html`<div class="card row" style="gap:8px">
        <a class="grow" href=${'#/fournee/' + p.id} style="text-decoration:none;color:inherit"><p class="semi">${p.recipeName}</p>
          <p class="xs muted">Début ${E.fmt.dayTime(p.steps[0].start).toLowerCase()} · prêt ${E.fmt.dayTime(p.steps[p.steps.length - 1].end).toLowerCase()}</p></a>
        <button class="iconbtn" aria-label=${'Annuler la production ' + p.recipeName} onClick=${() => openSheet(CancelSheet, { bakeId: p.id })}><${Icon} name="trash" size=${18} /></button></div>`)}
    </section>`}
  </main>`;
}

function DueBanner({ task, more, now }) {
  const late = Math.round((now - task.at) / E.MIN);
  return html`<section role="alert" class="card accent stack" style="gap:10px">
    <div class="row"><${Icon} name="bell" size=${22} /><p class="over" style="color:#fff">À faire maintenant</p>
      ${late >= 1 && html`<span class="pill" style="margin-left:auto;background:rgba(255,255,255,.2);color:#fff">retard ${late >= 60 ? E.fmt.dur(late) : late + ' min'}</span>`}</div>
    <div><p class="serif" style="font-size:22px;font-weight:700">${task.title}</p>
      <p class="small" style="color:#FCE7D6;margin-top:2px">Prévu à ${E.fmt.time(task.at)}${task.sub ? ' · ' + task.sub : ''}</p></div>
    <div class="row">
      <button class="btn white grow" onClick=${() => doTask(task)}>${task.kind === 'feed' ? 'Rafraîchir' : task.kind === 'start' ? 'Démarrer' : 'C’est fait'}</button>
      <button class="btn outline-white" onClick=${() => openSheet(ReporterSheet, { task })}><${Icon} name="snooze" size=${16} />Reporter</button>
    </div>
    ${more > 0 && html`<p class="xs" style="color:#FCE7D6">et ${more} autre${more > 1 ? 's' : ''} tâche${more > 1 ? 's' : ''} en attente</p>`}
  </section>`;
}

function BakeCard({ b, now }) {
  const s = b.steps[b.current];
  const total = Math.max(1, s.end - s.start);
  const remaining = (s.end - now) / 1000;
  const folds = foldTimesOf(b, s);
  const ready = b.steps[b.steps.length - 1].end;
  return html`<section class="card dark stack" style="gap:14px;border-radius:22px">
    <div class="between" style="align-items:flex-start">
      <div><p class="over">${b.recipeName} · étape ${b.current + 1}/${b.steps.length}</p><p class="big" style="margin-top:3px">${s.title}</p></div>
      <a href=${'#/fournee/' + b.id} class="small semi" style="color:#F2A66B;text-decoration:none;padding-top:4px;white-space:nowrap">Détails ›</a>
    </div>
    <div class="row" style="gap:18px">
      <${Ring} dark fraction=${(now - s.start) / total} label=${E.fmt.clock(Math.abs(remaining))} sub=${remaining < 0 ? 'de retard' : 'restantes'} />
      <div class="stack" style="gap:8px">
        <div><p class="xs muted">Fin de l’étape</p><p class="bold" style="font-size:17px">${E.fmt.time(s.end)}</p></div>
        <div><p class="xs muted">Pain prêt</p><p class="bold" style="font-size:17px">${E.fmt.weekday(ready)} ${E.fmt.time(ready)}</p></div>
      </div>
    </div>
    <${Progress} count=${b.steps.length} current=${b.current} dark />
    ${s.folds > 0 && html`<div><p class="small muted" style="margin-bottom:8px">Rabats · ${b.foldsDone} sur ${s.folds} faits</p>
      <div class="row" style="gap:8px">${folds.map((t, k) => {
        const done = k < b.foldsDone, cur = k === b.foldsDone;
        return html`<div style=${`flex:1;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;${done ? 'background:#2F6B3A;color:#fff' : cur ? 'background:#F6E3D3;color:#7A3410;border:2px solid #E07B3C' : 'background:#3A2F25;color:#CFC2B2'}`}>${done ? '✓ ' : ''}${E.fmt.time(t)}</div>`;
      })}</div></div>`}
    ${s.detail && html`<p class="small" style="color:var(--cream-text)">${s.detail}</p>`}
    ${b.current === E.waterStepIndex(b.steps) && html`<p class="small semi" style="color:#F3B37A">Eau à ${E.fmt.num(Math.round(E.waterTemp(b.kitchenTemp ?? S.state.settings.kitchenTemp)))} °C pour une pâte à ${E.fmt.num(E.METHOD.doughTarget)} °C</p>`}
    ${(() => { const c = calendarStatus(b); return html`<button class="pill" style=${`border:0;align-self:flex-start;min-height:32px;${c.tone === 'warn' ? 'background:#F6E3D3;color:#7A3410' : c.tone === 'ok' ? 'background:#2F4A33;color:#CFE8C9' : 'background:#3A2F25;color:#E9E1D5'}`} onClick=${() => openSheet(CalendarSheet, { bakeId: b.id })}><${Icon} name=${c.tone === 'warn' ? 'warn' : 'cal'} size=${14} />${c.text}${c.tone === 'ok' ? ' ✓' : ' ›'}</button>`; })()}
    <div class="row">
      <button class="btn bright grow" onClick=${() => { unlockAudio(); if (completeStep(b.id)) endFlow(b.id); }}>Étape terminée</button>
      <button class="btn on-dark" onClick=${() => openSheet(DurationSheet, { bakeId: b.id })}>Modifier la durée</button>
    </div>
    <button class="btn on-dark" style="background:transparent;border-color:#6B3A2A;color:#F3B9A3" onClick=${() => openSheet(CancelSheet, { bakeId: b.id })}>Annuler la production</button>
  </section>`;
}

function StarterMini({ s, st, now }) {
  const neglected = isNeglected(s, st.settings.neglectDays, now);
  const status = starterStatus(s, now);
  const f = lastFeeding(s);
  const rising = isRising(s, now);
  const pct = rising && f ? Math.min(1, (now - f.date) / (predictedPeak(f) - f.date)) : 0;
  return html`<a class=${'card tight stack' + (neglected ? ' warn' : '')} href=${'#/levain/' + s.id} style="gap:4px;text-decoration:none;color:inherit">
    <p class="semi" style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${s.name}</p>
    ${neglected ? html`<p class="xs semi" style="color:var(--warn)">À nourrir</p><p class="xs" style="color:#7C2D12">${daysSinceFeed(s, now)} jours sans repas</p>`
      : html`<p class="xs" style=${`color:var(--${status.tone === 'green' ? 'green' : status.tone === 'blue' ? 'blue' : 'muted'})`}>${status.label.split(' · ')[0]}</p>
        ${rising ? html`<div aria-hidden="true" style="height:5px;border-radius:3px;background:var(--line-soft)"><div style=${`width:${Math.round(pct * 100)}%;height:5px;border-radius:3px;background:var(--green)`}></div></div>
          <p class="xs muted">Pic ${E.fmt.time(predictedPeak(f))}</p>`
          : html`<p class="xs muted">${s.nextFeedAt ? 'Rafraîchi ' + E.fmt.relDayTime(s.nextFeedAt, now).replace("Aujourd'hui, ", 'auj. ').replace('Demain, ', 'dem. ') : 'Pas de rafraîchi prévu'}</p>`}`}
  </a>`;
}
