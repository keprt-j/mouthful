/**
 * Workshop: Clips and Packs other people published, so anyone can find them and add them to My Clips.
 *
 * YouTube Clips are stored as Scripts. A Video file Clip is only a listing: its size and a link to wherever
 * its maker keeps the Clip file. Mouthful never hosts that video. Publishing needs an Account with a picked
 * name. Browsing and adding do not.
 */
import { randomUUID } from "node:crypto";
import { scriptOf } from "../game/script";
import type { Clip } from "../game/types";
import { isYoutubeClipUrl, problemFor, youtubeVideoId } from "../lib/youtubeClip";
import { MAX_SCRIPT_BYTES, type Done, type Person } from "./accounts";

export const MAX_PUBLISHED = 50;
export const MAX_PACKS = 20;
export const MAX_PACK_CLIPS = 12;
export const HIDE_AFTER_REPORTS = 3;
export const TITLE_MAX = 80;
export const NOTE_MAX = 200;
export const URL_MAX = 500;

export const LANGUAGES = ["en", "es", "fr", "de", "it", "pt", "ja", "ko", "zh", "other"] as const;
export type Language = (typeof LANGUAGES)[number];
export const AGE_RATINGS = ["all", "16+", "18+"] as const;
export type AgeRating = (typeof AGE_RATINGS)[number];
export const REPORT_REASONS = ["age", "language", "person", "voice", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const SORTS = ["newest", "top"] as const;
export type Sort = (typeof SORTS)[number];

export type ListingKind = "youtube" | "file";

export interface Listing {
  id: string;
  owner: string;
  ownerName: string;
  clip: Clip;
  kind: ListingKind;
  language: Language;
  ageRating: AgeRating;
  version: number;
  changeNote: string;
  fileUrl: string;
  fileBytes: number;
  packId: string;
  hidden: boolean;
  upvotes: number;
  publishedAt: string;
  updatedAt: string;
}

export interface Pack {
  id: string;
  owner: string;
  ownerName: string;
  title: string;
  listingIds: string[];
  language: Language;
  ageRating: AgeRating;
  hidden: boolean;
  publishedAt: string;
  updatedAt: string;
}

export interface Report {
  listing: string;
  reporter: string;
  reason: ReportReason;
  at: string;
}

export interface BrowseQuery {
  q?: string;
  language?: string;
  age?: string;
  kind?: string;
  roles?: string;
  length?: string;
  pack?: string;
  sort?: string;
  mature?: boolean;
  owner?: string;
}

export interface WorkshopStore {
  listings(): Promise<Listing[]>;
  listing(id: string): Promise<Listing | null>;
  putListing(listing: Listing): Promise<void>;
  removeListing(id: string): Promise<void>;
  packs(): Promise<Pack[]>;
  pack(id: string): Promise<Pack | null>;
  putPack(pack: Pack): Promise<void>;
  removePack(id: string): Promise<void>;
  reports(listing: string): Promise<Report[]>;
  putReport(report: Report): Promise<void>;
  voted(listing: string, voter: string): Promise<boolean>;
  vote(listing: string, voter: string): Promise<void>;
  unvote(listing: string, voter: string): Promise<void>;
}

export type YoutubeCheck = (videoUrl: string) => Promise<string | null>;

const fail = (error: string): Done => ({ ok: false, error });
const isLanguage = (value: unknown): value is Language => typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
const isAge = (value: unknown): value is AgeRating => typeof value === "string" && (AGE_RATINGS as readonly string[]).includes(value);
const isReason = (value: unknown): value is ReportReason => typeof value === "string" && (REPORT_REASONS as readonly string[]).includes(value);
const isSort = (value: unknown): value is Sort => typeof value === "string" && (SORTS as readonly string[]).includes(value);
const tidy = (raw: unknown, max: number) => (typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, max) : "");
const visitorOk = (key: string) => /^[A-Za-z0-9_-]{8,64}$/.test(key);

