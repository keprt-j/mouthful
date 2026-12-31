/** Workshop rows kept in Supabase. The secret key skips Row Level Security, so this must only ever run on the server. */
import { createClient } from "@supabase/supabase-js";
import type { Listing, Pack, Report, WorkshopStore } from "./workshop";

interface ListingRow {
  id: string;
  owner: string;
  owner_name: string;
  clip: Listing["clip"];
  kind: Listing["kind"];
  language: Listing["language"];
  age_rating: Listing["ageRating"];
  version: number;
  change_note: string;
  file_url: string;
  file_bytes: number;
  pack_id: string;
  hidden: boolean;
  upvotes: number;
  published_at: string;
  updated_at: string;
}

interface PackRow {
  id: string;
  owner: string;
  owner_name: string;
  title: string;
  listing_ids: string[];
  language: Pack["language"];
  age_rating: Pack["ageRating"];
  hidden: boolean;
  published_at: string;
  updated_at: string;
}

const listingFrom = (row: ListingRow): Listing => ({
  id: row.id,
  owner: row.owner,
  ownerName: row.owner_name,
  clip: row.clip,
  kind: row.kind,
  language: row.language,
  ageRating: row.age_rating,
  version: row.version,
  changeNote: row.change_note,
  fileUrl: row.file_url,
  fileBytes: row.file_bytes,
  packId: row.pack_id,
  hidden: row.hidden,
  upvotes: row.upvotes,
  publishedAt: row.published_at,
  updatedAt: row.updated_at,
});

const listingTo = (listing: Listing): ListingRow => ({
  id: listing.id,
  owner: listing.owner,
  owner_name: listing.ownerName,
  clip: listing.clip,
  kind: listing.kind,
  language: listing.language,
  age_rating: listing.ageRating,
  version: listing.version,
  change_note: listing.changeNote,
  file_url: listing.fileUrl,
  file_bytes: listing.fileBytes,
  pack_id: listing.packId,
  hidden: listing.hidden,
  upvotes: listing.upvotes,
  published_at: listing.publishedAt,
  updated_at: listing.updatedAt,
});

const packFrom = (row: PackRow): Pack => ({
  id: row.id,
  owner: row.owner,
  ownerName: row.owner_name,
  title: row.title,
  listingIds: row.listing_ids,
  language: row.language,
  ageRating: row.age_rating,
  hidden: row.hidden,
  publishedAt: row.published_at,
  updatedAt: row.updated_at,
});

const packTo = (pack: Pack): PackRow => ({
  id: pack.id,
  owner: pack.owner,
  owner_name: pack.ownerName,
  title: pack.title,
  listing_ids: pack.listingIds,
  language: pack.language,
  age_rating: pack.ageRating,
  hidden: pack.hidden,
  published_at: pack.publishedAt,
  updated_at: pack.updatedAt,
});

export function createSupabaseWorkshopStore(url: string, secretKey: string): WorkshopStore {
  const db = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

  function check<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
    if (error) throw new Error(error.message);
    return data as NonNullable<T>;
  }

  return {
    async listings() {
      return (check(await db.from("workshop_listings").select("*").order("updated_at", { ascending: false })) as ListingRow[]).map(listingFrom);
    },
    async listing(id) {
      const rows = check(await db.from("workshop_listings").select("*").eq("id", id)) as ListingRow[];
      return rows[0] ? listingFrom(rows[0]) : null;
    },
    async putListing(listing) {
      check(await db.from("workshop_listings").upsert(listingTo(listing)).select("id"));
    },
    async removeListing(id) {
      check(await db.from("workshop_listings").delete().eq("id", id).select("id"));
    },
    async packs() {
      return (check(await db.from("workshop_packs").select("*").order("updated_at", { ascending: false })) as PackRow[]).map(packFrom);
    },
    async pack(id) {
      const rows = check(await db.from("workshop_packs").select("*").eq("id", id)) as PackRow[];
      return rows[0] ? packFrom(rows[0]) : null;
    },
    async putPack(pack) {
      check(await db.from("workshop_packs").upsert(packTo(pack)).select("id"));
    },
    async removePack(id) {
      check(await db.from("workshop_packs").delete().eq("id", id).select("id"));
    },
    async reports(listing) {
      return (check(await db.from("workshop_reports").select("listing, reporter, reason, at").eq("listing", listing)) as Report[]) ?? [];
    },
    async putReport(report) {
      check(await db.from("workshop_reports").upsert(report).select("listing"));
    },
    async voted(listing, voter) {
      const rows = check(await db.from("workshop_votes").select("listing").eq("listing", listing).eq("voter", voter)) as { listing: string }[];
      return rows.length > 0;
    },
    async vote(listing, voter) {
      check(await db.from("workshop_votes").upsert({ listing, voter }).select("listing"));
    },
    async unvote(listing, voter) {
      check(await db.from("workshop_votes").delete().eq("listing", listing).eq("voter", voter).select("listing"));
    },
  };
}
