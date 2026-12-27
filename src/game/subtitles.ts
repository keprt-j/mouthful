import type { Line, Role } from "./types";

export interface Cue {
  startMs: number;
  endMs: number;
  speaker: string | null;
  text: string;
}

const TIME = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3})/;
const KARAOKE = /<\d{2}:\d{2}:\d{2}[.,]\d{3}>|<c[\s>]/;
const FLASH_MS = 200;

function parseTime(raw: string): number | null {
  const m = TIME.exec(raw.trim());
  if (!m) return null;
  const [, h, min, s, ms] = m;
  return ((Number(h ?? 0) * 60 + Number(min)) * 60 + Number(s)) * 1000 + Number(ms);
}

function cueText(payload: string[]): string {
  const joined = payload.join("\n");
  const raw = KARAOKE.test(joined) ? [...payload].reverse().find((row) => row.trim()) ?? "" : payload.join(" ");
  return raw.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

/** Parse SRT or WebVTT. `<v Name>` voice tags and a leading "Name:" both set the speaker. */
export function parseSubtitles(input: string): Cue[] {
  const blocks = input.replace(/^\uFEFF/, "").replace(/\r/g, "").split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const rows = block.split("\n").filter((r) => r.trim() !== "");
    const timeRow = rows.findIndex((r) => r.includes("-->"));
    if (timeRow === -1) continue;
    const [from, to] = rows[timeRow].split("-->");
    const startMs = parseTime(from);
    const endMs = parseTime(to.trim().split(/\s+/)[0] ?? to);
    if (startMs === null || endMs === null || endMs - startMs < FLASH_MS) continue;

    const payload = rows.slice(timeRow + 1);
    let text = cueText(payload);
    let speaker: string | null = null;
    const voice = /^<v(?:\.[^\s>]+)*\s+([^>]+)>/.exec(payload.join(" "));
    if (voice) {
      speaker = voice[1].trim();
    } else {
      const named = /^([A-Z][\w .'-]{0,30}):\s+/.exec(text);
      if (named) speaker = named[1].trim();
    }
    text = text.replace(/^[A-Z][\w .'-]{0,30}:\s+/, "").trim();
    if (text) cues.push({ startMs, endMs, speaker, text });
  }
  const sorted = cues.sort((a, b) => a.startMs - b.startMs);
  const peeled: Cue[] = [];
  for (const cue of sorted) {
    const prev = peeled[peeled.length - 1];
    if (prev && cue.text.startsWith(prev.text)) {
      const rest = cue.text.slice(prev.text.length).trim();
      if (rest) peeled.push({ ...cue, text: rest });
    } else {
      peeled.push(cue);
    }
  }
  return peeled;
}

const COLORS = ["#f59e0b", "#38bdf8", "#f472b6", "#a3e635", "#c084fc", "#fb7185", "#2dd4bf", "#facc15"];

/** Turn cues into Roles and Lines. Cues without a speaker share one Role. */
export function cuesToClipParts(cues: Cue[]): { roles: Role[]; lines: Line[] } {
  const names: string[] = [];
  for (const cue of cues) {
    const name = cue.speaker ?? "Speaker";
    if (!names.includes(name)) names.push(name);
  }
  const roles = names.slice(0, 8).map((name, i) => ({ id: `r${i + 1}`, name, color: COLORS[i] }));
  const roleId = (speaker: string | null) => {
    const i = Math.min(names.indexOf(speaker ?? "Speaker"), 7);
    return roles[i].id;
  };
  const lines = cues.map((cue, i) => ({
    id: `l${i + 1}`,
    roleId: roleId(cue.speaker),
    startMs: cue.startMs,
    endMs: cue.endMs,
    text: cue.text,
  }));
  return { roles, lines };
}
