/** One file kept in IndexedDB by key, where storage can't hold it (a File isn't JSON): a picked
 * flyer outliving the trip to Google's sign-in (proposal-draft.ts). Every call settles, never
 * throws: without IndexedDB (private mode, the server) nothing is kept, and the form works on. */

const DB_NAME = 'ballastasera';
const STORE = 'files';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** One request on the store, its result once the transaction is done (so a write is on disk). */
async function run<T>(mode: IDBTransactionMode, call: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE, mode);
      const request = call(transaction.objectStore(STORE));
      transaction.oncomplete = () => {
        db.close();
        resolve(request.result ?? null);
      };
      transaction.onerror = transaction.onabort = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function putFile(key: string, file: File): Promise<void> {
  await run('readwrite', (store) => store.put(file, key));
}

export async function deleteFile(key: string): Promise<void> {
  await run('readwrite', (store) => store.delete(key));
}

/** The file kept under key, read once: it's deleted whatever comes next. */
export async function takeFile(key: string): Promise<File | null> {
  const value = await run<unknown>('readonly', (store) => store.get(key));
  await deleteFile(key);
  return value instanceof File ? value : null;
}
