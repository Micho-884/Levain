// Réglages et fiche farine (Mon fournil est dans fournil.js).
import { html, useState, useEffect } from '../ui.js';
import * as E from '../engine.js';
import { S, useApp, update, byId, activeBake, plannedBakes, doneBakes, activeStarters, replaceState, deleteBake, flush } from '../state.js';
import { Icon, Back, Stepper, Switch, Segment, Stars, Loaf, palette, Progress, go, toast } from '../components.js';
import { openSheet } from '../sheets.js';
import { RecipeRow } from './recipes.js';
import { ReviewSheet, PhotoButtons } from './bake.js';
import { PhotoImg } from './photo.js';
import { allPhotos, putPhoto, estimate } from '../store.js';
import { blobToDataURL, dataURLToBlob, PHOTO, wakeLockSupported } from '../services.js';

// ───────────── Mon fournil ─────────────
export function FlourEdit({ id }) {
  const st = useApp();
  const f = id ? byId(st.flours, id) : null;
  const [v, setV] = useState(f ? { ...f } : { name: '', kind: 't65', mill: '', lot: '', organic: true, openedAt: null, remaining: null, notes: '' });
  const set = (k, x) => setV({ ...v, [k]: x });
  const save = () => { update((x) => { if (f) Object.assign(byId(x.flours, id), v); else x.flours.push({ ...v, id: E.uid('far') }); }); go('#/fournil/farines'); };
  const day = v.openedAt ? new Date(v.openedAt - new Date().getTimezoneOffset() * E.MIN).toISOString().slice(0, 10) : '';
  return html`<main class="screen">
    <${Back} to="#/fournil/farines" label="Farines" /><h1 style="font-size:28px">${f ? f.name : 'Nouvelle farine'}</h1>
    <label class="field"><span>Nom</span><input class="input" placeholder="Ex. Farine bise T80 bio" value=${v.name} onInput=${(e) => set('name', e.target.value)} /></label>
    <div class="grid2"><label class="field"><span>Type</span><select class="input" value=${v.kind} onChange=${(e) => set('kind', e.target.value)}>${Object.entries(E.FLOURS).map(([k, x]) => html`<option value=${k}>${x.label}</option>`)}</select></label>
      <div class="field"><span>Bio</span><${Switch} on=${v.organic} onChange=${(x) => set('organic', x)} label="Bio" /></div></div>
    <div class="grid2"><label class="field"><span>Moulin</span><input class="input" value=${v.mill} onInput=${(e) => set('mill', e.target.value)} /></label>
      <label class="field"><span>Lot</span><input class="input" value=${v.lot} onInput=${(e) => set('lot', e.target.value)} /></label></div>
    <div class="grid2"><label class="field"><span>Ouverte le</span><input class="input" type="date" value=${day} onChange=${(e) => set('openedAt', e.target.value ? new Date(e.target.value + 'T12:00').getTime() : null)} /></label>
      <label class="field"><span>Reste (g)</span><input class="input" inputmode="numeric" value=${v.remaining ?? ''} onInput=${(e) => set('remaining', E.fmt.parseDecimal(e.target.value))} /></label></div>
    <label class="field"><span>Notes</span><textarea class="input" placeholder="Force, goût, absorption…" value=${v.notes} onInput=${(e) => set('notes', e.target.value)}></textarea></label>
    <button class="btn primary" disabled=${!v.name.trim()} onClick=${save}>Enregistrer</button>
    ${f && html`<button class="btn" style="color:var(--danger)" onClick=${() => { if (confirm('Supprimer cette farine ?')) { update((x) => { x.flours = x.flours.filter((y) => y.id !== id); }); go('#/fournil/farines'); } }}>Supprimer</button>`}
  </main>`;
}

