/** Video file Clips in the Workshop. The video never comes here: its maker keeps the file, and we keep its fingerprint. */
import type { Clip } from "@/game/types";
import { accountFetch } from "./account";
import { packClip, unpackClip } from "./clipFile";
import type { StoredClip } from "./clipLibrary";
import { copyOf, MAX_STILL_BYTES, MAX_VIDEO_BYTES, megabytes, publishProblem, type Listing } from "./workshop";
import { isYoutubeClipUrl } from "./youtubeClip";

/** A video that's on another device has no file to give. */
export const canPublish = ({ clip, video }: StoredClip) => !clip.workshopId && (isYoutubeClipUrl(clip.videoUrl) || Boolean(video));

/** Why this Clip can't go in the Workshop, or null. */
export function entryProblem({ clip, video, stem }: StoredClip): string | null {
  const big = Math.max(video?.size ?? 0, stem?.size ?? 0);
  if (big > MAX_VIDEO_BYTES) return `This Clip's video is ${megabytes(big)}. Rooms take up to ${megabytes(MAX_VIDEO_BYTES)}, so trim it shorter first.`;
  return publishProblem(clip);
}

export async function fingerprint(file: Blob): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error("This browser can't check Clip files here. Open Mouthful at its https address.");
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
  return [...hash].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A small picture from the video for the Workshop's grid. Null when the browser can't draw one. */
function stillFrom(video: Blob, atMs: number): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(video);
    const v = document.createElement("video");
    const done = (still: string | null) => {
      window.clearTimeout(timer);
      v.onerror = null;
      v.removeAttribute("src");
      v.load();
      URL.revokeObjectURL(url);
      resolve(still && still.length < MAX_STILL_BYTES * 1.3 ? still : null);
    };
    const timer = window.setTimeout(() => done(null), 6000);
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.onerror = () => done(null);
    v.onloadedmetadata = () => (v.currentTime = Math.min(atMs / 1000 + 0.5, (v.duration || 1) / 2));
    v.onseeked = () => {
      if (!v.videoWidth) return done(null);
      const c = document.createElement("canvas");
      c.width = 480;
      c.height = Math.round((480 * v.videoHeight) / v.videoWidth);
      c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
      done(c.toDataURL("image/jpeg", 0.7));
    };
    v.src = url;
  });
}

/** The file a maker downloads is made the same way every time, so its fingerprint can be worked out here again. */
export async function publishClip(entry: StoredClip, language: string, url: string): Promise<Listing> {
  const { clip, video } = entry;
  // Portraits travel inside the file, so the listing doesn't need them.
  const sent: Clip = { ...clip, roles: clip.roles.map(({ portrait: _p, ...role }) => role), ...(video && { videoUrl: "" }) };
  let extra = {};
  if (video) {
    const file = await packClip(entry);
    extra = { file: { url, bytes: file.size, hash: await fingerprint(file) }, still: await stillFrom(video, clip.lines[0]?.startMs ?? 0) };
  }
  return (await accountFetch<{ listing: Listing }>("/api/workshop", { method: "POST", body: { clip: sent, language, ...extra } })).listing;
}

/** The player's own copy, once the file they opened proves to be the published one. Throws what to tell them. */
export async function openPublished(listing: Listing, file: Blob): Promise<StoredClip> {
  const wanted = listing.file;
  if (!wanted) throw new Error("This Clip has no file.");
  const found = file.size === wanted.bytes && (await fingerprint(file)) === wanted.hash ? await unpackClip(file) : null;
  if (!found?.video) throw new Error(`That isn't the file ${listing.maker.name} published. Check you picked the right one. If you did, it was changed after it was published.`);
  const copy = copyOf(listing);
  const portraits = new Map(found.clip.roles.map((r) => [r.id, r.portrait]));
  const roles = copy.roles.map((r) => ({ ...r, ...(portraits.get(r.id) && { portrait: portraits.get(r.id) }) }));
  return { clip: { ...copy, roles, backing: found.clip.backing }, video: found.video, stem: found.stem };
}
