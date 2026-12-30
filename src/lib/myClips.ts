import type { Clip } from "../game/types";
import { accountFetch, accountReady } from "./account";
import { createIndexedDbClipLibrary, type ClipLibrary, type StoredClip } from "./clipLibrary";
import { isYoutubeClipUrl } from "./youtubeClip";

export interface AccountClips {
  list(): Promise<{ id: string; clip: Clip | null }[]>;
  save(clips: Clip[]): Promise<void>;
  remove(ids: string[]): Promise<void>;
}

/** Deletes made while the account couldn't be reached, kept until it hears about them. */
export interface PendingDeletes {
  get(): string[];
  set(ids: string[]): void;
}

/**
 * My Clips, in this browser and in the account together.
 *
 * The browser is what plays: it holds the videos, and it works offline. The account holds Scripts. A YouTube
 * Clip needs nothing else, so it works everywhere. A video file Clip from another device is listed as
 * `elsewhere`, because its video isn't here.
 */
export function createMyClips(local: ClipLibrary, account: AccountClips | null, pending: PendingDeletes): ClipLibrary {
  if (!account) return local;

  async function removeFromAccount(ids: string[]) {
    pending.set([...new Set([...pending.get(), ...ids])]);
    await account!.remove(pending.get());
    pending.set([]);
  }

  return {
    get: local.get,
    async list() {
      const here = await local.list();
      if (pending.get().length) await removeFromAccount([]);
      const there = new Map((await account.list()).map((c) => [c.id, c.clip]));
      const shown: StoredClip[] = [];
      for (const entry of here) {
        const deleted = there.get(entry.clip.id) === null;
        // Deleted on another device. A Script goes here too, but never somebody's only copy of a video.
        if (deleted && !entry.video) await local.remove(entry.clip.id);
        else shown.push(entry);
      }
      const unsent = here.filter((entry) => !there.has(entry.clip.id)).map((entry) => entry.clip);
      if (unsent.length) await account.save(unsent);
      const ids = new Set(here.map((entry) => entry.clip.id));
      for (const [id, clip] of there) {
        if (clip && !ids.has(id)) shown.push(isYoutubeClipUrl(clip.videoUrl) ? { clip } : { clip, elsewhere: true });
      }
      return shown;
    },
    async save(entry, replaces) {
      if (!entry.elsewhere) await local.save(entry, replaces);
      // It's safe in this browser, and the next list sends whatever didn't get through.
      await account.save([entry.clip]).catch(() => {});
      if (replaces) await removeFromAccount([replaces]).catch(() => {});
    },
    async remove(id) {
      await local.remove(id);
      await removeFromAccount([id]).catch(() => {});
    },
  };
}

const overHttp: AccountClips = {
  list: async () => (await accountFetch<{ clips: { id: string; clip: Clip | null }[] }>("/api/account/clips")).clips,
  async save(clips) {
    // A few at a time, so a big collection of portraits fits in one request.
    for (let i = 0; i < clips.length; i += 10) {
      await accountFetch("/api/account/clips", { method: "POST", body: { clips: clips.slice(i, i + 10) } });
    }
  },
  async remove(ids) {
    if (ids.length) await accountFetch("/api/account/clips/remove", { method: "POST", body: { ids } });
  },
};

const pendingFor = (owner: string): PendingDeletes => {
  const key = `mouthful-deleted:${owner}`;
  return {
    get: () => JSON.parse(localStorage.getItem(key) ?? "[]"),
    set: (ids) => (ids.length ? localStorage.setItem(key, JSON.stringify(ids)) : localStorage.removeItem(key)),
  };
};

/** This person's Clips: this browser's, plus their account's when they're signed in. */
export async function myClips(): Promise<ClipLibrary> {
  const local = createIndexedDbClipLibrary();
  const who = await accountReady();
  return who.state === "in" ? createMyClips(local, overHttp, pendingFor(who.id)) : local;
}
