// Onglets Planning, Mon fournil (galerie, journal, farines, réalisation) et Réglages.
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

// ───────────── Planning ─────────────
export function Planning() {
  const st = useApp();
  const b = activeBake(st);
  const planned = plannedBakes(st);
  const feeds = activeStarters(st).filter((s) => s.nextFeedAt && s.nextFeedAt > Date.now()).sort((a, c) => a.nextFeedAt - c.nextFeedAt);
  return html`<main class="screen">
    <h1>Planning</h1>
    ${b && html`<a class="card dark stack" href="#/production" style="text-decoration:none;gap:8px">
      <p class="over">En cours · ${b.recipeName}</p><p class="big">${b.steps[b.current].title}</p>
      <p class="small" style="color:var(--cream-text)">Étape ${b.current + 1}/${b.steps.length} · fin à ${E.fmt.time(b.steps[b.current].end)}</p>
      <${Progress} count=${b.steps.length} current=${b.current} dark /></a>`}
    <h2>Fournées programmées</h2>
    ${!planned.length && html`<p class="small muted">Aucune fournée programmée. Choisissez une recette ci-dessous et l’heure à laquelle vous voulez votre pain.</p>`}
    ${planned.map((p) => html`<a class="card row" href=${'#/fournee/' + p.id} style="text-decoration:none;color:inherit">
      <div class="grow"><p class="semi">${p.recipeName}</p><p class="xs muted">Début ${E.fmt.dayTime(p.steps[0].start).toLowerCase()} · prêt ${E.fmt.dayTime(p.steps[p.steps.length - 1].end).toLowerCase()}</p></div>
      <${Icon} name="chev" size=${16} /></a>`)}
    ${feeds.length > 0 && html`<h2>Rafraîchis prévus</h2>${feeds.map((s) => html`<a class="card between" href=${'#/levain/' + s.id} style="text-decoration:none;color:inherit"><span class="semi">${s.name}</span><span class="small semi">${E.fmt.relDayTime(s.nextFeedAt)}</span></a>`)}`}
    <h2>Nouvelle fournée</h2>
    ${st.recipes.map((r) => html`<${RecipeRow} r=${r} />`)}
  </main>`;
}

// ───────────── Mon fournil ─────────────
export function Fournil({ tab = 'galerie' }) {
  const st = useApp();
  const bakes = doneBakes(st);
  const rated = bakes.filter((b) => b.rating > 0);
  const avg = rated.length ? rated.reduce((a, b) => a + b.rating, 0) / rated.length : null;
  return html`<main class="screen">
    <div class="between"><h1>Mon fournil</h1>
      ${tab === 'farines' && html`<a class="iconbtn fill" href="#/fournil/farine/nouvelle" aria-label="Ajouter une farine"><${Icon} name="plus" /></a>`}</div>
    <div class="grid3">
      <div class="tile"><p class="serif bold" style="font-size:24px">${bakes.length}</p><p class="lab">fournées</p></div>
      <div class="tile"><p class="serif bold" style="font-size:24px">${avg ? E.fmt.num(avg) + ' ★' : '—'}</p><p class="lab">note moyenne</p></div>
      <div class="tile"><p class="serif bold" style="font-size:24px">${new Set(bakes.map((b) => b.recipeName)).size}</p><p class="lab">recettes testées</p></div>
    </div>
    <${Segment} options=${[['galerie', 'Galerie'], ['journal', 'Journal'], ['farines', 'Farines']]} value=${tab} onChange=${(v) => go('#/fournil' + (v === 'galerie' ? '' : '/' + v))} />
    ${tab === 'galerie' && html`
      ${!bakes.length && html`<p class="small muted">Vos pains apparaîtront ici à la fin de chaque fournée, avec photos et notes.</p>`}
      <div class="grid2">${bakes.map((b) => html`<${BakeTile} b=${b} />`)}</div>`}
    ${tab === 'journal' && bakes.map((b) => html`<a class="card stack" href=${'#/realisation/' + b.id} style="gap:4px;text-decoration:none;color:inherit">
      <div class="between"><span class="semi">${b.recipeName}</span>${b.rating > 0 && html`<span class="small bold">★ ${b.rating}</span>`}</div>
      <p class="xs muted">${E.fmt.long(b.finishedAt || b.createdAt)}</p>
      ${b.notes && html`<p class="small">${b.notes}</p>`}
      ${b.nextTime && html`<p class="small" style="color:var(--accent-text)">Prochaine fois : ${b.nextTime}</p>`}
      ${b.log?.length > 0 && html`<p class="xs muted">${b.log.length} ajustement${b.log.length > 1 ? 's' : ''} pendant la fournée</p>`}</a>`)}
    ${tab === 'farines' && html`<${Flours} st=${st} bakes=${bakes} />`}
  </main>`;
}

