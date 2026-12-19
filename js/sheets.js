// Hôte global des feuilles (modales) : openSheet(Composant, props) depuis n'importe quel écran.
import { html, useState, useEffect } from './ui.js';

let setter = null;
let queue = [];
export function openSheet(C, props = {}) {
  if (setter) setter({ C, props });
  else queue.push({ C, props });
}
export function closeSheet() { setter?.(null); }

export function SheetHost() {
  const [cur, setCur] = useState(null);
  useEffect(() => {
    setter = setCur;
    if (queue.length) { setCur(queue[0]); queue = []; }
    return () => { setter = null; };
  }, []);
  if (!cur) return null;
  const { C, props } = cur;
  return html`<${C} ...${props} onClose=${() => { setCur(null); props.onClose?.(); }} />`;
}
