/**
 * Accounts: the Clip Scripts a person saved, and the Dubs they kept.
 *
 * Every rule about who may read or remove what lives here. The store behind it only holds rows and files.
 * A Dub is stored once however many people in the Room keep it, and goes when the last of them lets go.
 */
import { createHash } from "node:crypto";
import { scriptOf } from "../game/script";
import type { Clip, Take } from "../game/types";
import { readAvatar } from "../lib/avatarLook";
import { isLook, NAME_MAX, NAME_MIN, nameFits, tidyName, type Persona } from "../lib/accountName";

export const MAX_ACCOUNT_CLIPS = 300;
export const MAX_ACCOUNT_DUBS = 100;
export const MAX_SCRIPT_BYTES = 1024 * 1024;
/** Five minutes of Takes is about 2 MB, so this only stops abuse. */
export const MAX_DUB_BYTES = 8 * 1024 * 1024;

export interface Person {
  id: string;
  name: string;
  /** False until they pick a name here, so a published Clip never shows the name Google or Discord gave. */
  picked?: boolean;
}

export interface AccountClip {
  id: string;
  /** Null once deleted, so another device doesn't send it back. */
  clip: Clip | null;
}

export interface Voice {
  playerId: string;
  name: string;
  /** Proves this voice is yours without the store ever holding the key itself. */
  keyHash: string;
}

export interface SavedTake {
  lineId: string;
  playerId: string;
  delayMs: number;
  path: string;
}

export interface SavedDub {
  id: string;
  clip: Clip;
  assignments: Record<string, string | null>;
  voices: Voice[];
  takes: SavedTake[];
  madeAt: string;
}

/** A finished Dub as the Room holds it, with a way to read each Take. */
export interface RoomDub {
  id: string;
  clip: Clip;
  assignments: Record<string, string | null>;
  voices: Voice[];
  takes: Take[];
  read(take: Take): Promise<{ bytes: Buffer; ext: string; type: string }>;
}

export interface DubSummary {
  id: string;
  title: string;
  voices: string[];
  madeAt: string;
  clip: Clip;
}

export interface AccountStore {
  person(token: string): Promise<Person | null>;
  setPersona(id: string, persona: Persona): Promise<void>;
  removePerson(id: string): Promise<void>;
  clips(owner: string): Promise<AccountClip[]>;
  putClips(owner: string, clips: AccountClip[]): Promise<void>;
  dub(id: string): Promise<SavedDub | null>;
  dubs(ids: string[]): Promise<SavedDub[]>;
  putDub(dub: SavedDub): Promise<void>;
  removeDub(id: string): Promise<void>;
  /** Newest first. */
  keptBy(owner: string): Promise<SavedDub[]>;
  keepers(dub: string): Promise<string[]>;
  keep(dub: string, owner: string): Promise<void>;
  letGo(dub: string, owner: string): Promise<void>;
  putTake(path: string, bytes: Buffer, type: string): Promise<void>;
  takeLinks(paths: string[]): Promise<Map<string, string>>;
  removeTakes(paths: string[]): Promise<void>;
}

export type Done = { ok: true } | { ok: false; error: string };

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

const fail = (error: string): Done => ({ ok: false, error });

export type AccountService = ReturnType<typeof createAccountService>;

