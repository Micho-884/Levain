import { html, useState, useEffect } from '../ui.js';
import { photoURL } from '../services.js';

/** Affiche une photo stockée localement (vignette par défaut). */
export function PhotoImg({ id, kind = 'thumb', style, cls, alt = 'Photo de la fournée' }) {
  const [src, setSrc] = useState(null);
  useEffect(() => { let on = true; photoURL(id, kind).then((u) => on && setSrc(u)); return () => { on = false; }; }, [id, kind]);
  return src ? html`<img src=${src} alt=${alt} class=${cls} style=${style} loading="lazy" />`
    : html`<div class=${cls} style=${(style || '') + ';background:var(--segment)'} aria-hidden="true"></div>`;
}
