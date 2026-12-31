/** The Workshop kept in Supabase. Like accounts, this only ever runs on the server. */
import { createClient } from "@supabase/supabase-js";
import { personaOf } from "../lib/accountName";
import type { Message } from "../lib/contact";
import type { ContactStore } from "./contact";
import type { BlockRow, ListingRow, ReportRow, Visitor, WorkshopStore } from "./workshop";

type Row = Omit<ListingRow, "sourceId" | "publishedAt"> & { source_id: string; published_at: string };

const client = (url: string, secretKey: string) => createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

function check<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}

/** False until the migration has been run. */
export async function workshopTablesExist(url: string, secretKey: string): Promise<boolean> {
  const { error } = await client(url, secretKey).from("workshop_clips").select("id").limit(1);
  if (!error) return true;
  if (error.code === "PGRST205" || error.code === "42P01") return false;
  throw new Error(error.message);
}

/** Who a token belongs to, as the Workshop sees them. `workshop_reviewer` in app_metadata can only be set by the server or the dashboard. */
export function createVisitorLookup(url: string, secretKey: string) {
  const db = client(url, secretKey);
  return async (token: string): Promise<Visitor | null> => {
    if (!token) return null;
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return null;
    return { id: data.user.id, persona: personaOf(data.user), reviewer: data.user.app_metadata?.workshop_reviewer === true };
  };
}

export function createSupabaseWorkshopStore(url: string, secretKey: string): WorkshopStore {
  const db = client(url, secretKey);

  /** Supabase hands back at most 1000 rows at a time. */
  async function every<T>(table: string, ...order: string[]): Promise<T[]> {
    const rows: T[] = [];
    for (;;) {
      let query = db.from(table).select("*");
      for (const column of order) query = query.order(column);
      const page = check(await query.range(rows.length, rows.length + 999)) as T[];
      rows.push(...page);
      if (page.length < 1000) return rows;
    }
  }

  return {
    async load() {
      const [listings, reports, blocked] = await Promise.all([every<Row>("workshop_clips", "id"), every<ReportRow>("workshop_clip_reports", "listing", "reporter"), every<BlockRow>("workshop_blocks", "owner")]);
      return { listings: listings.map(({ source_id, published_at, ...rest }) => ({ ...rest, sourceId: source_id, publishedAt: new Date(published_at).toISOString() })), reports, blocked };
    },
    async putListing({ sourceId, publishedAt, ...rest }) {
      check(await db.from("workshop_clips").upsert({ ...rest, source_id: sourceId, published_at: publishedAt }).select("id"));
    },
    async removeListing(id) {
      check(await db.from("workshop_clips").delete().eq("id", id).select("id"));
    },
    async putReport(row) {
      check(await db.from("workshop_clip_reports").upsert(row).select("listing"));
    },
    async clearReports(listing) {
      check(await db.from("workshop_clip_reports").delete().eq("listing", listing).select("listing"));
    },
    async block(row) {
      check(await db.from("workshop_blocks").upsert(row).select("owner"));
    },
    async unblock(owner) {
      check(await db.from("workshop_blocks").delete().eq("owner", owner).select("owner"));
    },
  };
}

export function createSupabaseContactStore(url: string, secretKey: string): ContactStore {
  const db = client(url, secretKey);
  return {
    // The form stops at 500 waiting, so they always fit in one answer.
    messages: async () => (check(await db.from("contact_messages").select("*").order("at")) as Message[]).map((m) => ({ ...m, at: new Date(m.at).toISOString() })),
    async put(message) {
      check(await db.from("contact_messages").insert(message).select("id"));
    },
    async remove(id) {
      check(await db.from("contact_messages").delete().eq("id", id).select("id"));
    },
  };
}
