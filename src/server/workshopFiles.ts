import type { Part } from "../lib/workshop";

/** What a file really is, read from its first bytes. The type a browser claims can't be trusted. */
export function sniff(part: Part, b: Buffer): string | null {
  if (b.length < 12) return null;
  const at = (i: number, s: string) => b.toString("latin1", i, i + s.length) === s;
  if (part === "poster") {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
    if (at(0, "RIFF") && at(8, "WEBP")) return "image/webp";
    return null;
  }
  const kind = part === "video" ? "video" : "audio";
  if (at(4, "ftyp")) return part === "video" && at(8, "qt") ? "video/quicktime" : `${kind}/mp4`;
  if (b.readUInt32BE(0) === 0x1a45dfa3) return `${kind}/webm`;
  if (at(0, "OggS")) return `${kind}/ogg`;
  if (part === "video") return null;
  if (at(0, "RIFF") && at(8, "WAVE")) return "audio/wav";
  if (at(0, "fLaC")) return "audio/flac";
  if (at(0, "ID3")) return "audio/mpeg";
  if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return "audio/aac";
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return "audio/mpeg";
  return null;
}
