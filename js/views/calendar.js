// Feuille « Rappels dans le Calendrier » : premier export et mise à jour après un report.
import { html, useState } from '../ui.js';
import * as E from '../engine.js';
import * as C from '../calendar.js';
import { S, useApp, update, byId } from '../state.js';
import { Sheet, Icon, toast } from '../components.js';

function icsFile(bake, events, rev) {
  const text = C.toICS(bake, events, rev);
  const name = `Levain ${bake.recipeName.replace(/[^\p{L}\p{N} _-]/gu, '')}${rev ? ' maj ' + rev : ''}.ics`;
  return new File([text], name, { type: 'text/calendar' });
}

/** Ouvre le fichier .ics : iOS affiche alors les rappels avec « Tout ajouter ». */
function openICS(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
async function shareICS(file) {
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: file.name }); return true; }
  } catch { return false; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  return true;
}

/** Après un changement : propose la mise à jour si des rappels déjà exportés ont bougé. */
export function offerCalendarUpdate(openSheet, bakeId) {
  const b = byId(S.state.bakes, bakeId);
  if (b?.calendar && C.needsUpdate(b)) openSheet(CalendarSheet, { bakeId });
}

/** Résumé pour la carte de fournée. */
export function calendarStatus(b) {
  if (!b.calendar) return { tone: 'none', text: 'Ajouter les rappels au Calendrier' };
  if (C.needsUpdate(b)) {
    const d = C.calendarDiff(b);
    return { tone: 'warn', text: `Rappels Calendrier à mettre à jour (${d.toAdd.length || d.toDelete.length})` };
  }
  return { tone: 'ok', text: 'Rappels Calendrier à jour' };
}

const line = (e) => html`<div class="listrow" style="min-height:38px;gap:10px">
  <span class="small bold num" style="width:86px;flex-shrink:0">${E.fmt.weekday(e.start)} ${E.fmt.time(e.start)}</span>
  <span class="small grow">${C.PREFIX}${e.title}</span></div>`;

export function CalendarSheet({ bakeId, onClose }) {
  const st = useApp();
  const b = byId(st.bakes, bakeId);
  const [step, setStep] = useState(0);
  if (!b) return null;
  const first = !b.calendar;
  const d = C.calendarDiff(b);
  const events = first ? d.toAdd : d.toAdd;
  const rev = (b.calendar?.rev ?? -1) + 1;
  const record = (evs) => update((x) => { const y = byId(x.bakes, bakeId); y.calendar = C.recordExport(y, evs, first); });

  const add = () => {
    openICS(icsFile(b, events, rev));
    record(events);
    setStep(1);
  };
  const share = async () => {
    if (await shareICS(icsFile(b, events, rev))) { record(events); setStep(1); }
  };

  if (step === 1) {
    return html`<${Sheet} onClose=${onClose} label="Rappels ajoutés">
      <h2 style="font-size:22px">Dans le Calendrier…</h2>
      <ol class="small" style="margin:0;padding-left:20px;line-height:1.6">
        <li>touchez <b>Tout ajouter</b>${first ? ', puis choisissez le calendrier « Levain » si vous l’avez créé' : ''} ;</li>
        ${!first && d.toDelete.length > 0 && html`<li>supprimez les anciens rappels listés juste avant (touchez l’événement › <b>Supprimer l’événement</b>).</li>`}
      </ol>
      <p class="xs muted">Si rien ne s’est ouvert, utilisez « Partager le fichier » puis ouvrez-le depuis l’app Fichiers.</p>
      <div class="row"><button class="btn" onClick=${share}>Partager le fichier</button><button class="btn primary grow" onClick=${() => { toast('Rappels enregistrés dans le Calendrier'); onClose(); }}>C’est fait</button></div>
    </${Sheet}>`;
  }

  if (first) {
    return html`<${Sheet} onClose=${onClose} label="Ajouter les rappels au Calendrier">
      <div class="row" style="gap:12px"><span style="color:var(--accent)"><${Icon} name="cal" size=${28} /></span>
        <h2 style="font-size:22px">Ajouter les rappels au Calendrier ?</h2></div>
      <p class="small" style="line-height:1.45">Les alertes du Calendrier sonnent <b>même écran verrouillé</b> et sans réseau. ${events.length} rappels pour « ${b.recipeName} » :</p>
      <div class="card list" style="padding:2px 14px;max-height:260px;overflow:auto">${events.map(line)}</div>
      <p class="xs muted">Astuce : créez une fois un calendrier nommé « Levain » dans l’app Calendrier pour y ranger ces rappels et les retrouver facilement. Si vous reportez une étape, Levain vous proposera de mettre à jour les rappels concernés.</p>
      <button class="btn primary" onClick=${add}><${Icon} name="cal" />Ajouter au Calendrier</button>
      <div class="row"><button class="btn grow" onClick=${share}>Partager le fichier .ics</button><button class="btn grow" onClick=${onClose}>Pas maintenant</button></div>
    </${Sheet}>`;
  }

  return html`<${Sheet} onClose=${onClose} label="Mettre à jour les rappels du Calendrier">
    <h2 style="font-size:22px">Mettre à jour les rappels du Calendrier</h2>
    <p class="small muted" style="line-height:1.4">Le planning a changé. L’app Calendrier ne sait pas modifier un rappel déjà importé : il faut remplacer ceux qui ont bougé.</p>
    ${d.toDelete.length > 0 && html`<div class="stack" style="gap:6px">
      <p class="small semi">1. Supprimez ces anciens rappels dans Calendrier</p>
      <div class="card list" style="padding:2px 14px;background:#FDF1E7;border-color:#F3C9A6">${d.toDelete.map((e) => html`<div class="listrow" style="min-height:36px;gap:10px">
        <span class="small num" style="width:86px;flex-shrink:0;text-decoration:line-through;color:var(--warn)">${E.fmt.weekday(e.start)} ${E.fmt.time(e.start)}</span>
        <span class="small grow">${C.PREFIX}${e.title}</span></div>`)}</div></div>`}
    ${events.length > 0 && html`<div class="stack" style="gap:6px">
      <p class="small semi">${d.toDelete.length ? '2. ' : ''}Ajoutez les nouveaux rappels (${events.length})</p>
      <div class="card list" style="padding:2px 14px">${events.map(line)}</div></div>`}
    <button class="btn primary" onClick=${events.length ? add : () => { record([]); onClose(); }}><${Icon} name="cal" />${events.length ? 'Ajouter les nouveaux rappels' : 'C’est fait'}</button>
    <div class="row"><button class="btn grow" onClick=${share} disabled=${!events.length}>Partager le fichier .ics</button><button class="btn grow" onClick=${onClose}>Plus tard</button></div>
  </${Sheet}>`;
}
