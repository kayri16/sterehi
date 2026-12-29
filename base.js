// Sterehi : base de données locale (IndexedDB).
const NOM = 'mes-petits-plats'; // nom interne, à ne jamais changer : les recettes y sont rangées
const VERSION = 2; // À augmenter seulement si la structure change, avec une étape dans migre().
export const TABLES = ['recipes', 'weeks', 'selections', 'history', 'lists', 'pantry', 'photos', 'videos', 'meta'];

let ouverture = null;
export let remplacee = () => {};
export const surRemplacement = (f) => { remplacee = f; };

function ouvre() {
  if (ouverture) return ouverture;
  ouverture = new Promise((ok, ko) => {
    const r = indexedDB.open(NOM, VERSION);
    r.onupgradeneeded = (e) => {
      // Chaque étape ajoute, sans jamais effacer ce qui existe.
      // Version 1 : tables de départ. Version 2 : ajout de la table des vidéos.
      if (e.oldVersion < 2) for (const t of TABLES) if (!r.result.objectStoreNames.contains(t)) r.result.createObjectStore(t, { keyPath: 'id' });
    };
    r.onsuccess = () => {
      const db = r.result;
      db.onclose = () => { ouverture = null; };
      db.onversionchange = () => { db.close(); ouverture = null; remplacee(); };
      ok(db);
    };
    r.onerror = () => { ouverture = null; ko(r.error); };
    r.onblocked = () => { ouverture = null; ko(new Error("L'application est ouverte ailleurs. Fermez l'autre fenêtre.")); };
  });
  return ouverture;
}

// iOS coupe parfois la connexion après une mise en veille : on rouvre et on réessaie une fois.
async function avecReprise(f) {
  try { return await f(await ouvre()); } catch (e) {
    if (!['InvalidStateError', 'UnknownError', 'TransactionInactiveError'].includes(e?.name)) throw e;
    ouverture = null; return f(await ouvre());
  }
}

// Applique toutes les opérations ensemble : tout est écrit, ou rien.
export const ecrit = (ops) => avecReprise((db) => new Promise((ok, ko) => {
  if (!ops.length) { ok(); return; }
  const t = db.transaction([...new Set(ops.map((o) => o.t))], 'readwrite', { durability: 'strict' });
  t.oncomplete = () => ok();
  t.onabort = () => ko(t.error || new Error('Enregistrement annulé.'));
  try {
    for (const o of ops) {
      const s = t.objectStore(o.t);
      if (o.vide) s.clear(); else if (o.met) s.put(o.met); else s.delete(o.ote);
    }
  } catch (e) { try { t.abort(); } catch { /* déjà arrêtée */ } ko(e); }
}));

const demande = (table, f) => avecReprise((db) => new Promise((ok, ko) => {
  const r = f(db.transaction(table, 'readonly').objectStore(table));
  r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
}));
export const lit = (t, id) => demande(t, (s) => s.get(id));
export const litTout = (t) => demande(t, (s) => s.getAll());
export const litCles = (t) => demande(t, (s) => s.getAllKeys());
