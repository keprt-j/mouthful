import type { Clip } from "@/game/types";
import { accountFetch, accountReady } from "./account";
import { unpackClip } from "./clipFile";
import { myClips } from "./myClips";
import { youtubeProblem } from "./youtubeClip";

export const LANGUAGES = [
  { id: "en", name: "English" },
  { id: "es", name: "Spanish" },
  { id: "fr", name: "French" },
  { id: "de", name: "German" },
  { id: "it", name: "Italian" },
  { id: "pt", name: "Portuguese" },
  { id: "ja", name: "Japanese" },
  { id: "ko", name: "Korean" },
  { id: "zh", name: "Chinese" },
  { id: "other", name: "Other" },
] as const;

export const AGE_RATINGS = [
  { id: "all", name: "Everyone" },
  { id: "16+", name: "16+" },
  { id: "18+", name: "18+" },
] as const;

export const REPORT_REASONS = [
  { id: "age", name: "Wrong age rating" },
  { id: "language", name: "Wrong language" },
  { id: "person", name: "Harassment or a real person" },
  { id: "voice", name: "This uses my voice" },
  { id: "other", name: "Something else" },
] as const;

export interface WorkshopListing {
  id: string;
  owner: string;
  ownerName: string;
  clip: Clip;
  kind: "youtube" | "file";
  language: string;
  ageRating: "all" | "16+" | "18+";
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

export interface WorkshopPack {
  id: string;
  owner: string;
  ownerName: string;
  title: string;
  listingIds: string[];
  language: string;
  ageRating: "all" | "16+" | "18+";
  hidden: boolean;
  publishedAt: string;
  updatedAt: string;
  listings?: WorkshopListing[];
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
}

const VISITOR = "mouthful-visitor";

export function visitorKey(): string {
  let key = localStorage.getItem(VISITOR);
  if (!key) {
    key = crypto.randomUUID();
    localStorage.setItem(VISITOR, key);
  }
  return key;
}

async function workshopFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const who = await accountReady();
  if (who.state === "in") return accountFetch<T>(path, init);
  const res = await fetch(path, {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json", "x-visitor": visitorKey() },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "The Workshop can't be reached right now. Try again in a moment.");
  return body as T;
}

export async function browseWorkshop(query: BrowseQuery = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "" || value === false) continue;
    params.set(key, value === true ? "1" : String(value));
  }
  const suffix = params.size ? `?${params}` : "";
  return workshopFetch<{ listings: WorkshopListing[]; packs: WorkshopPack[] }>(`/api/workshop${suffix}`);
}

export const openListing = (id: string) => workshopFetch<WorkshopListing>(`/api/workshop/${id}`);
export const openPack = (id: string) => workshopFetch<WorkshopPack>(`/api/workshop/packs/${id}`);
export const myPublished = () => accountFetch<{ listings: WorkshopListing[] }>("/api/workshop/mine");

export const publishClip = (body: unknown) => accountFetch<{ ok: true; listing: WorkshopListing }>("/api/workshop/publish", { method: "POST", body });
export const unpublishClip = (id: string) => accountFetch(`/api/workshop/${id}`, { method: "DELETE" });
export const publishPack = (body: unknown) => accountFetch<{ ok: true; pack: WorkshopPack }>("/api/workshop/packs", { method: "POST", body });
export const unpublishPack = (id: string) => accountFetch(`/api/workshop/packs/${id}`, { method: "DELETE" });

export const reportListing = (id: string, reason: string) =>
  workshopFetch(`/api/workshop/${id}/report`, { method: "POST", body: { reason, visitor: visitorKey() } });

export const upvoteListing = (id: string) =>
  workshopFetch<{ ok: true; upvotes: number; voted: boolean }>(`/api/workshop/${id}/upvote`, { method: "POST", body: { visitor: visitorKey() } });

const newMineId = () => `mine-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Copy a Workshop Clip into My Clips. A YouTube Clip is ready to play. A Video file Clip is fetched from the maker's link. */
export async function addToMyClips(listing: WorkshopListing): Promise<void> {
  if (listing.kind === "youtube") {
    const problem = await youtubeProblem(listing.clip.videoUrl);
    if (problem) throw new Error(problem);
    const clip: Clip = { ...listing.clip, id: newMineId(), roomOnly: true, ageRating: listing.ageRating };
    await (await myClips()).save({ clip });
    return;
  }
  if (!listing.fileUrl) throw new Error("This Clip has no file to download.");
  let file: Blob;
  try {
    const res = await fetch(listing.fileUrl);
    if (!res.ok) throw new Error("download");
    file = await res.blob();
  } catch {
    throw new Error("Couldn't download that Clip file. Open the maker's link, then add the downloaded Clip in My Clips.");
  }
  const unpacked = await unpackClip(file);
  if (!unpacked) throw new Error("That link isn't a Mouthful Clip file. Download it, then add it in My Clips.");
  await (await myClips()).save({ ...unpacked, clip: { ...unpacked.clip, id: newMineId(), roomOnly: true } });
}

export const languageName = (id: string) => LANGUAGES.find((item) => item.id === id)?.name ?? id;
