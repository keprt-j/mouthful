/** What the Workshop's pages and server agree on. */
import type { Clip } from "../game/types";
import type { Persona } from "./accountName";
import type { Message } from "./contact";

export const LANGUAGES: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  pt: "Portuguese",
  it: "Italian",
  nl: "Dutch",
  pl: "Polish",
  ru: "Russian",
  uk: "Ukrainian",
  tr: "Turkish",
  ar: "Arabic",
  hi: "Hindi",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese",
  id: "Indonesian",
  vi: "Vietnamese",
  th: "Thai",
  sv: "Swedish",
  other: "Other",
};

export const REPORT_REASONS = {
  hateful: "Hateful or harassing",
  sexual: "Sexual content",
  violent: "Graphic violence",
  copied: "Copied from someone else",
  broken: "The video or download doesn't work",
  spam: "Spam",
  other: "Something else",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

export const MAX_PUBLISHED = 30;
export const MAX_LINE = 300;
export const MAX_ROLE_NAME = 40;
export const MAX_NOTE = 300;
/** This many different people reporting a Clip hides it until it's reviewed. */
export const HIDE_AFTER = 3;
export const PAGE_SIZE = 24;
const MB = 1024 * 1024;
/** A Room takes videos up to this size, so a bigger Clip couldn't be played. */
export const MAX_VIDEO_BYTES = 40 * MB;
/** The video, a music track, and the Script. */
export const MAX_FILE_BYTES = 2 * MAX_VIDEO_BYTES + 8 * MB;
export const MAX_STILL_BYTES = 40 * 1024;
export const megabytes = (n: number) => `${Math.max(1, Math.round(n / MB))} MB`;

export type Source = "youtube" | "file";
export const sourceOf = (clip: Clip): Source => (clip.videoUrl.startsWith("youtube:") ? "youtube" : "file");
/** A fingerprint of the whole Clip file, so a changed one can be told apart. */
export const isFingerprint = (h: unknown): h is string => typeof h === "string" && /^[0-9a-f]{64}$/.test(h);

export const isLanguage = (l: unknown): l is string => typeof l === "string" && Object.hasOwn(LANGUAGES, l);
export const isReason = (r: unknown): r is ReportReason => typeof r === "string" && Object.hasOwn(REPORT_REASONS, r);
export const isListingId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

export type ListingState = "live" | "hidden" | "removed";

/** A published Clip as anyone browsing sees it. */
export interface Listing {
  id: string;
  clip: Clip;
  language: string;
  maker: Persona;
  publishedAt: string;
  /** Only its maker and reviewers see anything but "live". */
  state: ListingState;
  mine?: boolean;
  /** For a Video file Clip: where its maker keeps the file. */
  file?: { url: string; bytes: number; hash: string };
  /** For a Video file Clip: its picture. */
  still?: string;
}

export interface ListingPage {
  listings: Listing[];
  total: number;
  /** Languages somebody has published in. */
  languages: string[];
  /** Published Clips are only held in memory on this development server. */
  trial?: boolean;
}

export interface MyWorkshop {
  listings: (Listing & { sourceId: string })[];
  reviewer: boolean;
  blocked: boolean;
  /** For reviewers: how many reports and messages wait. */
  waiting?: number;
}

export interface Reported {
  listing: Listing;
  reports: { reason: ReportReason; note: string; at: string }[];
}

export interface Review {
  reported: Reported[];
  blocked: { id: string; name: string }[];
  messages: Message[];
}

/** Why a Clip can't go in the Workshop, or null. */
export function publishProblem(clip: Clip): string | null {
  if (clip.videoUrl.startsWith("/clips/")) return "This Clip is already in the Starter Set.";
  if (clip.workshopId) return "This Clip came from the Workshop, so only its maker can publish it.";
  if (clip.lines.some((l) => l.text.length > MAX_LINE)) return `Lines in the Workshop can be up to ${MAX_LINE} characters. Shorten the longest one first.`;
  if (clip.roles.some((r) => r.name.length > MAX_ROLE_NAME)) return `Role names in the Workshop can be up to ${MAX_ROLE_NAME} characters. Shorten the longest one first.`;
  return null;
}

/** The player's own copy of a published Clip. */
export const copyOf = ({ id, clip }: Listing): Clip => ({ ...clip, id: `workshop-${id}`, workshopId: id });
