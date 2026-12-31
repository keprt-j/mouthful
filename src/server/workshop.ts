/**
 * The Workshop: Clips people publish for anyone to add to My Clips. A Video file Clip is a link to wherever its maker keeps the file.
 *
 * Every rule lives here. The store only holds rows. This is the one server, so it keeps the listings in
 * memory and writes each change through, which keeps browsing and search cheap.
 */
import { randomUUID } from "node:crypto";
import { scriptOf } from "../game/script";
import type { Clip } from "../game/types";
import { tidyName, type Persona } from "../lib/accountName";
import { readClipLink } from "../lib/clipLink";
import { HIDE_AFTER, isFingerprint, isLanguage, isReason, MAX_FILE_BYTES, MAX_NOTE, MAX_PUBLISHED, MAX_STILL_BYTES, megabytes, PAGE_SIZE, publishProblem, sourceOf, type Listing, type ListingPage, type ListingState, type MyWorkshop, type ReportReason, type Review, type Source } from "../lib/workshop";

export const MAX_LISTINGS = 5000;
export const MAX_LISTING_BYTES = 96 * 1024;
export const MAX_PER_HOUR = 10;

export interface ListingRow {
  id: string;
  owner: string;
  /** The id of the Clip in its maker's My Clips. */
  sourceId: string;
  clip: Clip;
  language: string;
  maker: Persona;
  state: ListingState;
  /** A reviewer looked and kept it, so more reports wait for them instead of hiding it again. */
  cleared: boolean;
  publishedAt: string;
  link?: FileLink | null;
  still?: string | null;
}

/** Only the link itself can change afterwards. The file behind it must stay the one that was published. */
export interface FileLink {
  url: string;
  bytes: number;
  hash: string;
}

export interface ReportRow {
  listing: string;
  reporter: string;
  reason: ReportReason;
  note: string;
  at: string;
}

export interface BlockRow {
  owner: string;
  name: string;
}

export interface WorkshopStore {
  load(): Promise<{ listings: ListingRow[]; reports: ReportRow[]; blocked: BlockRow[] }>;
  putListing(row: ListingRow): Promise<void>;
  removeListing(id: string): Promise<void>;
  putReport(row: ReportRow): Promise<void>;
  clearReports(listing: string): Promise<void>;
  block(row: BlockRow): Promise<void>;
  unblock(owner: string): Promise<void>;
}

export interface Visitor {
  id: string;
  /** Null until they've picked a name. The one from Google or Discord is never shown. */
  persona: Persona | null;
  reviewer: boolean;
}

type Done<T = object> = ({ ok: true } & T) | { ok: false; error: string; status: number };
const fail = (error: string, status = 400) => ({ ok: false as const, error, status });
const BAD_LINK = "Paste a link to the file on Google Drive or Dropbox.";
const GONE = "That Clip isn't in the Workshop any more.";

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const words = (clip: Clip) => plain(clip.lines.map((l) => l.text).join(" ")).replace(/[^\p{L}\p{N}]+/gu, "");
/** Files get saved again under new names, so the same words at the same length count as the same Clip. */
const sameClip = (a: Clip, b: Clip) => a.videoUrl === b.videoUrl && words(a) === words(b) && (a.videoUrl !== "" || a.durationMs === b.durationMs);