// ───────────── Réglages ─────────────
export function Settings() {
  const st = useApp();
  const set = (k, v) => update((x) => { x.settings[k] = v; });
  const [usage, setUsage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notif, setNotif] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  const [ver, setVer] = useState('…');
  useEffect(() => {
    (async () => {
      try {
        const keys = (await caches.keys()).filter((k) => k.startsWith('levain-v'));
        setVer(keys.length ? keys.sort().pop().replace('levain-v', '') : 'non installée hors ligne');
      } catch { setVer('inconnue'); }
    })();
  }, []);
  const checkUpdate = async () => {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (!reg) return toast('Pas de mise à jour possible ici');
      await reg.update();
      toast(reg.installing || reg.waiting ? 'Nouvelle version téléchargée : fermez puis rouvrez Levain' : 'Vous avez la dernière version');
    } catch { toast('Pas de réseau : réessayez plus tard'); }
  };
  useEffect(() => {
    (async () => {
      const ph = await allPhotos();
      const bytes = ph.reduce((a, p) => a + (p.bytes || 0), 0);
      const orig = ph.reduce((a, p) => a + (p.originalBytes || 0), 0);
      setUsage({ count: ph.length, bytes, saved: Math.max(0, orig - bytes), est: await estimate() });
    })();
  }, [st]);
  const mb = (b) => (b / 1e6 < 0.1 ? Math.round(b / 1e3) + ' Ko' : E.fmt.num(b / 1e6) + ' Mo');
  const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

  const exportData = async () => {
    setBusy(true);
    await flush();
    const photos = await allPhotos();
    const data = { app: 'levain', version: 1, exportedAt: Date.now(), state: S.state,
      photos: await Promise.all(photos.map(async (p) => ({ ...p, full: await blobToDataURL(p.full), thumb: await blobToDataURL(p.thumb) }))) };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const name = `Sauvegarde Levain ${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: name });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
      toast('Sauvegarde prête : rangez-la dans Fichiers');
    } catch { /* annulé */ }
    setBusy(false);
  };
  const importData = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'levain' || !data.state) throw new Error();
      const cur = S.state;
      const merge = (a, b) => [...a, ...b.filter((x) => !a.some((y) => y.id === x.id))];
      const s = data.state;
      const known = new Set((await allPhotos()).map((p) => p.id));
      for (const p of data.photos || []) if (!known.has(p.id)) await putPhoto({ ...p, full: await dataURLToBlob(p.full), thumb: await dataURLToBlob(p.thumb) });
      replaceState({ ...cur, starters: merge(cur.starters, s.starters || []), recipes: merge(cur.recipes, s.recipes || []), bakes: merge(cur.bakes, s.bakes || []), flours: merge(cur.flours, s.flours || []) });
      toast('Sauvegarde importée');
    } catch { toast('Fichier de sauvegarde illisible'); }
  };
  const askNotif = async () => { try { setNotif(await Notification.requestPermission()); } catch { /* */ } };

  return html`<main class="screen">
    <${Back} to="#/production" label="Production" /><h1 style="font-size:28px">Réglages</h1>
    <section class="card ok row" style="align-items:flex-start;gap:12px"><span style="color:var(--green)"><${Icon} name="phone" size=${24} /></span>
      <div><p class="bold">100 % hors ligne</p><p class="small" style="margin-top:3px;line-height:1.4">Levains, recettes, plannings et photos sont enregistrés sur cet appareil, sans compte ni serveur. Les rappels de la web app sonnent quand elle est ouverte ; pour être prévenu écran verrouillé, ajoutez les rappels de la fournée au Calendrier.</p></div></section>
    <p class="over muted">Méthode</p>
    <a class="card row" href="#/reglages/methode" style="text-decoration:none;color:inherit;gap:12px">
      <span style="width:44px;height:44px;border-radius:12px;background:#F3E6D8;color:var(--accent);display:grid;place-items:center;flex-shrink:0"><${Icon} name="sliders" /></span>
      <div class="grow"><p class="semi">Méthode et fermentation</p><p class="xs muted">Température et durées, température de la pâte, levain, farines, pH</p></div>
      <${Icon} name="chev" size=${16} /></a>
    <p class="over muted">Données</p>
    <section class="card list" style="padding:4px 16px">
      <div class="listrow"><span class="grow">Photos</span><span class="small muted">${usage ? `${usage.count} · ${mb(usage.bytes)}` : '…'}</span></div>
      ${usage?.saved > 0 && html`<div class="listrow"><span class="grow">Place économisée par l’optimisation</span><span class="small" style="color:var(--green)">${mb(usage.saved)}</span></div>`}
      ${usage?.est && html`<div class="listrow"><span class="grow">Espace utilisé par la web app</span><span class="small muted">${mb(usage.est.usage || 0)}</span></div>`}
      <div class="listrow"><span class="grow">Photos optimisées</span><span class="small muted">${PHOTO.maxSide} px · vignettes ${PHOTO.thumbSide} px</span></div>
      <div class="listrow"><button class="btn sm grow" disabled=${busy} onClick=${exportData}>Exporter mes données</button>
        <label class="btn sm grow" style="cursor:pointer">Importer<input type="file" accept="application/json,.json" class="sr" onChange=${importData} /></label></div>
    </section>
    <p class="over muted">Planning</p>
    <section class="card list" style="padding:4px 16px">
      <div class="listrow"><span class="grow">Température de la cuisine</span><${Stepper} value=${st.settings.kitchenTemp} step=${0.5} min=${14} max=${32} onChange=${(v) => set('kitchenTemp', v)} format=${(v) => E.fmt.num(v) + ' °C'} label="Température de la cuisine" /></div>
      <div class="listrow"><span class="grow">Pas d’étape la nuit</span><${Switch} on=${st.settings.avoidNight} onChange=${(v) => set('avoidNight', v)} label="Pas d’étape la nuit" /></div>
      ${st.settings.avoidNight && html`<div class="listrow"><span class="grow">De</span><input class="input" style="width:120px" type="time" value=${hm(st.settings.quietStart)} onChange=${(e) => e.target.value && set('quietStart', toMin(e.target.value))} />
        <span>à</span><input class="input" style="width:120px" type="time" value=${hm(st.settings.quietEnd)} onChange=${(e) => e.target.value && set('quietEnd', toMin(e.target.value))} /></div>`}
    </section>
    <p class="over muted">Rappels</p>
    <section class="card list" style="padding:4px 16px">
      <div class="listrow"><span class="grow">Son des rappels</span><${Switch} on=${st.settings.sound} onChange=${(v) => set('sound', v)} label="Son des rappels" /></div>
      <div class="listrow"><div class="grow"><p>Écran allumé pendant une fournée</p><p class="xs muted">${wakeLockSupported() ? 'Empêche la mise en veille tant que la web app est ouverte' : 'Non disponible sur ce navigateur'}</p></div>
        <${Switch} on=${st.settings.wakeLock} onChange=${(v) => set('wakeLock', v)} label="Écran allumé" /></div>
      <div class="listrow"><div class="grow"><p>Proposer l’ajout au Calendrier</p><p class="xs muted">À chaque nouvelle fournée : des alertes qui sonnent même écran verrouillé</p></div>
        <${Switch} on=${st.settings.calendarOffer} onChange=${(v) => set('calendarOffer', v)} label="Proposer l’ajout au Calendrier" /></div>
      ${notif !== 'unsupported' && html`<div class="listrow"><div class="grow"><p>Bannière système</p><p class="xs muted">${notif === 'granted' ? 'Autorisée (quand la web app est ouverte)' : notif === 'denied' ? 'Refusée dans les réglages' : 'En plus du bandeau, quand la web app est ouverte'}</p></div>
        ${notif === 'default' && html`<button class="btn sm" onClick=${askNotif}>Autoriser</button>`}</div>`}
    </section>
    <p class="xs muted">Les durées et coefficients de fermentation sont des valeurs génériques, ajustables dans les recettes ; la courbe apprend de vos mesures.</p>
    <p class="over muted">À propos</p>
    <section class="card list" style="padding:4px 16px">
      <div class="listrow"><span class="grow">Version installée</span><span class="small bold num">${ver}</span></div>
      <div class="listrow"><button class="btn sm grow" onClick=${checkUpdate}>Rechercher une mise à jour</button></div>
    </section>
  </main>`;
}
