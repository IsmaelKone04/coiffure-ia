// Persistance de la photo dans IndexedDB : sur mobile, l'ouverture de l'appli caméra met la page
// en arrière-plan et le navigateur peut la recharger (ou la tuer) au retour, ce qui vide l'état React.
// Tout est best-effort : IndexedDB peut être indisponible (navigation privée), on ignore alors l'erreur.

const DB_NAME = "coiffureia";
const STORE = "photo";
const KEY = "current";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = op(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function savePhoto(file: File): Promise<void> {
  try {
    await run("readwrite", (s) => s.put(file, KEY));
  } catch {
    /* stockage indisponible : la photo reste simplement en mémoire */
  }
}

export async function loadPhoto(): Promise<File | null> {
  try {
    const value = await run<unknown>("readonly", (s) => s.get(KEY));
    return value instanceof File ? value : null;
  } catch {
    return null;
  }
}

export async function removePhoto(): Promise<void> {
  try {
    await run("readwrite", (s) => s.delete(KEY));
  } catch {
    /* rien à nettoyer */
  }
}
