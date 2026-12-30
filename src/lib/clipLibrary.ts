import type { Clip } from "../game/types";

export interface StoredClip {
  clip: Clip;
  /** Missing for a YouTube Clip; the picture plays from YouTube. */
  video?: Blob;
  stem?: Blob;
  /** A video file Clip from the account whose video is on another device, so it can't be played here. */
  elsewhere?: boolean;
}

export interface ClipLibrary {
  list(): Promise<StoredClip[]>;
  get(id: string): Promise<StoredClip | null>;
  /** With `replaces`, the Clip it was edited from goes in the same step. */
  save(entry: StoredClip, replaces?: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export function createMemoryClipLibrary(seed: StoredClip[] = []): ClipLibrary {
  const items = new Map(seed.map((entry) => [entry.clip.id, entry]));
  return {
    async list() {
      return [...items.values()];
    },
    async get(id) {
      return items.get(id) ?? null;
    },
    async save(entry, replaces) {
      if (replaces) items.delete(replaces);
      items.set(entry.clip.id, entry);
    },
    async remove(id) {
      items.delete(id);
    },
  };
}

const DB_NAME = "mute-point-clips";
const STORE = "clips";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

interface Row {
  id: string;
  clip: Clip;
  video?: Blob;
  stem?: Blob;
}

/** My Clips on this device: user-created Clips saved from the editor. */
export function createIndexedDbClipLibrary(): ClipLibrary {
  return {
    async list() {
      const db = await openDb();
      const rows = await request(db.transaction(STORE).objectStore(STORE).getAll()) as Row[];
      db.close();
      return rows.map(({ clip, video, stem }) => ({ clip, video, stem }));
    },
    async get(id) {
      const db = await openDb();
      const row = await request(db.transaction(STORE).objectStore(STORE).get(id)) as Row | undefined;
      db.close();
      return row ? { clip: row.clip, video: row.video, stem: row.stem } : null;
    },
    async save(entry, replaces) {
      const db = await openDb();
      try {
        const tx = db.transaction(STORE, "readwrite");
        if (replaces) tx.objectStore(STORE).delete(replaces);
        tx.objectStore(STORE).put({ id: entry.clip.id, clip: entry.clip, video: entry.video, stem: entry.stem });
        // A full disk can fail the transaction after the put itself succeeded.
        await new Promise<void>((resolve, reject) => {
          tx.oncomplete = () => resolve();
          tx.onabort = tx.onerror = () =>
            reject(
              tx.error?.name === "QuotaExceededError"
                ? new Error("This browser is out of space for Clips. Download one, then delete it, and try again.")
                : (tx.error ?? new Error("Couldn't save this Clip. Try again.")),
            );
        });
      } finally {
        db.close();
      }
    },
    async remove(id) {
      const db = await openDb();
      await request(db.transaction(STORE, "readwrite").objectStore(STORE).delete(id));
      db.close();
    },
  };
}

