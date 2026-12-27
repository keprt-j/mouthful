import type { Clip } from "@/game/types";
import type { StoredClip } from "./clipLibrary";
import { isYoutubeClipUrl } from "./youtubeClip";

export type UploadProgress = (label: string, done: number) => void;

/** XMLHttpRequest, because fetch cannot say how much has been sent. */
function uploadPart(
  code: string,
  playerId: string,
  playerKey: string,
  clipId: string,
  part: "video" | "stem",
  blob: Blob,
  onProgress?: UploadProgress,
): Promise<string> {
  const failed = "Couldn't send this Clip to the Room.";
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/rooms/${code}/clips?player=${encodeURIComponent(playerId)}&clip=${encodeURIComponent(clipId)}&part=${part}`);
    xhr.setRequestHeader("content-type", blob.type || "application/octet-stream");
    xhr.setRequestHeader("x-player-key", playerKey);
    const label = part === "video" ? "Sending video" : "Sending music";
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(label, e.loaded / e.total);
    xhr.onerror = () => reject(new Error(failed));
    xhr.onload = () => {
      let body: { url?: string; error?: string } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // Not JSON, so the message below covers it.
      }
      if (xhr.status < 300 && body.url) resolve(body.url);
      else reject(new Error(body.error || failed));
    };
    xhr.send(blob);
  });
}

/** Upload file bytes onto this Room, then return the Clip the Room can store. YouTube Clips skip the upload. */
export async function clipForRoom(
  code: string,
  playerId: string,
  playerKey: string,
  entry: StoredClip,
  onProgress?: UploadProgress,
): Promise<Clip> {
  if (isYoutubeClipUrl(entry.clip.videoUrl) || !entry.video) {
    return { ...entry.clip, roomOnly: true, backing: { kind: "duck" } };
  }
  const videoUrl = await uploadPart(code, playerId, playerKey, entry.clip.id, "video", entry.video, onProgress);
  if (!entry.stem) {
    return { ...entry.clip, videoUrl, backing: { kind: "duck" }, roomOnly: true };
  }
  const stemUrl = await uploadPart(code, playerId, playerKey, entry.clip.id, "stem", entry.stem, onProgress);
  return { ...entry.clip, videoUrl, backing: { kind: "stem", url: stemUrl }, roomOnly: true };
}
