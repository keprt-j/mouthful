/** Canonical Clip URL: `youtube:` plus the 11-character video id. */
export const YOUTUBE_CLIP = /^youtube:([A-Za-z0-9_-]{11})$/;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** YouTube Clips have no file to send, so they can be longer than a Room-only file. */
export const MAX_LINK_CLIP_MS = 10 * 60 * 1000;

export function youtubeClipUrl(videoId: string): string {
  return `youtube:${videoId}`;
}

export function youtubeVideoId(url: string): string | null {
  return YOUTUBE_CLIP.exec(url)?.[1] ?? null;
}

export function isYoutubeClipUrl(url: string): boolean {
  return youtubeVideoId(url) !== null;
}

/** The Clip's video on YouTube, from where the Clip starts. */
export const youtubeWatchUrl = (videoUrl: string, sourceStartMs = 0) => `https://www.youtube.com/watch?v=${youtubeVideoId(videoUrl)}&t=${Math.floor(sourceStartMs / 1000)}s`;

/** Clip-local ms from YouTube's getCurrentTime (seconds) and the Clip's sourceStartMs. */
export function youtubeClipMs(playerSeconds: number, sourceStartMs = 0): number {
  return Math.max(0, Math.round(playerSeconds * 1000 - sourceStartMs));
}

/**
 * Turn a pasted watch, share, Shorts, or embed URL into `youtube:ID`.
 * Bare 11-character ids are accepted. Anything else is rejected.
 */
export function parseYoutubeInput(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  if (VIDEO_ID.test(raw)) return youtubeClipUrl(raw);
  const already = youtubeVideoId(raw);
  if (already) return youtubeClipUrl(already);

  let parsed: URL;
  try {
    parsed = new URL(raw.includes("://") ? raw : `https://${raw}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, "").replace(/^m\./, "");
  let id: string | null = null;
  if (host === "youtu.be") {
    id = parsed.pathname.split("/").filter(Boolean)[0] ?? null;
  } else if (host === "youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
    id = parsed.searchParams.get("v");
    if (!id) {
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live" || parts[0] === "v") {
        id = parts[1] ?? null;
      }
    }
  }
  if (id) id = id.replace(/[^A-Za-z0-9_-].*$/, "");
  if (!id || !VIDEO_ID.test(id)) return null;
  return youtubeClipUrl(id);
}

const asked = new Map<string, Promise<string | null>>();

/**
 * Ask YouTube whether a saved Clip's video can still play here. Null means yes,
 * or that YouTube couldn't be asked, since being offline isn't the video's fault.
 */
export function youtubeProblem(videoUrl: string): Promise<string | null> {
  const id = youtubeVideoId(videoUrl);
  if (!id) return Promise.resolve(null);
  let answer = asked.get(id);
  if (!answer) {
    answer = fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`)
      .then((r) => problemFor(r.status))
      .catch(() => {
        asked.delete(id);
        return null;
      });
    asked.set(id, answer);
  }
  return answer;
}

export function problemFor(status: number): string | null {
  if (status === 404 || status === 400) return "This video is no longer on YouTube. Your script is still saved.";
  if (status === 401 || status === 403) return "This video is private, or its owner stopped it playing outside YouTube. Your script is still saved.";
  return null;
}
