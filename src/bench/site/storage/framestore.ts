import { isStored, type StoredFrames } from "../../core/results/frames.ts";

// IndexedDB adapter for the per-frame record of runs measured in this
// browser. Pure shape helpers (frameKey, toStored, isStored) live in
// core/results/frames.ts; only the storage calls are here.

const DB_NAME = "contextual-bench-frames";
const STORE = "frames";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = (): void => {
      const store = req.result.createObjectStore(STORE, { keyPath: "key" });
      store.createIndex("session", "session");
    };
    req.onsuccess = (): void => {
      resolve(req.result);
    };
    req.onerror = (): void => {
      reject(req.error ?? new Error("could not open the frame store"));
    };
  });
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = (): void => {
      resolve(req.result);
    };
    req.onerror = (): void => {
      reject(req.error ?? new Error("frame store request failed"));
    };
  });
}

export async function putFrames(rec: StoredFrames): Promise<void> {
  const db = await open();
  await done(db.transaction(STORE, "readwrite").objectStore(STORE).put(rec));
  db.close();
}

/** Every stored run of one session. */
export async function framesOf(session: string): Promise<StoredFrames[]> {
  const db = await open();
  const index = db.transaction(STORE).objectStore(STORE).index("session");
  const rows: unknown[] = await done(index.getAll(session));
  db.close();
  return rows.filter(isStored);
}
