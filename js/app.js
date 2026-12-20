// Point d'entrée : routes, onglets, rappels à l'ouverture, écran allumé, mode hors ligne.
import { html, render, Component, useState, useEffect } from './ui.js';
import { init, useApp, S, activeBake, flush } from './state.js';
import { dueTasks } from './tasks.js';
import { TabBar, Toaster } from './components.js';
import { SheetHost } from './sheets.js';
import { chime, unlockAudio, keepAwake, systemNotify } from './services.js';
import { Production } from './views/production.js';
import { StarterHome, StartersList, StarterEdit, StarterDetail, CurveView, FeedView } from './views/levain.js';
import { RecipesList, RecipeDetail, FormulaView, RecipeEdit } from './views/recipes.js';
import { BakePage } from './views/bake.js';
import { NewProduction } from './views/newprod.js';
import { MethodView } from './views/method.js';
import { FlourEdit, Settings } from './views/other.js';
import { Fournil, Realisation, FloursPage, PhotoViewer } from './views/fournil.js';

function parse(hash) {
  const [path, query] = (hash || '#/production').replace(/^#/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  const q = Object.fromEntries(new URLSearchParams(query || ''));
  return { parts, q };
}

function Route({ route }) {
  const { parts: p, q } = parse(route);
  const [a, b, c] = p;
  switch (a) {
    case 'levain':
      if (!b) return html`<${StarterHome} />`;
      if (b === 'liste') return html`<${StartersList} />`;
      if (b === 'nouveau') return html`<${StarterEdit} />`;
      if (c === 'modifier') return html`<${StarterEdit} id=${b} />`;
      if (c === 'courbe') return html`<${CurveView} id=${b} />`;
      if (c === 'rafraichir') return html`<${FeedView} id=${b} target=${q.target ? Number(q.target) : null} />`;
      return html`<${StarterDetail} id=${b} />`;
    case 'recettes':
      if (!b) return html`<${RecipesList} />`;
      if (b === 'nouvelle') return html`<${RecipeEdit} />`;
      if (c === 'formule') return html`<${FormulaView} id=${b} />`;
      if (c === 'modifier') return html`<${RecipeEdit} id=${b} back=${q.back || null} />`;
      return html`<${RecipeDetail} id=${b} />`;
    case 'planning': return html`<${Production} />`;
    case 'fournee': return html`<${BakePage} id=${b} />`;
    case 'fournil':
      if (b === 'farine') return html`<${FlourEdit} id=${c === 'nouvelle' ? null : c} />`;
      if (b === 'farines') return html`<${FloursPage} />`;
      return html`<${Fournil} />`;
    case 'realisation': return html`<${Realisation} id=${b} />`;
    case 'reglages': return b === 'methode' ? html`<${MethodView} />` : html`<${Settings} />`;
    default:
      if (b === 'nouvelle') return html`<${NewProduction} recipeId=${q.r || null} />`;
      return html`<${Production} />`;
  }
}

/** Surveille les tâches arrivées à échéance : son + bannière système (si permise) une seule fois par tâche. */
function useReminders() {
  useEffect(() => {
    const rung = new Set(dueTasks(S.state).map((t) => t.id)); // pas de son pour ce qui était déjà dû à l'ouverture…
    let first = true;
    const tick = () => {
      const due = dueTasks(S.state);
      const fresh = due.filter((t) => !rung.has(t.id));
      if (first && due.length) { // …mais un seul rappel sonore si des tâches attendent à l'ouverture
        first = false;
        if (S.state.settings.sound) chime();
      }
      first = false;
      if (fresh.length) {
        fresh.forEach((t) => rung.add(t.id));
        if (S.state.settings.sound) chime();
        systemNotify(fresh[0].title, fresh[0].sub || '');
      }
    };
    const t = setInterval(tick, 5000);
    setTimeout(tick, 800);
    return () => clearInterval(t);
  }, []);
}

/** Écran allumé pendant une fournée (si activé) ; réactivé au retour au premier plan. */
function useWakeLock() {
  const st = useApp();
  const want = st.settings.wakeLock && !!activeBake(st);
  useEffect(() => {
    keepAwake(want);
    const v = () => { if (document.visibilityState === 'visible') keepAwake(want); else flush(); };
    document.addEventListener('visibilitychange', v);
    return () => document.removeEventListener('visibilitychange', v);
  }, [want]);
}

/** Si un écran plante, on affiche un message au lieu d'un écran blanc ; les autres onglets restent utilisables. */
class ScreenGuard extends Component {
  constructor() { super(); this.state = { error: null }; }
  componentDidCatch(error) { console.error(error); this.setState({ error }); }
  componentDidUpdate(prev) { if (prev.route !== this.props.route && this.state.error) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return html`<main class="screen"><section class="card stack" style="margin-top:40px;text-align:center;padding:28px 18px">
      <h2>Cet écran n’a pas pu s’afficher</h2>
      <p class="small muted">Vos données ne sont pas touchées. Revenez à l’écran précédent ou à Production.</p>
      <p class="xs muted" style="font-family:monospace">${String(this.state.error?.message || this.state.error).slice(0, 160)}</p>
      <div class="row" style="justify-content:center"><button class="btn" onClick=${() => history.back()}>Retour</button><a class="btn primary" href="#/production">Production</a></div>
    </section></main>`;
  }
}

function App() {
  const [route, setRoute] = useState(location.hash || '#/production');
  useApp();
  useReminders();
  useWakeLock();
  useEffect(() => {
    const h = () => { setRoute(location.hash || '#/production'); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', h);
    const u = () => unlockAudio();
    window.addEventListener('pointerdown', u, { once: true });
    return () => window.removeEventListener('hashchange', h);
  }, []);
  return html`<div class="app">
    <${ScreenGuard} route=${route}><${Route} route=${route} /></${ScreenGuard}>
    <${TabBar} route=${route.replace(/^#/, '')} />
    <${SheetHost} />
    <${PhotoViewer} />
    <${Toaster} />
  </div>`;
}

init().then(() => {
  render(html`<${App} />`, document.getElementById('app'));
  document.getElementById('boot')?.remove();
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
