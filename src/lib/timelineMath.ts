export interface Span {
  startMs: number;
  endMs: number;
}

export type Grip = "start" | "end" | "body";

export const MIN_LINE_MS = 80;

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

/** Apply a drag to a line on the timeline, keeping it inside the video and never inside out. */
export function dragSpan(span: Span, grip: Grip, deltaMs: number, durationMs: number): Span {
  if (grip === "start") {
    return { startMs: Math.round(clamp(span.startMs + deltaMs, 0, span.endMs - MIN_LINE_MS)), endMs: span.endMs };
  }
  if (grip === "end") {
    return { startMs: span.startMs, endMs: Math.round(clamp(span.endMs + deltaMs, span.startMs + MIN_LINE_MS, durationMs)) };
  }
  const length = span.endMs - span.startMs;
  const startMs = Math.round(clamp(span.startMs + deltaMs, 0, Math.max(0, durationMs - length)));
  return { startMs, endMs: startMs + length };
}
