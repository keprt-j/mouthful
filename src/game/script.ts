import { isValidClip } from "./room";
import type { Clip } from "./types";

const YOUTUBE = /^youtube:[A-Za-z0-9_-]{11}$/;
const LISTING = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const STARTER = /^\/clips\/([A-Za-z0-9._-]+)\/video\.mp4$/;

/**
 * A Clip reduced to its Script, from a source that can't be trusted: a file somebody passed on, or a browser.
 * Only known fields come through, and only if a Room would accept them. A video file has no address of its
 * own, so its `videoUrl` comes back empty. Null when it isn't a Clip.
 */
export function scriptOf(from: Clip, id = from?.id): Clip | null {
  try {
    const url = String(from.videoUrl);
    const starter = STARTER.exec(url)?.[1] === id;
    const clip: Clip = {
      id,
      title: String(from.title),
      durationMs: from.durationMs,
      videoUrl: YOUTUBE.test(url) || starter ? url : "",
      backing: { kind: "duck" },
      roles: from.roles.map((r) => ({
        id: r.id,
        name: r.name,
        color: /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : "#2f9e97",
        ...(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.portrait ?? "") ? { portrait: r.portrait } : {}),
      })),
      lines: from.lines.map((l) => ({ id: l.id, roleId: l.roleId, startMs: l.startMs, endMs: l.endMs, text: l.text })),
      ...(starter ? {} : { roomOnly: true }),
      ...(starter && typeof from.credits === "string" ? { credits: from.credits } : {}),
      ...(from.sourceStartMs ? { sourceStartMs: from.sourceStartMs } : {}),
      ...(typeof from.workshopId === "string" && LISTING.test(from.workshopId) ? { workshopId: from.workshopId } : {}),
    };
    // A video file has no address until a Room stores it, so check it as if it had one.
    return isValidClip({ ...clip, videoUrl: clip.videoUrl || `/clips/${id}/video.mp4` }) ? clip : null;
  } catch {
    return null;
  }
}
