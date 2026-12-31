/** What an avatar is made of: a few drops of liquid that melt into one shape. */

export interface Drop {
  x: number;
  y: number;
  r: number;
  /** 0 is the main color, 1 the second. */
  tone: 0 | 1;
}

export interface Point {
  x: number;
  y: number;
  tone: 0 | 1;
}

/** An avatar somebody shaped by hand. Every number runs from 0 to 100. */
export interface CustomAvatar {
  /** The three points that pull the shape outward from its middle. */
  points: [Point, Point, Point];
  /** Main and second color, as #rrggbb. */
  colors: [string, string];
  /** How thick the drops are. */
  fullness: number;
  /** How readily the drops melt into each other. */
  blend: number;
}

/** Points stay inside this circle, so the shape never leaves its frame. */
export const REACH = 34;
export const DEFAULT_FULLNESS = 50;
export const DEFAULT_BLEND = 50;

const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));
const tenth = (n: number) => Math.round(n * 10) / 10;

export function holdPoint(x: number, y: number): { x: number; y: number } {
  const dx = x - 50;
  const dy = y - 50;
  const far = Math.hypot(dx, dy);
  // A little slack, so rounding never moves a point that was already held.
  const k = far > REACH + 0.1 ? REACH / far : 1;
  return { x: tenth(50 + dx * k), y: tenth(50 + dy * k) };
}

export const isHex = (c: unknown): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);

/** Accept messy input: with or without #, three digits or six, any case. */
export function readHex(raw: string): string | null {
  const t = raw.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(t)) return `#${t}`;
  if (/^[0-9a-f]{3}$/.test(t)) return `#${[...t].map((c) => c + c).join("")}`;
  return null;
}

const isAmount = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100;

/** A clean copy of a hand-made avatar, or null when it isn't one. */
export function readAvatar(raw: unknown): CustomAvatar | null {
  if (!raw || typeof raw !== "object") return null;
  const { points, colors, fullness, blend } = raw as Record<string, unknown>;
  if (!Array.isArray(points) || points.length !== 3 || !Array.isArray(colors) || colors.length !== 2) return null;
  if (!colors.every(isHex) || !isAmount(fullness) || !isAmount(blend)) return null;
  const clean: Point[] = [];
  for (const p of points as Partial<Point>[]) {
    if (!p || !isAmount(p.x) || !isAmount(p.y) || (p.tone !== 0 && p.tone !== 1)) return null;
    clean.push({ ...holdPoint(p.x, p.y), tone: p.tone });
  }
  return {
    points: clean as CustomAvatar["points"],
    colors: [colors[0].toLowerCase(), colors[1].toLowerCase()],
    fullness: Math.round(fullness),
    blend: Math.round(blend),
  };
}

