/** What the contact form and server agree on. */
export const TOPICS = {
  takedown: "Take something down",
  privacy: "My voice or my data",
  other: "Something else",
} as const;
export type Topic = keyof typeof TOPICS;

export const MIN_MESSAGE = 10;
export const MAX_MESSAGE = 2000;
export const MAX_EMAIL = 200;

export const isTopic = (t: unknown): t is Topic => typeof t === "string" && Object.hasOwn(TOPICS, t);
/** Only catches slips. Whether it reaches anyone can't be known from here. */
export const looksLikeEmail = (e: string) => e.length <= MAX_EMAIL && /^[^\s@<>"',;:?&%]+@[^\s@<>"',;:?&%]+\.[^\s@<>"',;:?&%]+$/.test(e);

export interface Message {
  id: string;
  topic: Topic;
  message: string;
  /** Empty when they don't want an answer. */
  email: string;
  /** The Workshop Clip it's about. */
  listing: string | null;
  at: string;
}