const STILL = /^data:(image\/(?:jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/;
/** A small picture that really is one, whatever it says it is. */
function readStill(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > MAX_STILL_BYTES * 1.4) return null;
  const found = STILL.exec(raw);
  if (!found) return null;
  const b = Buffer.from(found[2], "base64");
  const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const webp = b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP";
  return b.length <= MAX_STILL_BYTES && (found[1] === "image/jpeg" ? jpeg : webp) ? raw : null;
}

export type Workshop = ReturnType<typeof createWorkshop>;

export function createWorkshop(store: WorkshopStore, { trial = false, now = () => new Date() } = {}) {
  const listings = new Map<string, ListingRow>();
  const reports = new Map<string, ReportRow[]>();
  const blocked = new Map<string, BlockRow>();
  const recent = new Map<string, number[]>();
  let loading: Promise<void> | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  function ready() {
    loading ??= store.load().then(
      (all) => {
        for (const l of all.listings) listings.set(l.id, l);
        for (const r of all.reports) reports.set(r.listing, [...(reports.get(r.listing) ?? []), r]);
        for (const b of all.blocked) blocked.set(b.owner, b);
      },
      (err) => {
        loading = null;
        throw err;
      },
    );
    return loading;
  }

  /** One change at a time, so two presses can't slip past a limit together. */
  function change<T>(run: () => Promise<T>): Promise<T> {
    const next = queue.then(ready).then(run);
    queue = next.catch(() => {});
    return next;
  }

  async function put(row: ListingRow) {
    await store.putListing(row);
    listings.set(row.id, row);
  }
  /** Its picture and link go. The Script stays on record, so it can't be published again. */
  async function takeDown(l: ListingRow) {
    await put({ ...l, state: "removed", still: null, link: l.link && { ...l.link, url: "" } });
    await clear(l.id);
  }

  async function drop(id: string) {
    await store.removeListing(id);
    listings.delete(id);
    reports.delete(id);
  }
  async function clear(id: string) {
    await store.clearReports(id);
    reports.delete(id);
  }

  const all = () => [...listings.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const show = (l: ListingRow, who?: string | null): Listing => ({
    id: l.id,
    clip: l.clip,
    language: l.language,
    maker: l.maker,
    publishedAt: l.publishedAt,
    state: l.state,
    ...(who === l.owner && { mine: true }),
    ...(l.link && { file: l.link }),
    // Only its maker and reviewers see one that isn't live, and a picture's address can't ask who's looking.
    ...(l.still && { still: l.state === "live" ? `/api/workshop/${l.id}/still` : l.still }),
  });

  return {
    async browse({ q = "", language = "", source = "", page = 0, who = null }: { q?: string; language?: string; source?: Source | ""; page?: number; who?: string | null }): Promise<ListingPage> {
      await ready();
      const open = all().filter((l) => l.state === "live" && (!source || sourceOf(l.clip) === source));
      const terms = plain(q.slice(0, 80)).split(/\s+/).filter(Boolean);
      const found = open.filter((l) => {
        if (language && l.language !== language) return false;
        if (!terms.length) return true;
        const text = plain([l.clip.title, l.maker.name, ...l.clip.roles.map((r) => r.name), ...l.clip.lines.map((x) => x.text)].join(" "));
        return terms.every((t) => text.includes(t));
      });
      const from = Math.max(0, Math.floor(page) || 0) * PAGE_SIZE;
      return { listings: found.slice(from, from + PAGE_SIZE).map((l) => show(l, who)), total: found.length, languages: [...new Set(open.map((l) => l.language))], ...(trial && { trial }) };
    },

    async open(id: string, who: Visitor | null): Promise<Listing | null> {
      await ready();
      const l = listings.get(id);
      return l && (l.state === "live" || l.owner === who?.id || who?.reviewer) ? show(l, who?.id) : null;
    },

    async mine(who: Visitor): Promise<MyWorkshop> {
      await ready();
      return {
        listings: all().filter((l) => l.owner === who.id).map((l) => ({ ...show(l, who.id), sourceId: l.sourceId })),
        reviewer: who.reviewer,
        blocked: blocked.has(who.id),
      };
    },

    async still(id: string): Promise<{ bytes: Buffer; type: string } | null> {
      await ready();
      const l = listings.get(id);
      const found = l?.state === "live" && l.still ? STILL.exec(l.still) : null;
      return found && { type: found[1], bytes: Buffer.from(found[2], "base64") };
    },

    publish: (who: Visitor, raw: unknown, language: unknown, file?: unknown, still?: unknown): Promise<Done<{ listing: Listing }>> =>
      change(async () => {
        if (!who.persona) return fail("Pick a name for your account before publishing.", 403);
        if (blocked.has(who.id)) return fail("This account can't publish to the Workshop.", 403);
        if (!isLanguage(language)) return fail("Choose the language spoken in this Clip.");
        const source = scriptOf(raw as Clip);
        if (!source) return fail("That isn't a Clip.");
        const problem = publishProblem(source);
        if (problem) return fail(problem);
        const id = randomUUID();
        let link: FileLink | null = null;
        if (sourceOf(source) === "file") {
          const sent = (file && typeof file === "object" ? file : {}) as Record<string, unknown>;
          const url = readClipLink(sent.url)?.url;
          if (!url) return fail(BAD_LINK);
          if (!isFingerprint(sent.hash) || typeof sent.bytes !== "number" || !Number.isSafeInteger(sent.bytes) || sent.bytes <= 0) return fail("That isn't a Clip file.");
          if (sent.bytes > MAX_FILE_BYTES) return fail(`Clip files in the Workshop can be up to ${megabytes(MAX_FILE_BYTES)}.`, 413);
          link = { url, bytes: sent.bytes, hash: sent.hash };
        }
        const clip: Clip = {
          ...source,
          id: `workshop-${id}`,
          title: tidyName(source.title),
          roles: source.roles.map(({ id, name, color }) => ({ id, name: tidyName(name), color })),
          lines: source.lines.map((l) => ({ ...l, text: tidyName(l.text) })),
        };
        if (!scriptOf(clip)) return fail("Give the Clip, its Roles and its lines some words first.");
        if (source.id.length > 100 || Buffer.byteLength(JSON.stringify(clip)) > MAX_LISTING_BYTES) return fail("This script is too long for the Workshop.");
        const twin = all().find((l) => (l.owner === who.id && l.sourceId === source.id) || (link && l.link?.hash === link.hash) || sameClip(l.clip, clip));
        if (twin) {
          if (twin.state === "removed") return fail("This Clip was taken down from the Workshop, so it can't be published again.", 403);
          return fail(twin.owner === who.id ? "You've already published this Clip." : "Someone has already published this same script.", 409);
        }
        if (all().filter((l) => l.owner === who.id && l.state !== "removed").length >= MAX_PUBLISHED) return fail(`You can have ${MAX_PUBLISHED} Clips in the Workshop. Remove one to publish another.`);
        if (listings.size >= MAX_LISTINGS) return fail("The Workshop is full right now. Try again later.", 503);
        const at = now();
        const hour = (recent.get(who.id) ?? []).filter((t) => at.getTime() - t < 3_600_000);
        if (hour.length >= MAX_PER_HOUR) return fail("You've published a lot this hour. Try again in a while.", 429);
        const row: ListingRow = { id, owner: who.id, sourceId: source.id, clip, language, maker: who.persona, state: "live", cleared: false, publishedAt: at.toISOString(), link, still: link && readStill(still) };
        await put(row);
        recent.set(who.id, [...hour, at.getTime()]);
        return { ok: true, listing: show(row, who.id) };
      }),

    /** The maker moved the file. It must still be the same one, which adding it checks. */
    relink: (who: Visitor, id: string, raw: unknown): Promise<Done<{ listing: Listing }>> =>
      change(async () => {
        const l = listings.get(id);
        if (!l || l.owner !== who.id || l.state !== "live" || !l.link) return fail(GONE, 404);
        if (blocked.has(who.id)) return fail("This account can't publish to the Workshop.", 403);
        const url = readClipLink(raw)?.url;
        if (!url) return fail(BAD_LINK);
        const row = { ...l, link: { ...l.link, url } };
        await put(row);
        return { ok: true, listing: show(row, who.id) };
      }),

    remove: (who: Visitor, id: string): Promise<Done> =>
      change(async () => {
        const l = listings.get(id);
        if (!l || l.owner !== who.id) return fail(GONE, 404);
        if (l.state === "removed") return fail(GONE, 404);
        // A reported Clip stays for review, so removing it doesn't wash the reports away.
        if (reports.has(id) || l.state === "hidden") await put({ ...l, state: "hidden" });
        else await drop(id);
        return { ok: true };
      }),

    report: (who: Visitor, id: string, reason: unknown, note: unknown): Promise<Done> =>
      change(async () => {
        const l = listings.get(id);
        if (!l || l.state !== "live") return fail(GONE, 404);
        if (l.owner === who.id) return fail("This is your own Clip. You can remove it instead.");
        if (blocked.has(who.id)) return fail("This account can't report Clips.", 403);
        if (!isReason(reason)) return fail("Choose what's wrong with this Clip.");
        const before = reports.get(id) ?? [];
        if (before.some((r) => r.reporter === who.id)) return { ok: true };
        const row: ReportRow = { listing: id, reporter: who.id, reason, note: typeof note === "string" ? [...tidyName(note)].slice(0, MAX_NOTE).join("") : "", at: now().toISOString() };
        await store.putReport(row);
        reports.set(id, [...before, row]);
        if (!l.cleared && before.length + 1 >= HIDE_AFTER) await put({ ...l, state: "hidden" });
        return { ok: true };
      }),

    async review(who: Visitor): Promise<Omit<Review, "messages"> | null> {
      if (!who.reviewer) return null;
      await ready();
      const reported = all()
        .filter((l) => reports.has(l.id) || l.state === "hidden")
        .map((l) => ({ listing: show(l, who.id), reports: (reports.get(l.id) ?? []).map(({ reason, note, at }) => ({ reason, note, at })) }))
        .sort((a, b) => b.reports.length - a.reports.length);
      return { reported, blocked: [...blocked.values()].map((b) => ({ id: b.owner, name: b.name })) };
    },

    /** How many Clips blocking this one's maker would take down. */
    async makerClips(who: Visitor, id: string): Promise<number | null> {
      if (!who.reviewer) return null;
      await ready();
      const l = listings.get(id);
      return l ? all().filter((o) => o.owner === l.owner && o.state !== "removed").length : null;
    },

    /** Keep it up, take it down, or take down everything its maker published and stop them publishing. */
    decide: (who: Visitor, id: string, verdict: unknown): Promise<Done> =>
      change(async () => {
        if (!who.reviewer) return fail("Only reviewers can do that.", 403);
        const l = listings.get(id);
        if (!l) return fail(GONE, 404);
        if (verdict === "keep") {
          if (l.state === "removed") return fail("That Clip was already taken down.");
          await put({ ...l, state: "live", cleared: true });
          await clear(id);
        } else if (verdict === "remove") {
          await takeDown(l);
        } else if (verdict === "block") {
          if (l.owner === who.id) return fail("You can't block yourself.");
          const row = { owner: l.owner, name: l.maker.name };
          await store.block(row);
          blocked.set(l.owner, row);
          for (const other of all().filter((o) => o.owner === l.owner)) await takeDown(other);
        } else return fail("Choose what to do with this Clip.");
        return { ok: true };
      }),

    unblock: (who: Visitor, owner: string): Promise<Done> =>
      change(async () => {
        if (!who.reviewer) return fail("Only reviewers can do that.", 403);
        await store.unblock(owner);
        blocked.delete(owner);
        return { ok: true };
      }),

    /** A new name or avatar follows onto everything they've published. */
    renamed: (owner: string, maker: Persona) =>
      change(async () => {
        for (const l of all()) if (l.owner === owner) await put({ ...l, maker });
      }),

    /** Their account is gone. The database drops their rows by itself; this drops them from memory. */
    forget: (owner: string) =>
      change(async () => {
        for (const l of all()) if (l.owner === owner) await drop(l.id);
        for (const [id, list] of reports) {
          const left = list.filter((r) => r.reporter !== owner);
          if (left.length) reports.set(id, left);
          else reports.delete(id);
        }
        if (blocked.delete(owner)) await store.unblock(owner);
      }),
  };
}

/** For tests, and for trying the Workshop on a development server before its tables exist. */
export function createMemoryWorkshopStore(): WorkshopStore {
  const listings = new Map<string, ListingRow>();
  let reports: ReportRow[] = [];
  const blocked = new Map<string, BlockRow>();
  return {
    load: async () => ({ listings: [...listings.values()], reports: [...reports], blocked: [...blocked.values()] }),
    putListing: async (row) => void listings.set(row.id, row),
    removeListing: async (id) => {
      listings.delete(id);
      reports = reports.filter((r) => r.listing !== id);
    },
    putReport: async (row) => void reports.push(row),
    clearReports: async (id) => void (reports = reports.filter((r) => r.listing !== id)),
    block: async (row) => void blocked.set(row.owner, row),
    unblock: async (owner) => void blocked.delete(owner),
  };
}