function BakeTile({ b }) {
  const p = palette(b.recipeName);
  const first = b.photoIds?.[0];
  return html`<a class="card" href=${'#/realisation/' + b.id} style="padding:0;overflow:hidden;text-decoration:none;color:inherit;border-radius:18px">
    <div style="position:relative">
      ${first ? html`<${PhotoImg} id=${first} cls="thumb" />` : html`<div style=${`height:118px;display:grid;place-items:center;background:${p.bg}`}><${Loaf} name=${b.recipeName} w=${120} h=${80} /></div>`}
      ${b.rating > 0 && html`<span class="pill" style="position:absolute;top:8px;right:8px;background:var(--card)">★ ${b.rating}</span>`}
      ${b.photoIds?.length > 0 && html`<span class="pill" style="position:absolute;bottom:8px;left:8px;background:rgba(42,33,24,.78);color:#fff">${b.photoIds.length} photo${b.photoIds.length > 1 ? 's' : ''}</span>`}
    </div>
    <div style="padding:10px 12px 12px"><p class="small semi" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${b.recipeName}</p><p class="xs muted">${E.fmt.day(b.finishedAt || b.createdAt)}</p></div>
  </a>`;
}

function Flours({ st, bakes }) {
  const groups = {};
  bakes.filter((b) => b.rating > 0).forEach((b) => {
    const label = (b.flourId && byId(st.flours, b.flourId)?.name) || b.flourLabel;
    if (!label) return;
    (groups[label] = groups[label] || []).push(b.rating);
  });
  const best = Object.entries(groups).filter(([, v]) => v.length >= 2).map(([k, v]) => [k, v.reduce((a, c) => a + c, 0) / v.length, v.length]).sort((a, c) => c[1] - a[1])[0];
  return html`
    ${best && html`<section class="card dark"><p class="over">Ce qui marche le mieux</p><p class="serif bold" style="font-size:19px;margin-top:4px">${best[0]}</p>
      <p class="small" style="color:var(--cream-text)">${E.fmt.num(best[1])} ★ en moyenne sur ${best[2]} fournées</p></section>`}
    ${!st.flours.length && html`<p class="small muted">Ajoutez vos farines (moulin, lot, date d’ouverture) pour relier vos résultats à vos matières premières.</p>`}
    ${st.flours.map((f) => {
      const used = bakes.filter((b) => b.flourId === f.id);
      const r = used.filter((b) => b.rating > 0);
      return html`<a class="card row" href=${'#/fournil/farine/' + f.id} style="text-decoration:none;color:inherit;gap:12px">
        <span class="bold small" style="width:46px;height:46px;border-radius:12px;display:grid;place-items:center;background:#EBD9BF;color:#6B3A12;flex-shrink:0">${E.flourLabel(f.kind)}</span>
        <div class="grow"><p class="semi">${f.name}</p><p class="xs muted">${[f.mill, f.lot && 'lot ' + f.lot].filter(Boolean).join(' · ')}</p>
          ${f.openedAt && html`<p class="xs muted">Ouverte le ${E.fmt.day(f.openedAt).toLowerCase()}${f.remaining ? ' · reste ≈ ' + E.fmt.grams(f.remaining) : ''}</p>`}</div>
        <div style="text-align:right">${r.length > 0 && html`<p class="semi">★ ${E.fmt.num(r.reduce((a, b) => a + b.rating, 0) / r.length)}</p>`}<p class="xs muted">${used.length} fournée${used.length > 1 ? 's' : ''}</p></div></a>`;
    })}`;
}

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

