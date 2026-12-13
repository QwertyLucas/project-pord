// Tiny promise wrapper around IndexedDB, used only when running in a browser tab.
const DB_NAME = "pord";
const STORE = "blobs";

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

export const idbGet = (key: string) => tx<Uint8Array | undefined>("readonly", (s) => s.get(key));
export const idbSet = (key: string, value: Uint8Array) => tx("readwrite", (s) => s.put(value, key)).then(() => {});
export const idbDelete = (key: string) => tx("readwrite", (s) => s.delete(key)).then(() => {});
