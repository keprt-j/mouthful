/**
 * The Workshop: Clips people publish for anyone to add to My Clips. A Video file Clip's files are stored beside its Script.
 *
 * Every rule lives here. The store only holds rows. This is the one server, so it keeps the listings in
 * memory and writes each change through, which keeps browsing and search cheap.
 */
import { createHash, randomUUID } from "node:crypto";
import { scriptOf } from "../game/script";
import type { Clip } from "../game/types";
import { tidyName, type Persona } from "../lib/accountName";
import { MAX_ACCOUNT_BYTES, MAX_POSTER_BYTES, MAX_VIDEO_BYTES, megabytes, sizeProblem, sourceOf, type Part, type Source } from "../lib/workshop";
import { HIDE_AFTER, isLanguage, isReason, MAX_NOTE, MAX_PUBLISHED, PAGE_SIZE, publishProblem, type Listing, type ListingPage, type ListingState, type MyWorkshop, type ReportReason, type Review } from "../lib/workshop";

import { sniff } from "./workshopFiles";

export const MAX_LISTINGS = 5000;
export const MAX_LISTING_BYTES = 96 * 1024;
/** Leaves room in Supabase's free 1 GB for Kept Dubs. */
export const MAX_STORED_VIDEO_BYTES = 700 * 1024 * 1024;
/** The next part, or the Script, follows straight away. Anything older was abandoned. */
const HOLD_MS = 2 * 60_000;
/** Uploads are held in memory beside every open Room, so only this many people send one at a time. */
export const MAX_SENDING = 2;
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
  files?: StoredFiles | null;
}

/** Files live at `<listing id>/<part>`. Once `gone`, only the record of them is left. */
export interface StoredFiles {
  bytes: number;
  hash: string;
  types: Partial<Record<Part, string>>;
  gone?: boolean;
}

export type FileAt = { url: string } | { bytes: Buffer };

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
  putFile(path: string, bytes: Buffer, type: string): Promise<void>;
  file(path: string): Promise<FileAt | null>;
  removeFiles(paths: string[]): Promise<void>;
}

export interface Visitor {
  id: string;
  /** Null until they've picked a name. The one from Google or Discord is never shown. */
  persona: Persona | null;
  reviewer: boolean;
}

type Done<T = object> = ({ ok: true } & T) | { ok: false; error: string; status: number };
const fail = (error: string, status = 400) => ({ ok: false as const, error, status });
const YOUTUBE_ONLY = "The Workshop only takes YouTube Clips for now.";
const GONE = "That Clip isn't in the Workshop any more.";

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const words = (clip: Clip) => plain(clip.lines.map((l) => l.text).join(" ")).replace(/[^\p{L}\p{N}]+/gu, "");
const sameScript = (a: Clip, b: Clip) => a.videoUrl === b.videoUrl && words(a) === words(b);
const pathsOf = (l: ListingRow) => (l.files && !l.files.gone ? Object.keys(l.files.types).map((part) => `${l.id}/${part}`) : []);
const held = (l: ListingRow) => (l.files && !l.files.gone ? l.files.bytes : 0);

export type Workshop = ReturnType<typeof createWorkshop>;