export function createAccountService(store: AccountStore) {
  /** Two people pressing Keep at once share one copy instead of racing to write it. */
  const storing = new Map<string, Promise<Done>>();

  const summary = (dub: SavedDub): DubSummary => ({
    id: dub.id,
    title: dub.clip.title,
    voices: dub.voices.map((v) => v.name),
    madeAt: dub.madeAt,
    clip: dub.clip,
  });

  async function storeDub(dub: RoomDub): Promise<Done> {
    if (await store.dub(dub.id)) return { ok: true };
    const clip = scriptOf(dub.clip);
    if (!clip) return fail("This Dub can't be kept.");
    let files;
    try {
      files = await Promise.all(dub.takes.map(async (take) => ({ take, ...(await dub.read(take)) })));
    } catch {
      return fail("Some of this Dub's Takes are gone, so it can't be kept.");
    }
    if (files.reduce((sum, f) => sum + f.bytes.length, 0) > MAX_DUB_BYTES) return fail("This Dub is too large to keep.");
    const takes = files.map(({ take, ext }, i) => ({
      lineId: take.lineId,
      playerId: take.playerId,
      delayMs: take.delayMs,
      path: `${dub.id}/${i}${ext}`,
    }));
    try {
      await Promise.all(files.map((f, i) => store.putTake(takes[i].path, f.bytes, f.type)));
      await store.putDub({ id: dub.id, clip, assignments: dub.assignments, voices: dub.voices, takes, madeAt: new Date().toISOString() });
    } catch (err) {
      await store.removeTakes(takes.map((t) => t.path)).catch(() => {});
      throw err;
    }
    return { ok: true };
  }

  async function letGo(owner: string, id: string) {
    await store.letGo(id, owner);
    if ((await store.keepers(id)).length) return;
    const dub = await store.dub(id);
    if (!dub) return;
    await store.removeTakes(dub.takes.map((t) => t.path));
    await store.removeDub(id);
  }

  return {
    person: (token: string) => (token ? store.person(token) : Promise.resolve(null)),

    /** The name and avatar somebody picks for themselves. */
    async setPersona(id: string, name: unknown, look: unknown, shaped?: unknown): Promise<Done> {
      if (typeof name !== "string" || !nameFits(name)) return fail(`Names are ${NAME_MIN} to ${NAME_MAX} characters.`);
      if (!isLook(look)) return fail("That isn't an avatar.");
      const avatar = shaped == null ? null : readAvatar(shaped);
      if (shaped != null && !avatar) return fail("That isn't an avatar.");
      await store.setPersona(id, { name: tidyName(name), look, ...(avatar && { avatar }) });
      return { ok: true };
    },

    clips: (owner: string) => store.clips(owner),

    /** Saving a Clip again after deleting it brings it back. */
    async saveClips(owner: string, from: unknown[]): Promise<Done> {
      const clips: AccountClip[] = [];
      for (const raw of from) {
        const clip = scriptOf(raw as Clip);
        if (!clip) return fail("That isn't a Clip.");
        if (Buffer.byteLength(JSON.stringify(clip)) > MAX_SCRIPT_BYTES) return fail(`“${clip.title}” is too large to save to your account.`);
        clips.push({ id: clip.id, clip });
      }
      const live = new Set((await store.clips(owner)).filter((c) => c.clip).map((c) => c.id));
      for (const { id } of clips) live.add(id);
      if (live.size > MAX_ACCOUNT_CLIPS) return fail(`An account holds ${MAX_ACCOUNT_CLIPS} Clips. Delete some to save more.`);
      if (clips.length) await store.putClips(owner, clips);
      return { ok: true };
    },

    async removeClips(owner: string, ids: string[]): Promise<void> {
      const known = new Set((await store.clips(owner)).map((c) => c.id));
      const gone = ids.filter((id) => known.has(id)).map((id) => ({ id, clip: null }));
      if (gone.length) await store.putClips(owner, gone);
    },

    async keepDub(owner: string, dub: RoomDub): Promise<Done> {
      const kept = await store.keptBy(owner);
      if (kept.some((d) => d.id === dub.id)) return { ok: true };
      if (kept.length >= MAX_ACCOUNT_DUBS) return fail(`An account holds ${MAX_ACCOUNT_DUBS} Dubs. Delete one to keep this.`);
      const work = storing.get(dub.id) ?? storeDub(dub).finally(() => storing.delete(dub.id));
      storing.set(dub.id, work);
      const stored = await work;
      if (stored.ok) await store.keep(dub.id, owner);
      return stored;
    },

    async dubs(owner: string): Promise<DubSummary[]> {
      return (await store.keptBy(owner)).map(summary);
    },

    /** Everything needed to play a kept Dub, with Take links that stop working after a while. */
    async openDub(owner: string, id: string) {
      const dub = (await store.keptBy(owner)).find((d) => d.id === id);
      if (!dub) return null;
      const links = await store.takeLinks(dub.takes.map((t) => t.path));
      return {
        ...summary(dub),
        assignments: dub.assignments,
        players: dub.voices.map((v) => ({ id: v.playerId, name: v.name })),
        takes: dub.takes.map(({ path, ...take }) => ({ ...take, url: links.get(path) ?? "" })),
      };
    },

    letGo,

    /** Of the Dubs this browser recorded for, the ones somebody kept with that voice still in them. */
    async dubsWithVoice(claims: { id: string; key: string }[]): Promise<Omit<DubSummary, "clip">[]> {
      const found = await store.dubs(claims.map((c) => c.id));
      return found
        .filter((dub) => {
          const key = claims.find((c) => c.id === dub.id)!.key;
          const voice = dub.voices.find((v) => v.keyHash === hashKey(key));
          return voice && dub.takes.some((t) => t.playerId === voice.playerId);
        })
        .map(summary)
        .map(({ clip: _clip, ...rest }) => rest);
    },

    /** Their lines go back to the original audio, for everyone who kept the Dub. */
    async removeVoice(id: string, key: string): Promise<Done> {
      const dub = await store.dub(id);
      const voice = key ? dub?.voices.find((v) => v.keyHash === hashKey(key)) : undefined;
      if (!dub || !voice) return fail("Your voice isn't in that Dub.");
      const mine = dub.takes.filter((t) => t.playerId === voice.playerId);
      await store.removeTakes(mine.map((t) => t.path));
      await store.putDub({
        ...dub,
        voices: dub.voices.filter((v) => v !== voice),
        takes: dub.takes.filter((t) => t.playerId !== voice.playerId),
        assignments: Object.fromEntries(Object.entries(dub.assignments).map(([role, who]) => [role, who === voice.playerId ? null : who])),
      });
      return { ok: true };
    },

    /** The account, its Scripts, and every Dub nobody else kept. */
    async removePerson(id: string): Promise<void> {
      for (const dub of await store.keptBy(id)) await letGo(id, dub.id);
      await store.removePerson(id);
    },
  };
}

