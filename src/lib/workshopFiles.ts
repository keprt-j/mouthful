import type { Clip } from "@/game/types";
import { accountFetch, accountToken } from "./account";
import type { StoredClip } from "./clipLibrary";
import { copyOf, fileUrl, MAX_POSTER_BYTES, type Listing, type Part } from "./workshop";

type Report = (label: string, done: number) => void;

export const entryBytes = ({ video, stem }: StoredClip) => (video?.size ?? 0) + (stem?.size ?? 0);
export const posterOf = (l: Listing) => (l.files?.poster && l.state === "live" ? fileUrl(l.id, "poster") : undefined);

/** A still from the video for the Workshop's grid. Null when the browser can't draw one. */
function posterFrom(video: Blob, atMs: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(video);
    const v = document.createElement("video");
    const done = (b: Blob | null) => {
      window.clearTimeout(timer);
      v.removeAttribute("src");
      v.load();
      URL.revokeObjectURL(url);
      resolve(b && b.size <= MAX_POSTER_BYTES ? b : null);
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
      c.width = 640;
      c.height = Math.round((640 * v.videoHeight) / v.videoWidth);
      c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
      c.toBlob(done, "image/jpeg", 0.8);
    };
    v.src = url;
  });
}

async function send(part: Part, blob: Blob, onProgress?: (done: number) => void): Promise<string> {
  const token = await accountToken();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/workshop/uploads/${part}`);
    xhr.setRequestHeader("authorization", `Bearer ${token}`);
    xhr.setRequestHeader("content-type", "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onerror = () => reject(new Error("The upload stopped. Check your connection and try again."));
    xhr.onload = () => {
      let body: { upload?: string; error?: string } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // The message below covers it.
      }
      if (xhr.status < 300 && body.upload) resolve(body.upload);
      else reject(new Error(body.error || "Couldn't upload this Clip. Try again."));
    };
    xhr.send(blob);
  });
}

export async function publishClip({ clip, video, stem }: StoredClip, language: string, report: Report): Promise<Listing> {
  const uploads: Partial<Record<Part, string>> = {};
  if (video) {
    report("Sending video", 0);
    const poster = await posterFrom(video, clip.lines[0]?.startMs ?? 0);
    uploads.video = await send("video", video, (d) => report("Sending video", d));
    if (stem) uploads.stem = await send("stem", stem, (d) => report("Sending music", d));
    if (poster) uploads.poster = await send("poster", poster).catch(() => undefined);
    report("Saving", 1);
  }
  const sent: Clip = { ...clip, videoUrl: video ? "" : clip.videoUrl };
  return (await accountFetch<{ listing: Listing }>("/api/workshop", { method: "POST", body: { clip: sent, language, uploads } })).listing;
}

async function fetchFile(id: string, part: Part, onBytes?: (n: number) => void): Promise<Blob> {
  const res = await fetch(fileUrl(id, part));
  if (!res.ok || !res.body) throw new Error("Couldn't download this Clip's video. Try again.");
  const reader = res.body.getReader();
  const chunks: BlobPart[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value as BlobPart);
    onBytes?.(value.length);
  }
  return new Blob(chunks, { type: res.headers.get("content-type") ?? "" });
}

/** The player's own copy, with its video when it has one. */
export async function fetchCopy(l: Listing, report: Report): Promise<StoredClip> {
  const clip = copyOf(l);
  if (!l.files) return { clip };
  let got = 0;
  const total = l.files.bytes;
  const tick = (n: number) => report("Downloading", Math.min(1, (got += n) / total));
  report("Downloading", 0);
  const video = await fetchFile(l.id, "video", tick);
  const stem = l.files.stem ? await fetchFile(l.id, "stem", tick) : undefined;
  return { clip: stem ? { ...clip, backing: { kind: "stem", url: "" } } : clip, video, stem };
}
