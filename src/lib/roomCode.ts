export const ROOM_CODE_LENGTH = 4;

/**
 * Accept whatever someone pastes or types and pull the Room Code out of it:
 * a full join link, lower case, spaces, dashes, or stray punctuation.
 */
export function cleanRoomCode(input: string): string {
  const link = /\/(?:play|screen)\/([A-Za-z]{4})(?![A-Za-z])/.exec(input);
  const raw = link ? link[1] : input;
  return raw.replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, ROOM_CODE_LENGTH);
}

export function isRoomCode(code: string): boolean {
  return /^[A-Z]{4}$/.test(code);
}

/** Break a long key into groups of four so it can be read aloud. */
export function chunk(text: string, size = 4): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  return out;
}

/** 83500 -> "1:23" */
export function clockTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