/** For tests, and for running without Supabase. */
export function createMemoryAccountStore(people: Record<string, Person> = {}) {
  const clips = new Map<string, Map<string, AccountClip>>();
  const dubs = new Map<string, SavedDub>();
  const kept: { dub: string; owner: string }[] = [];
  const files = new Map<string, Buffer>();
  const store: AccountStore = {
    person: async (token) => people[token] ?? null,
    async setPersona(id, { name }) {
      for (const person of Object.values(people)) if (person.id === id) person.name = name;
    },
    async removePerson(id) {
      for (const [token, person] of Object.entries(people)) if (person.id === id) delete people[token];
      clips.delete(id);
    },
    clips: async (owner) => [...(clips.get(owner)?.values() ?? [])],
    async putClips(owner, list) {
      const mine = clips.get(owner) ?? new Map<string, AccountClip>();
      for (const c of list) mine.set(c.id, c);
      clips.set(owner, mine);
    },
    dub: async (id) => dubs.get(id) ?? null,
    dubs: async (ids) => ids.flatMap((id) => dubs.get(id) ?? []),
    async putDub(dub) {
      dubs.set(dub.id, dub);
    },
    async removeDub(id) {
      dubs.delete(id);
    },
    keptBy: async (owner) => kept.filter((k) => k.owner === owner).flatMap((k) => dubs.get(k.dub) ?? []).reverse(),
    keepers: async (dub) => kept.filter((k) => k.dub === dub).map((k) => k.owner),
    async keep(dub, owner) {
      if (!kept.some((k) => k.dub === dub && k.owner === owner)) kept.push({ dub, owner });
    },
    async letGo(dub, owner) {
      const at = kept.findIndex((k) => k.dub === dub && k.owner === owner);
      if (at >= 0) kept.splice(at, 1);
    },
    async putTake(path, bytes) {
      files.set(path, bytes);
    },
    takeLinks: async (paths) => new Map(paths.filter((p) => files.has(p)).map((p) => [p, `memory:${p}`])),
    async removeTakes(paths) {
      for (const p of paths) files.delete(p);
    },
  };
  return { store, files };
}