export async function youtubeListingProblem(videoUrl: string): Promise<string | null> {
  const id = youtubeVideoId(videoUrl);
  if (!id) return null;
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
    const problem = problemFor(res.status);
    return problem ? problem.replace(" Your script is still saved.", "") : null;
  } catch {
    return null;
  }
}

function fileLink(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > URL_MAX) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function matches(listing: Listing, query: BrowseQuery): boolean {
  if (listing.hidden && listing.owner !== query.owner) return false;
  if (!query.mature && listing.ageRating === "18+" && query.age !== "18+") return false;
  if (query.language && listing.language !== query.language) return false;
  if (query.age && listing.ageRating !== query.age) return false;
  if (query.kind && listing.kind !== query.kind) return false;
  if (query.pack && listing.packId !== query.pack) return false;
  const roles = listing.clip.roles.length;
  if (query.roles === "1" && roles !== 1) return false;
  if (query.roles === "2-4" && (roles < 2 || roles > 4)) return false;
  if (query.roles === "5+" && roles < 5) return false;
  const ms = listing.clip.durationMs;
  if (query.length === "short" && ms > 60_000) return false;
  if (query.length === "medium" && (ms <= 60_000 || ms > 210_000)) return false;
  if (query.length === "long" && ms <= 210_000) return false;
  const q = tidy(query.q, 80).toLowerCase();
  if (!q) return true;
  const hay = [listing.clip.title, listing.ownerName, ...listing.clip.roles.map((r) => r.name)].join(" ").toLowerCase();
  return hay.includes(q);
}

function sortListings(list: Listing[], sort: Sort): Listing[] {
  return [...list].sort((a, b) => (sort === "top" ? b.upvotes - a.upvotes || b.updatedAt.localeCompare(a.updatedAt) : b.updatedAt.localeCompare(a.updatedAt)));
}

export type WorkshopService = ReturnType<typeof createWorkshopService>;