export function createWorkshop(store: WorkshopStore, { trial = false, now = () => new Date(), maxBytes = MAX_STORED_VIDEO_BYTES, videos = false } = {}) {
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
  /** Files sent ahead of the Script they belong to. One set per person, dropped if the Script never comes. */
  const staged = new Map<string, { at: number; parts: Map<string, { part: Part; bytes: Buffer; type: string }> }>();
  /** People whose upload is arriving now. Their place is taken before any of it is read. */
  const arriving = new Set<string>();

  async function dropFiles(l: ListingRow) {
    const paths = pathsOf(l);
    if (paths.length) await store.removeFiles(paths);
  }
  async function takeDown(l: ListingRow) {
    await put({ ...l, state: "removed", ...(l.files && { files: { ...l.files, gone: true } }) });
    await dropFiles(l);
    await clear(l.id);
  }
  function roomFor(owner: string, bytes: number) {
    const big = sizeProblem(bytes);
    if (big) return fail(big, 413);
    if (all().filter((l) => l.owner === owner).reduce((n, l) => n + held(l), 0) + bytes > MAX_ACCOUNT_BYTES) return fail(`You can store ${megabytes(MAX_ACCOUNT_BYTES)} of video in the Workshop. Remove a Clip to make room.`, 413);
    if (all().reduce((n, l) => n + held(l), 0) + bytes > maxBytes) return fail("The Workshop has no room for more videos right now. YouTube Clips can still be published.", 507);
    return null;
  }

  async function drop(id: string) {
    const l = listings.get(id);
    if (l) await dropFiles(l);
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
    ...(l.files && { files: { bytes: l.files.bytes, stem: Boolean(l.files.types.stem), poster: Boolean(l.files.types.poster) && !l.files.gone } }),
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

    async file(id: string, part: Part, who: Visitor | null): Promise<(FileAt & { type: string }) | null> {
      await ready();
      const l = listings.get(id);
      const type = l?.files && !l.files.gone ? l.files.types[part] : undefined;
      if (!l || !type || !(l.state === "live" || l.owner === who?.id || who?.reviewer)) return null;
      const at = await store.file(`${id}/${part}`);
      return at && { ...at, type };
    },

    /** `size` is what the browser says is coming. `read` isn't called until there's a place for it, and gives null if it was too big or stopped. */
    async upload(who: Visitor, part: Part, size: number, read: () => Promise<Buffer | null>): Promise<Done<{ upload: string }>> {
      if (!videos) return fail(YOUTUBE_ONLY, 403);
      await ready();
      if (!who.persona) return fail("Pick a name for your account before publishing.", 403);
      if (blocked.has(who.id)) return fail("This account can't publish to the Workshop.", 403);
      if (part === "poster" && size > MAX_POSTER_BYTES) return fail("That preview picture is too large.", 413);
      const full = roomFor(who.id, size);
      if (full) return full;
      for (const [owner, s] of staged) if (!arriving.has(owner) && now().getTime() - s.at > HOLD_MS) staged.delete(owner);
      if (arriving.has(who.id)) return fail("You're already uploading a Clip. Wait for it to finish.", 409);
      if (!staged.has(who.id) && new Set([...staged.keys(), ...arriving]).size >= MAX_SENDING) return fail("Other people are uploading videos right now. Try again in a minute.", 503);
      // Nothing may wait between the check above and this, or two uploads could take the same place.
      arriving.add(who.id);
      let bytes: Buffer | null;
      try {
        bytes = await read();
      } finally {
        arriving.delete(who.id);
      }
      if (!bytes) return fail(`The upload stopped, or the file is over ${megabytes(MAX_VIDEO_BYTES)}.`, 413);
      const over = roomFor(who.id, bytes.length);
      if (over) return over;
      const type = sniff(part, bytes);
      if (!type) return fail(part === "video" ? "The Workshop takes MP4, WebM and MOV videos." : part === "stem" ? "The Workshop can't take that kind of music file." : "That preview picture can't be used.", 415);
      const set = staged.get(who.id) ?? { at: 0, parts: new Map() };
      for (const [key, s] of set.parts) if (s.part === part) set.parts.delete(key);
      const upload = randomUUID();
      set.parts.set(upload, { part, bytes, type });
      set.at = now().getTime();
      staged.set(who.id, set);
      return { ok: true, upload };
    },

    publish: (who: Visitor, raw: unknown, language: unknown, uploads?: unknown): Promise<Done<{ listing: Listing }>> =>
      change(async () => {
        if (!who.persona) return fail("Pick a name for your account before publishing.", 403);
        if (blocked.has(who.id)) return fail("This account can't publish to the Workshop.", 403);
        if (!isLanguage(language)) return fail("Choose the language spoken in this Clip.");
        const source = scriptOf(raw as Clip);
        if (!source) return fail("That isn't a Clip.");
        const problem = publishProblem(source);
        if (problem) return fail(problem);
        if (!videos && sourceOf(source) === "file") return fail(YOUTUBE_ONLY, 403);
        const id = randomUUID();
        const sent = (uploads && typeof uploads === "object" ? uploads : {}) as Partial<Record<Part, unknown>>;
        const parts = (["video", "stem", "poster"] as Part[]).flatMap((part) => {
          const s = typeof sent[part] === "string" ? staged.get(who.id)?.parts.get(sent[part] as string) : undefined;
          return s?.part === part && sourceOf(source) === "file" ? [s] : [];
        });
        const video = parts.find((s) => s.part === "video");
        if (sourceOf(source) === "file" && !video) return fail("The video didn't arrive. Try publishing again.");
        const files: StoredFiles | null = video
          ? { bytes: parts.reduce((n, s) => n + s.bytes.length, 0), hash: createHash("sha256").update(video.bytes).digest("hex"), types: Object.fromEntries(parts.map((s) => [s.part, s.type])) }
          : null;
        const full = files && roomFor(who.id, files.bytes);
        if (full) return full;
        const clip: Clip = {
          ...source,
          id: `workshop-${id}`,
          title: tidyName(source.title),
          roles: source.roles.map(({ id, name, color, portrait }) => ({ id, name: tidyName(name), color, ...(files && portrait && { portrait }) })),
          lines: source.lines.map((l) => ({ ...l, text: tidyName(l.text) })),
        };
        if (!scriptOf(clip)) return fail("Give the Clip, its Roles and its lines some words first.");
        if (source.id.length > 100 || Buffer.byteLength(JSON.stringify(clip)) > MAX_LISTING_BYTES) return fail("This script is too long for the Workshop.");
        const twin = all().find((l) => (l.owner === who.id && l.sourceId === source.id) || (files ? l.files?.hash === files.hash && (l.state === "removed" || sameScript(l.clip, clip)) : !l.files && sameScript(l.clip, clip)));
        if (twin) {
          if (twin.state === "removed") return fail("This Clip was taken down from the Workshop, so it can't be published again.", 403);
          return fail(twin.owner === who.id ? "You've already published this Clip." : "Someone has already published this same script.", 409);
        }
        if (all().filter((l) => l.owner === who.id && l.state !== "removed").length >= MAX_PUBLISHED) return fail(`You can have ${MAX_PUBLISHED} Clips in the Workshop. Remove one to publish another.`);
        if (listings.size >= MAX_LISTINGS) return fail("The Workshop is full right now. Try again later.", 503);
        const at = now();
        const hour = (recent.get(who.id) ?? []).filter((t) => at.getTime() - t < 3_600_000);
        if (hour.length >= MAX_PER_HOUR) return fail("You've published a lot this hour. Try again in a while.", 429);
        const row: ListingRow = { id, owner: who.id, sourceId: source.id, clip, language, maker: who.persona, state: "live", cleared: false, publishedAt: at.toISOString(), files };
        try {
          for (const s of parts) await store.putFile(`${id}/${s.part}`, s.bytes, s.type);
          await put(row);
        } catch (err) {
          await dropFiles(row).catch(() => {});
          throw err;
        }
        staged.delete(who.id);
        recent.set(who.id, [...hour, at.getTime()]);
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

    async review(who: Visitor): Promise<Review | null> {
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
        staged.delete(owner);
        if (blocked.delete(owner)) await store.unblock(owner);
      }),
  };
}

/** For tests, and for trying the Workshop on a development server before its tables exist. */
export function createMemoryWorkshopStore(): WorkshopStore {
  const listings = new Map<string, ListingRow>();
  let reports: ReportRow[] = [];
  const blocked = new Map<string, BlockRow>();
  const files = new Map<string, Buffer>();
  return {
    putFile: async (path, bytes) => void files.set(path, bytes),
    file: async (path) => (files.has(path) ? { bytes: files.get(path)! } : null),
    removeFiles: async (paths) => paths.forEach((path) => files.delete(path)),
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
