// Services navigateur : photos optimisées, son des rappels, écran allumé, notifications locales (si permises).
import * as E from './engine.js';
import { putPhoto, getPhoto } from './store.js';

// ───────────── Photos ─────────────
export const PHOTO = { maxSide: 1600, quality: 0.75, thumbSide: 400, thumbQuality: 0.7 };

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve(img); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible')); };
    img.src = url;
  });
}
function draw(img, maxSide, quality) {
  const w0 = img.naturalWidth, h0 = img.naturalHeight;
  const s = Math.min(1, maxSide / Math.max(w0, h0));
  const w = Math.round(w0 * s), h = Math.round(h0 * s);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return new Promise((r) => c.toBlob((b) => r({ blob: b, w, h }), 'image/jpeg', quality));
}

/** Réduit la photo (≤ 1600 px, JPEG 75 %) + vignette 400 px, puis l'enregistre. */
export async function addPhoto(file, bakeId) {
  const img = await loadImage(file);
  const full = await draw(img, PHOTO.maxSide, PHOTO.quality);
  const thumb = await draw(img, PHOTO.thumbSide, PHOTO.thumbQuality);
  const p = { id: E.uid('ph'), bakeId, full: full.blob, thumb: thumb.blob, w: full.w, h: full.h,
    bytes: full.blob.size + thumb.blob.size, originalBytes: file.size, createdAt: Date.now() };
  await putPhoto(p);
  return p;
}

const urlCache = new Map();
/** URL d'affichage d'une photo (vignette par défaut), mise en cache. */
export async function photoURL(id, kind = 'thumb') {
  const key = id + ':' + kind;
  if (urlCache.has(key)) return urlCache.get(key);
  const p = await getPhoto(id);
  if (!p) return null;
  const u = URL.createObjectURL(p[kind] || p.full);
  urlCache.set(key, u);
  return u;
}

export const blobToDataURL = (b) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
export const dataURLToBlob = async (d) => (await fetch(d)).blob();

// ───────────── Son des rappels ─────────────
let ctx = null;
/** iOS n'autorise le son qu'après un geste : on « déverrouille » l'audio au premier toucher. */
export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* pas d'audio */ }
}
export function chime() {
  try {
    unlockAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    [[880, 0], [1175, 0.18], [1568, 0.36]].forEach(([f, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(t + d); o.stop(t + d + 0.55);
    });
    navigator.vibrate?.([120, 80, 120]);
  } catch { /* ignore */ }
}

// ───────────── Écran allumé (Wake Lock) ─────────────
let lock = null;
export const wakeLockSupported = () => 'wakeLock' in navigator;
export async function keepAwake(on) {
  try {
    if (on && wakeLockSupported() && document.visibilityState === 'visible' && !lock) {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!on && lock) {
      await lock.release();
      lock = null;
    }
  } catch { lock = null; }
  return !!lock;
}
export const isAwake = () => !!lock;

// ───────────── Notification système (seulement app ouverte) ─────────────
export async function systemNotify(title, body) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: title });
  } catch { /* ignore */ }
}