// ───────────── Réalisation ─────────────
export function Realisation({ id }) {
  const st = useApp();
  const b = byId(st.bakes, id);
  const [idx, setIdx] = useState(0);
  if (!b) return html`<main class="screen"><${Back} to="#/fournil" label="Mon fournil" /><p>Réalisation introuvable.</p></main>`;
  const r = byId(st.recipes, b.recipeId);
  const flour = b.flourId && byId(st.flours, b.flourId);
  const dur = (role) => { const m = b.steps.filter((s) => s.role === role).reduce((a, s) => a + E.stepMinutes(s), 0); return m ? E.fmt.dur(m) : '—'; };
  const p = palette(b.recipeName);
  const photos = b.photoIds || [];
  const share = async () => {
    const lines = [`${b.recipeName} — ${E.fmt.long(b.finishedAt || b.createdAt)}`, b.rating ? '★'.repeat(b.rating) : '',
      `Hydratation ${E.fmt.pct(b.hydration)} · levain ${E.fmt.pct(b.levainPct)} · pâte ${E.fmt.grams(b.totalDough)}`,
      [b.phStarter != null && 'pH levain ' + E.fmt.ph(b.phStarter), b.phEndBulk != null && 'pH fin de pointage ' + E.fmt.ph(b.phEndBulk), b.phBread != null && 'pH pain ' + E.fmt.ph(b.phBread)].filter(Boolean).join(' · '),
      r ? '\nFormule :\n' + r.ingredients.map((i) => `• ${i.name} ${E.fmt.pct(i.percent, 1)}`).join('\n') : '', b.notes, b.nextTime && 'La prochaine fois : ' + b.nextTime].filter(Boolean).join('\n');
    try {
      let files = [];
      if (photos[0]) { const ph = await (await import('../store.js')).getPhoto(photos[0]); if (ph) files = [new File([ph.full], 'pain.jpg', { type: 'image/jpeg' })]; }
      if (navigator.share) await navigator.share(files.length && navigator.canShare?.({ files }) ? { title: b.recipeName, text: lines, files } : { title: b.recipeName, text: lines });
      else { await navigator.clipboard.writeText(lines); toast('Texte copié'); }
    } catch { /* partage annulé */ }
  };
  return html`<main class="screen" style="padding-top:0">
    <div style="margin:0 -16px;position:relative">
      ${photos.length ? html`<${PhotoImg} id=${photos[idx % photos.length]} kind="full" cls="photo-hero" />`
        : html`<div style=${`height:270px;display:grid;place-items:center;background:${p.bg}`}><${Loaf} name=${b.recipeName} w=${250} h=${166} /></div>`}
      <a class="iconbtn" href="#/fournil" aria-label="Retour à Mon fournil" style="position:absolute;top:calc(var(--safe-top) + 12px);left:16px;border:0"><${Icon} name="left" /></a>
      <button class="iconbtn" aria-label="Partager" onClick=${share} style="position:absolute;top:calc(var(--safe-top) + 12px);right:16px;border:0"><${Icon} name="share" /></button>
      ${photos.length > 1 && html`<button class="pill" style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%);background:rgba(42,33,24,.78);color:#fff;border:0" onClick=${() => setIdx(idx + 1)}>${(idx % photos.length) + 1} / ${photos.length} · suivante ›</button>`}
    </div>
    <div><h1 style="font-size:26px">${b.recipeName}</h1><p class="small muted">${E.fmt.long(b.finishedAt || b.createdAt)}</p></div>
    <div class="row wrap"><${Stars} value=${b.rating} size=${18} />${b.tags.slice(0, 3).map((t) => html`<span class="pill green">${t}</span>`)}</div>
    <div class="grid3">
      ${[['Hydratation', E.fmt.pct(b.hydration)], ['Levain', E.fmt.pct(b.levainPct)], ['Pointage', dur('bulk') + ' · ' + b.kitchenTemp + ' °C'], ['Apprêt', dur('proof')], ['Cuisson', dur('bake')],
        ['Farine', flour?.name || b.flourLabel || '—'], ['pH levain', b.phStarter != null ? E.fmt.ph(b.phStarter) : '—'], ['pH fin pointage', b.phEndBulk != null ? E.fmt.ph(b.phEndBulk) : '—'], ['pH du pain', b.phBread != null ? E.fmt.ph(b.phBread) : '—']]
        .map(([l, v]) => html`<div class="tile"><p class="lab">${l}</p><p class="val">${v}</p></div>`)}
    </div>
    ${(b.notes || b.nextTime) && html`<section class="card stack"><h3>Mes notes</h3>${b.notes && html`<p class="small" style="line-height:1.45">${b.notes}</p>`}
      ${b.nextTime && html`<p class="small" style="color:var(--accent-text);line-height:1.45"><b>La prochaine fois :</b> ${b.nextTime}</p>`}</section>`}
    ${b.log?.length > 0 && html`<section class="card"><h3>Journal de la fournée</h3>${b.log.map((l) => html`<p class="small" style="margin-top:6px"><span class="muted">${E.fmt.time(l.at)}</span> · ${l.text}</p>`)}</section>`}
    <${PhotoButtons} bakeId=${id} />
    <div class="row">${r && html`<a class="btn primary grow" href=${'#/recettes/' + r.id}>Refaire cette recette</a>`}
      <button class="btn" onClick=${() => openSheet(ReviewSheet, { bakeId: id })} aria-label="Modifier la réalisation"><${Icon} name="pencil" /></button>
      <button class="btn" style="color:var(--danger)" aria-label="Supprimer la réalisation" onClick=${async () => { if (confirm('Supprimer cette réalisation et ses photos ?')) { await deleteBake(id); go('#/fournil'); } }}><${Icon} name="trash" /></button></div>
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
    <${Back} to="#/levain" label="Mon levain" /><h1 style="font-size:28px">Réglages</h1>
    <section class="card ok row" style="align-items:flex-start;gap:12px"><span style="color:var(--green)"><${Icon} name="phone" size=${24} /></span>
      <div><p class="bold">100 % hors ligne</p><p class="small" style="margin-top:3px;line-height:1.4">Levains, recettes, plannings et photos sont enregistrés sur cet appareil, sans compte ni serveur. Les rappels de la web app sonnent quand elle est ouverte ; pour être prévenu écran verrouillé, ajoutez les rappels de la fournée au Calendrier.</p></div></section>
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