export const sameAvatar = (a?: CustomAvatar | null, b?: CustomAvatar | null) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function seeded(look: number) {
  let a = look >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same number always gives the same drops: one big one, and three that pull at its edge. */
export function dropsFor(look: number): { drops: Drop[]; swapped: boolean } {
  const next = seeded(look);
  const swapped = !(next() < 0.6);
  const turn = next() * Math.PI * 2;
  const drops: Drop[] = [{ x: 50 + (next() - 0.5) * 8, y: 50 + (next() - 0.5) * 8, r: 21 + next() * 6, tone: 0 }];
  for (let i = 0; i < 3; i++) {
    const angle = turn + ((i + (next() - 0.5) * 0.7) / 3) * Math.PI * 2;
    const reach = 23 + next() * 9;
    drops.push({ x: 50 + Math.cos(angle) * reach, y: 50 + Math.sin(angle) * reach, r: 7 + next() * 8, tone: i === 1 ? 0 : 1 });
  }
  return { drops, swapped };
}

/** The frame each kind of avatar is drawn in, as [start, size] of a square. */
export const SEEDED_FRAME = [13, 74] as const;
export const CUSTOM_FRAME = [0, 100] as const;

/** Where shaping by hand begins: the closest match to the avatar they already have. */
export function fromLook(look: number, lip: string, lamp: string): CustomAvatar {
  const { drops, swapped } = dropsFor(look);
  const [start, size] = SEEDED_FRAME;
  const points = drops.slice(1).map((d) => ({ ...holdPoint(((d.x - start) / size) * 100, ((d.y - start) / size) * 100), tone: d.tone }));
  return { points: points as CustomAvatar["points"], colors: swapped ? [lamp, lip] : [lip, lamp], fullness: DEFAULT_FULLNESS, blend: DEFAULT_BLEND };
}

export const blurFor = (blend: number) => 3.5 + (clamp(blend) / 100) * 6;

/** A body in the middle of the three points, a drop on each point, and a neck joining each one back. */
export function customDrops({ points, fullness }: Pick<CustomAvatar, "points" | "fullness">): Drop[] {
  const f = clamp(fullness) / 100;
  const cx = (points[0].x + points[1].x + points[2].x) / 3;
  const cy = (points[0].y + points[1].y + points[2].y) / 3;
  const body = 13 + f * 13;
  const tip = 8 + f * 9;
  const necks: Drop[] = [];
  const tips: Drop[] = [];
  for (const p of points) {
    const far = Math.hypot(p.x - cx, p.y - cy);
    const neck = Math.max(tip * 0.8, Math.min(body * 0.75, far * 0.32));
    for (const t of [0.4, 0.7]) necks.push({ x: cx + (p.x - cx) * t, y: cy + (p.y - cy) * t, r: neck, tone: t > 0.5 ? p.tone : 0 });
    tips.push({ x: p.x, y: p.y, r: tip, tone: p.tone });
  }
  return [...necks, { x: cx, y: cy, r: body, tone: 0 }, ...tips];
}

/** A square frame that fits these drops, so a hand-made avatar fills its place wherever its points were put. */
export function frameFor(drops: Drop[]): [number, number, number] {
  const left = Math.min(...drops.map((d) => d.x - d.r));
  const right = Math.max(...drops.map((d) => d.x + d.r));
  const top = Math.min(...drops.map((d) => d.y - d.r));
  const bottom = Math.max(...drops.map((d) => d.y + d.r));
  const span = Math.max(right - left, bottom - top) * 1.12;
  return [(left + right - span) / 2, (top + bottom - span) / 2, span];
}

export interface Hsv {
  /** 0 to 360 */
  h: number;
  /** 0 to 1 */
  s: number;
  /** 0 to 1 */
  v: number;
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function toHsv(hex: string): Hsv {
  const [r, g, b] = channels(hex).map((c) => c / 255);
  const max = Math.max(r, g, b);
  const span = max - Math.min(r, g, b);
  const raw = span === 0 ? 0 : max === r ? (g - b) / span : max === g ? 2 + (b - r) / span : 4 + (r - g) / span;
  return { h: (raw * 60 + 360) % 360, s: max === 0 ? 0 : span / max, v: max };
}

export function hsvToRgb({ h, s, v }: Hsv): [number, number, number] {
  const at = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [at(5), at(3), at(1)];
}

export const toHex = (hsv: Hsv) => `#${hsvToRgb(hsv).map((c) => c.toString(16).padStart(2, "0")).join("")}`;

/** True when a color nearly disappears into the app's dark ground. */
export function tooDark(hex: string): boolean {
  const [r, g, b] = channels(hex).map((c) => {
    const x = c / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.06;
}

/** A plain name for a color, for people who can't see it. */
export function colorName(hex: string): string {
  const { h, s, v } = toHsv(hex);
  if (v < 0.18) return "Black";
  if (s < 0.12) return v > 0.85 ? "White" : "Gray";
  const names: [number, string][] = [[15, "Red"], [40, "Orange"], [68, "Yellow"], [160, "Green"], [195, "Teal"], [255, "Blue"], [290, "Purple"], [340, "Pink"], [361, "Red"]];
  return names.find(([end]) => h < end)![1];
}

export function shuffleShape(random = Math.random): Pick<CustomAvatar, "points" | "fullness" | "blend"> {
  const turn = random() * Math.PI * 2;
  const plain = Math.floor(random() * 3);
  const points = [0, 1, 2].map((i) => {
    const angle = turn + ((i + (random() - 0.5) * 0.7) / 3) * Math.PI * 2;
    const reach = 20 + random() * 14;
    return { ...holdPoint(50 + Math.cos(angle) * reach, 50 + Math.sin(angle) * reach), tone: i === plain ? 0 : 1 };
  });
  return { points: points as CustomAvatar["points"], fullness: Math.round(25 + random() * 50), blend: Math.round(30 + random() * 45) };
}

/** Two colors that sit well together: neighbors on the wheel, or a bolder pair across it. */
export function shuffleColors(random = Math.random): CustomAvatar["colors"] {
  const h = random() * 360;
  const gap = (random() < 0.7 ? 30 + random() * 40 : 140 + random() * 60) * (random() < 0.5 ? 1 : -1);
  // Deep blues can come out too dark to see, so lighten those until they show.
  const seen = (c: Hsv): string => {
    const hex = toHex(c);
    return tooDark(hex) && c.s > 0.1 ? seen({ ...c, s: c.s - 0.08, v: 1 }) : hex;
  };
  return [seen({ h, s: 0.65 + random() * 0.25, v: 0.82 + random() * 0.15 }), seen({ h: (h + gap + 360) % 360, s: 0.5 + random() * 0.3, v: 0.9 + random() * 0.1 })];
}
