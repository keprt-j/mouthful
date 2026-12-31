/** Accounts kept in Supabase. The secret key skips Row Level Security, so this must only ever run on the server. */
import { createClient } from "@supabase/supabase-js";
import { accountName, personaOf } from "../lib/accountName";
import type { AccountClip, AccountStore, SavedDub } from "./accounts";

const BUCKET = "dub-takes";
const LINK_SECONDS = 60 * 60;

interface DubRow {
  id: string;
  clip: SavedDub["clip"];
  assignments: SavedDub["assignments"];
  voices: SavedDub["voices"];
  takes: SavedDub["takes"];
  made_at: string;
}

const fromRow = ({ made_at, ...rest }: DubRow): SavedDub => ({ ...rest, madeAt: made_at });

export function createSupabaseAccountStore(url: string, secretKey: string): AccountStore {
  const db = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

  function check<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
    if (error) throw new Error(error.message);
    return data as NonNullable<T>;
  }

  return {
    async person(token) {
      const { data, error } = await db.auth.getUser(token);
      if (error || !data.user) return null;
      return { id: data.user.id, name: accountName(data.user), picked: Boolean(personaOf(data.user)) };
    },
    async setPersona(id, persona) {
      // app_metadata, because the person's own token can write user_metadata and every sign-in overwrites it.
      const { error } = await db.auth.admin.updateUserById(id, { app_metadata: { mouthful: persona } });
      if (error) throw new Error(error.message);
    },
    async removePerson(id) {
      const { error } = await db.auth.admin.deleteUser(id);
      if (error) throw new Error(error.message);
    },
    async clips(owner) {
      return check(await db.from("account_clips").select("id, clip").eq("owner", owner).order("saved_at")) as AccountClip[];
    },
    async putClips(owner, clips) {
      const now = new Date().toISOString();
      const rows = clips.map(({ id, clip }) => ({ owner, id, clip, saved_at: now, deleted_at: clip ? null : now }));
      check(await db.from("account_clips").upsert(rows).select("id"));
    },
    async dub(id) {
      const rows = check(await db.from("dubs").select("*").eq("id", id)) as DubRow[];
      return rows[0] ? fromRow(rows[0]) : null;
    },
    async dubs(ids) {
      if (!ids.length) return [];
      return (check(await db.from("dubs").select("*").in("id", ids)) as DubRow[]).map(fromRow);
    },
    async putDub({ madeAt, ...dub }) {
      check(await db.from("dubs").upsert({ ...dub, made_at: madeAt }).select("id"));
    },
    async removeDub(id) {
      check(await db.from("dubs").delete().eq("id", id).select("id"));
    },
    async keptBy(owner) {
      const rows = check(await db.from("dub_keepers").select("dubs(*)").eq("owner", owner).order("kept_at", { ascending: false }));
      return (rows as unknown as { dubs: DubRow | null }[]).flatMap((r) => (r.dubs ? fromRow(r.dubs) : []));
    },
    async keepers(dub) {
      return (check(await db.from("dub_keepers").select("owner").eq("dub", dub)) as { owner: string }[]).map((r) => r.owner);
    },
    async keep(dub, owner) {
      check(await db.from("dub_keepers").upsert({ dub, owner }).select("dub"));
    },
    async letGo(dub, owner) {
      check(await db.from("dub_keepers").delete().eq("dub", dub).eq("owner", owner).select("dub"));
    },
    async putTake(path, bytes, type) {
      check(await db.storage.from(BUCKET).upload(path, bytes, { contentType: type, upsert: true }));
    },
    async takeLinks(paths) {
      if (!paths.length) return new Map();
      const links = check(await db.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS));
      return new Map(links.flatMap((l) => (l.path && l.signedUrl ? [[l.path, l.signedUrl] as const] : [])));
    },
    async removeTakes(paths) {
      if (paths.length) check(await db.storage.from(BUCKET).remove(paths));
    },
  };
}
