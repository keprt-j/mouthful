import type { Clip } from "../game/types";

export interface StoredClip {
  clip: Clip;
  video: Blob;
  stem?: Blob;
}

export interface ClipLibrary {
  list(): Promise<StoredClip[]>;
  get(id: string): Promise<StoredClip | null>;
  save(entry: StoredClip): Promise<void>;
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
    async save(entry) {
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
  video: Blob;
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
    async save(entry) {
      const db = await openDb();
      await request(db.transaction(STORE, "readwrite").objectStore(STORE).put({
        id: entry.clip.id,
        clip: entry.clip,
        video: entry.video,
        stem: entry.stem,
      }));
      db.close();
    },
    async remove(id) {
      const db = await openDb();
      await request(db.transaction(STORE, "readwrite").objectStore(STORE).delete(id));
      db.close();
    },
  };
}

export async function uploadRoomMedia(code: string, hostKey: string, blob: Blob, name: string): Promise<string> {
  const res = await fetch(`/api/rooms/${code}/media?name=${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { "x-host-key": hostKey },
    body: blob,
  });
  if (!res.ok) throw new Error("Upload failed");
  return (await res.json()).url as string;
}

/** Copy a library Clip into this Room so every Player can load the video. */
export async function publishLibraryClip(code: string, hostKey: string, entry: StoredClip): Promise<Clip> {
  const ext = entry.video.type.includes("webm") ? "webm" : "mp4";
  const videoUrl = await uploadRoomMedia(code, hostKey, entry.video, `video-${Date.now()}.${ext}`);
  let backing = entry.clip.backing;
  if (entry.stem) {
    const stemExt = entry.stem.type.includes("wav") ? "wav" : entry.stem.type.includes("mpeg") ? "mp3" : "ogg";
    backing = { kind: "stem", url: await uploadRoomMedia(code, hostKey, entry.stem, `stem-${Date.now()}.${stemExt}`) };
  }
  return {
    ...entry.clip,
    id: `room-${Date.now()}`,
    videoUrl,
    backing,
    roomOnly: true,
  };
}
