import type { Grip, Span } from "./timelineMath";

/**
 * A stretch of the source video that stays in the Clip. Pieces are in source
 * time, in order, and never overlap. Played one after another they make the
 * sequence, which is what the timeline shows and what everyone will watch.
 */
export interface Piece extends Span {
  id: string;
}

export const MIN_PIECE_MS = 200;
const MIN_SHOWN_LINE_MS = 80;

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

export function sequenceLength(pieces: Span[]): number {
  return pieces.reduce((sum, p) => sum + p.endMs - p.startMs, 0);
}

/** Where a moment of the source video lands in the sequence. A removed moment lands on its cut. */
export function toSequence(pieces: Span[], sourceMs: number): number {
  let at = 0;
  for (const p of pieces) {
    if (sourceMs < p.startMs) return at;
    if (sourceMs <= p.endMs) return at + sourceMs - p.startMs;
    at += p.endMs - p.startMs;
  }
  return at;
}

/** The source moment shown at a point in the sequence. On a cut, a start belongs to the next piece and an end to the one before. */
export function toSource(pieces: Span[], sequenceMs: number, edge: "start" | "end" = "start"): number {
  let left = Math.max(0, sequenceMs);
  for (const [i, p] of pieces.entries()) {
    const length = p.endMs - p.startMs;
    const last = i === pieces.length - 1;
    if (left < length || (left === length && (edge === "end" || last))) return p.startMs + left;
    if (last) return p.endMs;
    left -= length;
  }
  return 0;
}

export function pieceAt(pieces: Piece[], sequenceMs: number): Piece | undefined {
  const source = toSource(pieces, sequenceMs);
  return pieces.find((p) => source >= p.startMs && source < p.endMs) ?? pieces.at(-1);
}

/** Cut the piece under a point in two. Null when the point is too close to an existing edge. */
export function splitAt(pieces: Piece[], sequenceMs: number, newId: string): Piece[] | null {
  const hit = pieceAt(pieces, sequenceMs);
  if (!hit) return null;
  const at = Math.round(toSource(pieces, sequenceMs));
  if (at - hit.startMs < MIN_PIECE_MS || hit.endMs - at < MIN_PIECE_MS) return null;
  return pieces.flatMap((p) => (p.id === hit.id ? [{ ...p, endMs: at }, { id: newId, startMs: at, endMs: p.endMs }] : [p]));
}

/** Move one edge of a piece. It can grow back over removed footage, but not into its neighbour. */
export function trimPiece(pieces: Piece[], id: string, edge: "start" | "end", deltaMs: number, sourceLengthMs: number): Piece[] {
  const i = pieces.findIndex((p) => p.id === id);
  if (i < 0) return pieces;
  const p = pieces[i];
  const next =
    edge === "start"
      ? { ...p, startMs: Math.round(clamp(p.startMs + deltaMs, pieces[i - 1]?.endMs ?? 0, p.endMs - MIN_PIECE_MS)) }
      : { ...p, endMs: Math.round(clamp(p.endMs + deltaMs, p.startMs + MIN_PIECE_MS, pieces[i + 1]?.startMs ?? sourceLengthMs)) };
  return pieces.map((x) => (x.id === id ? next : x));
}

/** Merge pieces that touch, so a cut with nothing removed costs nothing. */
export function joined(pieces: Span[]): Span[] {
  const out: Span[] = [];
  for (const { startMs, endMs } of pieces) {
    const last = out.at(-1);
    if (last && last.endMs === startMs) last.endMs = endMs;
    else out.push({ startMs, endMs });
  }
  return out;
}

/** The parts of a source span that survive the cuts, and where each one starts in the sequence. */
export function keptParts(span: Span, pieces: Span[]): (Span & { atMs: number })[] {
  const out: (Span & { atMs: number })[] = [];
  let at = 0;
  for (const p of pieces) {
    const startMs = Math.max(span.startMs, p.startMs);
    const endMs = Math.min(span.endMs, p.endMs);
    if (endMs > startMs) out.push({ startMs, endMs, atMs: at + startMs - p.startMs });
    at += p.endMs - p.startMs;
  }
  return out;
}

/** Lines moved into sequence time. Lines whose footage is gone are left out. */
export function linesInSequence<T extends Span>(lines: T[], pieces: Span[]): T[] {
  return lines
    .map((l) => ({ ...l, startMs: Math.round(toSequence(pieces, l.startMs)), endMs: Math.round(toSequence(pieces, l.endMs)) }))
    .filter((l) => l.endMs - l.startMs >= MIN_SHOWN_LINE_MS)
    .sort((a, b) => a.startMs - b.startMs);
}

/** Pull a drag onto the nearest target. Says which target it caught, if any. */
export function snapDelta(span: Span, grip: Grip, deltaMs: number, targets: number[], withinMs: number): { deltaMs: number; at: number | null } {
  const edges = grip === "start" ? [span.startMs] : grip === "end" ? [span.endMs] : [span.startMs, span.endMs];
  let best = { deltaMs, at: null as number | null };
  let gap = withinMs;
  for (const edge of edges) {
    for (const target of targets) {
      const off = target - (edge + deltaMs);
      if (Math.abs(off) <= gap) {
        gap = Math.abs(off);
        best = { deltaMs: deltaMs + off, at: target };
      }
    }
  }
  return best;
}
