// Stockage 100 % local : IndexedDB (données + photos). Aucune donnée ne quitte l'appareil.
const DB = 'levain';
const VERSION = 1;
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('photos')) {
        const s = db.createObjectStore('photos', { keyPath: 'id' });
        s.createIndex('bakeId', 'bakeId');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}
const req = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });

export const loadState = () => tx('kv', 'readonly', (s) => req(s.get('state')));
export const saveState = (state) => tx('kv', 'readwrite', (s) => { s.put(JSON.parse(JSON.stringify(state)), 'state'); });

export const putPhoto = (p) => tx('photos', 'readwrite', (s) => { s.put(p); });
export const getPhoto = (id) => tx('photos', 'readonly', (s) => req(s.get(id)));
export const deletePhoto = (id) => tx('photos', 'readwrite', (s) => { s.delete(id); });
export const allPhotos = () => tx('photos', 'readonly', (s) => req(s.getAll()));

/** Demande au navigateur de ne pas effacer les données (stockage persistant). */
export async function persist() {
  try { return navigator.storage?.persist ? await navigator.storage.persist() : false; } catch { return false; }
}
export async function estimate() {
  try { return navigator.storage?.estimate ? await navigator.storage.estimate() : null; } catch { return null; }
}
