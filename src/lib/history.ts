/** Undo and redo for one value. */
export interface History<T> {
  past: T[];
  now: T;
  future: T[];
  /** What the last change belonged to, so one drag or one run of typing is one step. */
  key: string | null;
}

const KEEP = 200;

export function startHistory<T>(now: T): History<T> {
  return { past: [], now, future: [], key: null };
}

export function change<T>(h: History<T>, next: T, key: string | null = null): History<T> {
  if (next === h.now) return h;
  if (key !== null && key === h.key) return { ...h, now: next, future: [] };
  return { past: [...h.past, h.now].slice(-KEEP), now: next, future: [], key };
}

export function undo<T>(h: History<T>): History<T> {
  if (!h.past.length) return h;
  return { past: h.past.slice(0, -1), now: h.past.at(-1)!, future: [h.now, ...h.future], key: null };
}

export function redo<T>(h: History<T>): History<T> {
  if (!h.future.length) return h;
  return { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1), key: null };
}