export function createWorkshopService(store: WorkshopStore, checkYoutube: YoutubeCheck = youtubeListingProblem) {
  async function refreshHidden(listing: Listing) {
    const reports = await store.reports(listing.id);
    const unique = new Set(reports.map((r) => r.reporter)).size;
    if (unique >= HIDE_AFTER_REPORTS && !listing.hidden) {
      listing.hidden = true;
      await store.putListing(listing);
    }
  }

  return {
    async browse(query: BrowseQuery = {}) {
      const sort: Sort = isSort(query.sort) ? query.sort : "newest";
      const listings = sortListings((await store.listings()).filter((listing) => matches(listing, query)), sort);
      return listings;
    },

    async open(id: string, owner?: string) {
      const listing = await store.listing(id);
      if (!listing) return null;
      if (listing.hidden && listing.owner !== owner) return null;
      return listing;
    },

    async mine(owner: string) {
      return (await store.listings()).filter((listing) => listing.owner === owner).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async publish(person: Person, body: Record<string, unknown>): Promise<Done & { listing?: Listing }> {
      if (person.picked === false) return fail("Pick a name on your account before you publish.");
      const clip = scriptOf(body.clip as Clip);
      if (!clip) return fail("That isn't a Clip.");
      if (Buffer.byteLength(JSON.stringify(clip)) > MAX_SCRIPT_BYTES) return fail(`“${clip.title}” is too large to publish.`);
      if (!isLanguage(body.language)) return fail("Pick a language.");
      if (!isAge(body.ageRating)) return fail("Pick an age rating.");
      const fromYoutube = isYoutubeClipUrl(clip.videoUrl);
      const link = fileLink(body.fileUrl);
      if (fromYoutube) {
        const gone = await checkYoutube(clip.videoUrl);
        if (gone) return fail(gone);
      } else if (!link) {
        return fail("A Video file Clip needs an https link to the Clip file, because Mouthful does not host the video.");
      }
      const fileBytes = fromYoutube ? 0 : Number(body.fileBytes);
      if (!fromYoutube && (!Number.isFinite(fileBytes) || fileBytes <= 0 || fileBytes > 500_000_000)) return fail("Say how large the Clip file is.");
      const changeNote = tidy(body.changeNote, NOTE_MAX);
      const existing = (await store.listings()).find((listing) => listing.owner === person.id && listing.clip.id === clip.id);
      const mine = (await store.listings()).filter((listing) => listing.owner === person.id);
      if (!existing && mine.length >= MAX_PUBLISHED) return fail(`An account can publish ${MAX_PUBLISHED} Clips. Remove one to publish another.`);
      const now = new Date().toISOString();
      const listing: Listing = {
        id: existing?.id ?? randomUUID(),
        owner: person.id,
        ownerName: person.name,
        clip: { ...clip, ageRating: body.ageRating },
        kind: fromYoutube ? "youtube" : "file",
        language: body.language,
        ageRating: body.ageRating,
        version: (existing?.version ?? 0) + 1,
        changeNote,
        fileUrl: fromYoutube ? "" : link!,
        fileBytes,
        packId: existing?.packId ?? "",
        hidden: existing?.hidden ?? false,
        upvotes: existing?.upvotes ?? 0,
        publishedAt: existing?.publishedAt ?? now,
        updatedAt: now,
      };
      await store.putListing(listing);
      return { ok: true, listing };
    },

    async unpublish(owner: string, id: string): Promise<Done> {
      const listing = await store.listing(id);
      if (!listing || listing.owner !== owner) return fail("That Clip isn't yours to remove.");
      if (listing.packId) {
        const pack = await store.pack(listing.packId);
        if (pack) await store.putPack({ ...pack, listingIds: pack.listingIds.filter((other) => other !== id), updatedAt: new Date().toISOString() });
      }
      await store.removeListing(id);
      return { ok: true };
    },

    async report(id: string, reporter: string, reason: unknown): Promise<Done> {
      const listing = await store.listing(id);
      if (!listing || listing.hidden) return fail("That Clip isn't in the Workshop.");
      if (!visitorOk(reporter) && reporter.length < 8) return fail("Couldn't record that report.");
      if (!isReason(reason)) return fail("Pick a reason.");
      const already = (await store.reports(id)).some((r) => r.reporter === reporter);
      if (already) return fail("You already reported this Clip.");
      await store.putReport({ listing: id, reporter, reason, at: new Date().toISOString() });
      await refreshHidden(listing);
      return { ok: true };
    },

    async upvote(id: string, voter: string): Promise<Done & { upvotes?: number; voted?: boolean }> {
      const listing = await store.listing(id);
      if (!listing || listing.hidden) return fail("That Clip isn't in the Workshop.");
      if (!voter) return fail("Couldn't record that upvote.");
      if (await store.voted(id, voter)) {
        await store.unvote(id, voter);
        listing.upvotes = Math.max(0, listing.upvotes - 1);
        await store.putListing(listing);
        return { ok: true, upvotes: listing.upvotes, voted: false };
      }
      await store.vote(id, voter);
      listing.upvotes += 1;
      await store.putListing(listing);
      return { ok: true, upvotes: listing.upvotes, voted: true };
    },

    async packs(query: BrowseQuery = {}) {
      const listings = await store.listings();
      return (await store.packs())
        .filter((pack) => {
          if (pack.hidden && pack.owner !== query.owner) return false;
          if (!query.mature && pack.ageRating === "18+" && query.age !== "18+") return false;
          if (query.language && pack.language !== query.language) return false;
          if (query.age && pack.ageRating !== query.age) return false;
          const q = tidy(query.q, 80).toLowerCase();
          if (q && !`${pack.title} ${pack.ownerName}`.toLowerCase().includes(q)) return false;
          return pack.listingIds.some((id) => listings.some((listing) => listing.id === id && !listing.hidden));
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async openPack(id: string, owner?: string) {
      const pack = await store.pack(id);
      if (!pack) return null;
      if (pack.hidden && pack.owner !== owner) return null;
      const listings = (await Promise.all(pack.listingIds.map((listingId) => store.listing(listingId)))).filter(
        (listing): listing is Listing => !!listing && (!listing.hidden || listing.owner === owner),
      );
      return { ...pack, listings };
    },

    async publishPack(person: Person, body: Record<string, unknown>): Promise<Done & { pack?: Pack }> {
      if (person.picked === false) return fail("Pick a name on your account before you publish.");
      const title = tidy(body.title, TITLE_MAX);
      if (title.length < 2) return fail("Give the Pack a name.");
      if (!isLanguage(body.language)) return fail("Pick a language.");
      if (!isAge(body.ageRating)) return fail("Pick an age rating.");
      const ids = Array.isArray(body.listingIds) ? body.listingIds.filter((id): id is string => typeof id === "string") : [];
      if (ids.length < 2 || ids.length > MAX_PACK_CLIPS) return fail(`A Pack holds 2 to ${MAX_PACK_CLIPS} of your published Clips.`);
      const mine = await store.listings();
      const chosen: Listing[] = [];
      for (const id of ids) {
        const listing = mine.find((item) => item.id === id && item.owner === person.id);
        if (!listing) return fail("A Pack can only hold Clips you published.");
        chosen.push(listing);
      }
      const existingId = typeof body.id === "string" ? body.id : "";
      const existing = existingId ? await store.pack(existingId) : null;
      if (existing && existing.owner !== person.id) return fail("That Pack isn't yours.");
      const packs = (await store.packs()).filter((pack) => pack.owner === person.id);
      if (!existing && packs.length >= MAX_PACKS) return fail(`An account can publish ${MAX_PACKS} Packs. Remove one to publish another.`);
      const now = new Date().toISOString();
      const pack: Pack = {
        id: existing?.id ?? randomUUID(),
        owner: person.id,
        ownerName: person.name,
        title,
        listingIds: chosen.map((listing) => listing.id),
        language: body.language,
        ageRating: body.ageRating,
        hidden: existing?.hidden ?? false,
        publishedAt: existing?.publishedAt ?? now,
        updatedAt: now,
      };
      await store.putPack(pack);
      for (const listing of chosen) await store.putListing({ ...listing, packId: pack.id });
      if (existing) {
        for (const old of existing.listingIds) {
          if (pack.listingIds.includes(old)) continue;
          const listing = await store.listing(old);
          if (listing?.packId === pack.id) await store.putListing({ ...listing, packId: "" });
        }
      }
      return { ok: true, pack };
    },

    async unpublishPack(owner: string, id: string): Promise<Done> {
      const pack = await store.pack(id);
      if (!pack || pack.owner !== owner) return fail("That Pack isn't yours to remove.");
      for (const listingId of pack.listingIds) {
        const listing = await store.listing(listingId);
        if (listing?.packId === id) await store.putListing({ ...listing, packId: "" });
      }
      await store.removePack(id);
      return { ok: true };
    },
  };
}

export function createMemoryWorkshopStore(seed: Listing[] = []): WorkshopStore {
  const listings = new Map(seed.map((listing) => [listing.id, listing]));
  const packs = new Map<string, Pack>();
  const reports = new Map<string, Report[]>();
  const votes = new Set<string>();
  const key = (listing: string, voter: string) => `${listing}:${voter}`;
  return {
    listings: async () => [...listings.values()],
    listing: async (id) => listings.get(id) ?? null,
    async putListing(listing) {
      listings.set(listing.id, listing);
    },
    async removeListing(id) {
      listings.delete(id);
      reports.delete(id);
      for (const vote of [...votes]) if (vote.startsWith(`${id}:`)) votes.delete(vote);
    },
    packs: async () => [...packs.values()],
    pack: async (id) => packs.get(id) ?? null,
    async putPack(pack) {
      packs.set(pack.id, pack);
    },
    async removePack(id) {
      packs.delete(id);
    },
    reports: async (listing) => reports.get(listing) ?? [],
    async putReport(report) {
      reports.set(report.listing, [...(reports.get(report.listing) ?? []), report]);
    },
    voted: async (listing, voter) => votes.has(key(listing, voter)),
    async vote(listing, voter) {
      votes.add(key(listing, voter));
    },
    async unvote(listing, voter) {
      votes.delete(key(listing, voter));
    },
  };
}
