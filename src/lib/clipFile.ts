import { isValidClip } from "../game/room";
import type { Clip } from "../game/types";
import type { StoredClip } from "./clipLibrary";
import { isYoutubeClipUrl } from "./youtubeClip";

/**
 * A downloaded Clip.
 *
 * From a video file, it is that video with the script (and any music track)
 * added after the end, inside a block players skip. It plays anywhere, nothing
 * is re-encoded, and Mouthful can read the script back out. From YouTube there
 * is no video to give, so it is the script alone, as JSON.
 *
 * The added part: block header, script JSON, music, then a footer holding the
 * three lengths and MAGIC, so it can be found from the end of the file.
 */
const FORMAT = "mouthful-clip";
const MAGIC = "MOUTHFUL";
const FOOTER = 20;
const MAX_SCRIPT = 8 * 1024 * 1024;
/** Marks the block as ours in an MP4. Never change it. */
const UUID = [0x4d, 0x6f, 0x75, 0x74, 0x68, 0x66, 0x75, 0x6c, 0x43, 0x6c, 0x69, 0x70, 0x46, 0x69, 0x6c, 0x65];

const bytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

/** A block of this many bytes that a player for this kind of video steps over. */
async function skippedHeader(video: Blob, length: number): Promise<Uint8Array<ArrayBuffer>> {
  const start = await bytes(video.slice(0, 4));
  const isWebm = start[0] === 0x1a && start[1] === 0x45 && start[2] === 0xdf && start[3] === 0xa3;
  if (isWebm) {
    // An EBML Void element with an 8-byte length.
    const head = new Uint8Array(9);
    head[0] = 0xec;
    new DataView(head.buffer).setBigUint64(1, (BigInt(1) << BigInt(56)) | BigInt(length));
    return head;
  }
  // An MP4 or MOV `uuid` box.
  const head = new Uint8Array(24);
  new DataView(head.buffer).setUint32(0, head.length + length);
  head.set(new TextEncoder().encode("uuid"), 4);
  head.set(UUID, 8);
  return head;
}

export async function packClip({ clip, video, stem }: StoredClip): Promise<Blob> {
  const script = JSON.stringify({ format: FORMAT, version: 1, clip, ...(video && stem ? { stemType: stem.type } : {}) });
  if (!video) return new Blob([script], { type: "application/json" });
  const json = new TextEncoder().encode(script);
  const stemSize = stem?.size ?? 0;
  const head = await skippedHeader(video, json.length + stemSize + FOOTER);
  const footer = new Uint8Array(FOOTER);
  const view = new DataView(footer.buffer);
  view.setUint32(0, json.length);
  view.setUint32(4, stemSize);
  view.setUint32(8, head.length);
  footer.set(new TextEncoder().encode(MAGIC), 12);
  return new Blob([video, head, json, ...(stem ? [stem] : []), footer], { type: video.type || "video/mp4" });
}

/** Read a downloaded Clip. Null when the file is anything else, such as an ordinary video. */
export async function unpackClip(file: Blob): Promise<StoredClip | null> {
  if (file.size > FOOTER) {
    const footer = await bytes(file.slice(file.size - FOOTER));
    if (new TextDecoder().decode(footer.subarray(12)) === MAGIC) {
      const view = new DataView(footer.buffer);
      const [jsonSize, stemSize, headSize] = [view.getUint32(0), view.getUint32(4), view.getUint32(8)];
      const stemAt = file.size - FOOTER - stemSize;
      const jsonAt = stemAt - jsonSize;
      const videoSize = jsonAt - headSize;
      if (videoSize <= 0 || jsonSize > MAX_SCRIPT) return null;
      const found = readScript(await file.slice(jsonAt, stemAt).text());
      if (!found || isYoutubeClipUrl(found.clip.videoUrl)) return null;
      const stem = stemSize ? file.slice(stemAt, stemAt + stemSize, found.stemType) : undefined;
      return {
        clip: { ...found.clip, backing: stem ? { kind: "stem", url: "" } : { kind: "duck" } },
        video: file.slice(0, videoSize, file.type),
        stem,
      };
    }
  }
  if (file.size > MAX_SCRIPT || (await file.slice(0, 1).text()) !== "{") return null;
  const found = readScript(await file.text());
  return found && isYoutubeClipUrl(found.clip.videoUrl) ? { clip: found.clip } : null;
}

/** Clip files get passed around, so only known fields come through, and only if a Room would accept them. */
function readScript(text: string): { clip: Clip; stemType: string } | null {
  try {
    const raw = JSON.parse(text);
    if (raw?.format !== FORMAT || raw.version !== 1) return null;
    const from = raw.clip;
    const clip: Clip = {
      id: "loaded",
      title: String(from.title),
      durationMs: from.durationMs,
      videoUrl: isYoutubeClipUrl(String(from.videoUrl)) ? from.videoUrl : "",
      backing: { kind: "duck" },
      roles: from.roles.map((r: Clip["roles"][number]) => ({
        id: r.id,
        name: r.name,
        color: /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : "#2f9e97",
        ...(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.portrait ?? "") ? { portrait: r.portrait } : {}),
      })),
      lines: from.lines.map((l: Clip["lines"][number]) => ({ id: l.id, roleId: l.roleId, startMs: l.startMs, endMs: l.endMs, text: l.text })),
      roomOnly: true,
      ...(from.sourceStartMs ? { sourceStartMs: from.sourceStartMs } : {}),
    };
    // A saved file Clip has no address until a Room stores it, so check it as if it had one.
    const ok = isValidClip({ ...clip, videoUrl: clip.videoUrl || `/clips/${clip.id}/video.mp4` });
    return ok ? { clip, stemType: typeof raw.stemType === "string" ? raw.stemType : "" } : null;
  } catch {
    return null;
  }
}

export function clipFileName({ clip, video }: StoredClip): string {
  const title = clip.title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim() || "Clip";
  if (!video) return `${title} - Mouthful Clip.json`;
  const type = video.type.split(";")[0];
  return `${title} - Mouthful Clip.${{ "video/webm": "webm", "video/quicktime": "mov" }[type] ?? "mp4"}`;
}

export async function downloadClip(entry: StoredClip): Promise<void> {
  const url = URL.createObjectURL(await packClip(entry));
  const a = document.createElement("a");
  a.href = url;
  a.download = clipFileName(entry);
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function fileSize(size: number): string {
  return size < 1_000_000 ? `${Math.max(1, Math.round(size / 1000))} KB` : `${Math.round(size / 1_000_000)} MB`;
}
