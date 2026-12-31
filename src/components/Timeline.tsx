"use client";

import { IconArrowsHorizontal, IconMagnet, IconZoomIn, IconZoomOut } from "@tabler/icons-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Line, Role } from "@/game/types";
import { sequenceLength, snapDelta, trimPiece, type Piece } from "@/lib/cutMath";
import { PEAKS_PER_SECOND, type Footage } from "@/lib/footage";
import { clockTime } from "@/lib/roomCode";
import { dragSpan, type Grip, type Span } from "@/lib/timelineMath";
import { Face } from "./ui/bits";
import { IconButton } from "./ui/Tip";

const RULER = 28;
const VIDEO = 56;
const SOUND = 44;
const LANE = 38;
const TRACKS_END = RULER + VIDEO + SOUND + 8;
const MAX_PX_PER_SECOND = 240;
const SNAP_PX = 8;
const TAIL_PX = 48;

export type Selection = { kind: "line" | "piece"; id: string } | null;
export interface EditClock {
  /** Sequence time, in ms. */
  now(): number;
  playing(): boolean;
}

type Held = {
  id: string;
  over: number;
  /** While an edge is pulled in, the space it leaves stays open until release, so the edge stays under the finger. */
  gapAt: number;
  gapMs: number;
};

let drags = 0;

/** The cut Clip as tracks: picture, sound, then one lane of lines for each Role. */
export function Timeline({
  pieces,
  sourceMs,
  lines,
  roles,
  activeRole,
  footage,
  clock,
  markStart,
  selected,
  note,
  tools,
  onSeek,
  onSelect,
  onRole,
  onLine,
  onPieces,
  onPeek,
}: {
  pieces: Piece[];
  sourceMs: number;
  /** In sequence time. */
  lines: Line[];
  roles: Role[];
  activeRole: string;
  /** Null for a YouTube Clip, which has no file to read. */
  footage: Footage | null;
  clock: EditClock;
  markStart: number | null;
  selected: Selection;
  /** Written on the picture track when there is no picture to draw. */
  note?: string;
  tools: ReactNode;
  onSeek: (ms: number) => void;
  onSelect: (s: Selection) => void;
  onRole: (id: string) => void;
  onLine: (id: string, span: Span, roleId: string, key: string) => void;
  onPieces: (next: Piece[], key: string) => void;
  /** Show the source frame at an edge being trimmed. Null when the drag ends. */
  onPeek: (sourceMs: number | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const ghost = useRef<HTMLSpanElement>(null);
  const [view, setView] = useState({ left: 0, width: 800, heads: 0 });
  const [scale, setScale] = useState<number | null>(null);
  const [snap, setSnap] = useState(true);
  const [snapLine, setSnapLine] = useState<number | null>(null);
  const [held, setHeld] = useState<Held | null>(null);

  const total = sequenceLength(pieces);
  const fitting = (ms: number) => Math.min(MAX_PX_PER_SECOND, Math.max(0.05, (view.width - TAIL_PX) / Math.max(1, ms / 1000)));
  // Set by the source length, not the cut length, so a cut or trim never rescales the timeline under the pointer.
  const least = fitting(sourceMs);
  const perSecond = Math.max(least, Math.min(MAX_PX_PER_SECOND, scale ?? Math.max(least, 24)));
  const fit = fitting(total);
  const pxPerMs = perSecond / 1000;

  // x of a moment that starts something, and of a moment that ends something. They differ only at an open gap.
  const x = (ms: number) => (ms + (held && ms >= held.gapAt ? held.gapMs : 0)) * pxPerMs;
  const xEnd = (ms: number) => (ms + (held && ms > held.gapAt ? held.gapMs : 0)) * pxPerMs;
  const stripWidth = xEnd(total) + TAIL_PX;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => {
      const heads = strip.current?.offsetLeft ?? 0;
      const next = { left: el.scrollLeft, width: el.clientWidth - heads, heads };
      // Art is drawn a little past the view, so small scrolls need no redraw.
      setView((v) => (Math.abs(v.left - next.left) < 120 && v.width === next.width && v.heads === next.heads ? v : next));
    };
    const observer = new ResizeObserver(read);
    observer.observe(el);
    el.addEventListener("scroll", read, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", read);
    };
  }, []);

  // The playhead moves outside React, so playing never redraws the editor.
  const frame = useRef({ x, held, markStart, pxPerMs });
  frame.current = { x, held, markStart, pxPerMs };
  useEffect(() => {
    let id = 0;
    let last = -1;
    const tick = () => {
      const f = frame.current;
      const now = clock.now();
      const at = f.x(now);
      if (head.current) head.current.style.transform = `translateX(${at}px)`;
      if (ghost.current && f.markStart !== null) {
        ghost.current.style.left = `${f.x(Math.min(f.markStart, now))}px`;
        ghost.current.style.width = `${Math.max(3, Math.abs(now - f.markStart) * f.pxPerMs)}px`;
      }
      const el = box.current;
      if (el && !f.held && Math.abs(now - last) > 1) {
        const width = el.clientWidth - (strip.current?.offsetLeft ?? 0);
        if (at < el.scrollLeft || at > el.scrollLeft + width - 24) el.scrollLeft = Math.max(0, at - 60);
      }
      last = now;
      id = clock.playing() || f.markStart !== null ? requestAnimationFrame(tick) : (window.setTimeout(tick, 120) as unknown as number);
    };
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      window.clearTimeout(id);
    };
  }, [clock]);

  // Zoom around a fixed moment, so what you were looking at stays put.
  const anchor = useRef<{ ms: number; offset: number } | null>(null);
  function zoomTo(next: number, offset?: number) {
    const el = box.current;
    if (!el) return;
    const width = el.clientWidth - view.heads;
    const playhead = clock.now() * pxPerMs - el.scrollLeft;
    const at = offset ?? (playhead >= 0 && playhead <= width ? playhead : width / 2);
    anchor.current = { ms: (el.scrollLeft + at) / pxPerMs, offset: at };
    setScale(Math.max(least, Math.min(MAX_PX_PER_SECOND, next)));
  }
  useLayoutEffect(() => {
    if (!anchor.current || !box.current) return;
    box.current.scrollLeft = anchor.current.ms * pxPerMs - anchor.current.offset;
    anchor.current = null;
  }, [pxPerMs]);

  const zoomRef = useRef({ zoomTo, perSecond, fit });
  zoomRef.current = { zoomTo, perSecond, fit };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const z = zoomRef.current;
      z.zoomTo(z.perSecond * Math.exp(-e.deltaY * 0.006), e.clientX - el.getBoundingClientRect().left - (strip.current?.offsetLeft ?? 0));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const z = zoomRef.current;
      if (e.key === "=" || e.key === "+") z.zoomTo(z.perSecond * 1.5);
      else if (e.key === "-") z.zoomTo(z.perSecond / 1.5);
      else if (e.key === "\\") z.zoomTo(z.fit);
      else if (e.key.toLowerCase() === "s") setSnap((s) => !s);
      else return;
      e.preventDefault();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  /** Follow the pointer until it lets go. Reports time moved, with the scroll counted. */
  function follow(e: React.PointerEvent, onMove: (deltaMs: number, ev: PointerEvent) => void, onDone: () => void) {
    const x0 = e.clientX;
    const scroll0 = box.current?.scrollLeft ?? 0;
    let started = false;
    const move = (ev: PointerEvent) => {
      // A press that only selects must not nudge anything.
      if (!started && Math.hypot(ev.clientX - x0, ev.clientY - e.clientY) < 3) return;
      started = true;
      onMove((ev.clientX - x0 + (box.current?.scrollLeft ?? 0) - scroll0) / pxPerMs, ev);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      setHeld(null);
      setSnapLine(null);
      onDone();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  const edges = () => {
    let at = 0;
    return [0, ...pieces.map((p) => (at += p.endMs - p.startMs))];
  };

  function dragLine(e: React.PointerEvent, line: Line, grip: Grip) {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect({ kind: "line", id: line.id });
    const key = `drag-${++drags}`;
    const others = lines.filter((l) => l.id !== line.id).flatMap((l) => [l.startMs, l.endMs]);
    const targets = [clock.now(), ...edges(), ...others];
    const lane0 = roles.findIndex((r) => r.id === line.roleId);
    follow(
      e,
      (raw, ev) => {
        const pull = snap ? snapDelta(line, grip, raw, targets, SNAP_PX / pxPerMs) : { deltaMs: raw, at: null };
        const next = dragSpan(line, grip, pull.deltaMs, total);
        const moved = grip === "end" ? next.endMs - line.endMs : next.startMs - line.startMs;
        const lane = grip === "body" ? Math.max(0, Math.min(roles.length - 1, lane0 + Math.round((ev.clientY - e.clientY) / LANE))) : lane0;
        // Past the limit it stretches a little instead of stopping dead.
        const over = pull.at === null ? Math.max(-14, Math.min(14, (raw - moved) * pxPerMs * 0.16)) : 0;
        setHeld({ id: line.id, over, gapAt: Infinity, gapMs: 0 });
        setSnapLine(pull.at);
        onLine(line.id, next, roles[lane]?.id ?? line.roleId, key);
      },
      () => {},
    );
  }

  function dragEdge(e: React.PointerEvent, piece: Piece, startAt: number, edge: "start" | "end") {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect({ kind: "piece", id: piece.id });
    const key = `drag-${++drags}`;
    const span = { startMs: startAt, endMs: startAt + piece.endMs - piece.startMs };
    const targets = [clock.now(), ...lines.flatMap((l) => [l.startMs, l.endMs])];
    follow(
      e,
      (raw) => {
        const pull = snap ? snapDelta(span, edge, raw, targets, SNAP_PX / pxPerMs) : { deltaMs: raw, at: null };
        const next = trimPiece(pieces, piece.id, edge, pull.deltaMs, sourceMs);
        const now = next.find((p) => p.id === piece.id)!;
        const cut = edge === "start" ? now.startMs - piece.startMs : piece.endMs - now.endMs;
        setHeld({ id: piece.id, over: 0, gapAt: edge === "start" ? startAt : startAt + now.endMs - now.startMs, gapMs: Math.max(0, cut) });
        onPieces(next, key);
        onPeek(edge === "start" ? now.startMs : now.endMs - 20);
      },
      () => onPeek(null),
    );
  }

  /** Press to move the playhead. A mouse can keep dragging; on touch a sideways swipe scrolls instead. */
  function scrub(e: React.PointerEvent, pick: Selection = null) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const at = (clientX: number) => Math.max(0, Math.min(total, (clientX - (strip.current?.getBoundingClientRect().left ?? 0)) / pxPerMs));
    if (e.pointerType === "mouse") {
      onSelect(pick);
      onSeek(at(e.clientX));
      follow(e, (_, ev) => onSeek(at(ev.clientX)), () => {});
      return;
    }
    let swiped = false;
    follow(e, (_, ev) => (swiped ||= Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 8), () => {
      if (swiped) return;
      onSelect(pick);
      onSeek(at(e.clientX));
    });
    window.addEventListener("pointercancel", () => (swiped = true), { once: true, capture: true });
  }

  function nudgeLine(e: React.KeyboardEvent, line: Line) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    e.stopPropagation();
    const next = dragSpan(line, e.shiftKey ? "end" : "body", e.key === "ArrowLeft" ? -100 : 100, total);
    onLine(line.id, next, line.roleId, `nudge-${line.id}`);
  }

  function nudgeEdge(e: React.KeyboardEvent, piece: Piece, edge: "start" | "end") {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    e.stopPropagation();
    onPieces(trimPiece(pieces, piece.id, edge, e.key === "ArrowLeft" ? -100 : 100, sourceMs), `nudge-${piece.id}-${edge}`);
  }

  // Cuts and undo slide things to their new places. Zooming and dragging must not lag behind.
  const drawn = useRef(pxPerMs);
  const slide = !held && drawn.current === pxPerMs;
  useEffect(() => {
    drawn.current = pxPerMs;
  });

  const every = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find((s) => s * perSecond > 64) ?? 1200;
  const from = Math.max(0, Math.floor((view.left - 200) / perSecond / every));
  const to = Math.min(Math.floor(total / 1000 / every), Math.ceil((view.left + view.width + 200) / perSecond / every));
  const ticks = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => (from + i) * every);
  const height = TRACKS_END + roles.length * LANE;
  const zoomPos = least >= MAX_PX_PER_SECOND ? 0 : Math.log(perSecond / least) / Math.log(MAX_PX_PER_SECOND / least);

  let at = 0;
  return (
    <section className="deck" aria-label="Timeline">
      {/* Keeps keyboard focus where it was, so Space still plays after a button is clicked. */}
      <div className="tools" role="toolbar" aria-label="Editing tools" onMouseDown={(e) => (e.target as HTMLElement).closest("button") && e.preventDefault()}>
        {tools}
        <span className="tool-group tool-end">
          <IconButton label="Snap to edges" hint="S" icon={IconMagnet} aria-pressed={snap} onClick={() => setSnap(!snap)} />
          <IconButton label="Zoom out" hint="-" icon={IconZoomOut} disabled={perSecond <= least * 1.001} onClick={() => zoomTo(perSecond / 1.5)} />
          <input
            type="range"
            className="zoom"
            aria-label="Zoom"
            min={0}
            max={1}
            step={0.01}
            value={zoomPos}
            onChange={(e) => zoomTo(least * (MAX_PX_PER_SECOND / least) ** Number(e.target.value))}
          />
          <IconButton label="Zoom in" hint="+" icon={IconZoomIn} disabled={perSecond >= MAX_PX_PER_SECOND} onClick={() => zoomTo(perSecond * 1.5)} />
          <IconButton label="Fit the whole Clip" hint="\" icon={IconArrowsHorizontal} onClick={() => zoomTo(fit)} />
        </span>
      </div>
      <div className="timeline" ref={box}>
        <div className="timeline-inner" style={{ height }}>
          <div className="track-heads">
            <span style={{ height: RULER }} />
            <span style={{ height: VIDEO + 4 }}>Video</span>
            <span style={{ height: SOUND + 4 }}>Sound</span>
            {roles.map((r) => (
              <button key={r.id} type="button" style={{ height: LANE, "--role": r.color } as React.CSSProperties} aria-pressed={r.id === activeRole} aria-label={`New lines go to ${r.name}`} onClick={() => onRole(r.id)}>
                <Face name={r.name} src={r.portrait} color={r.color} />
                <span>{r.name}</span>
              </button>
            ))}
          </div>
          <div className={`timeline-strip${slide ? " is-sliding" : ""}`} ref={strip} style={{ width: stripWidth }} onPointerDown={(e) => scrub(e)}>
            <div className="timeline-ticks" aria-hidden="true">
              {ticks.map((s) => (
                <span key={s} style={{ left: s * perSecond }}>
                  {clockTime(s * 1000)}
                </span>
              ))}
            </div>
            {roles.map((r, i) => (
              <span key={r.id} className={`lane${r.id === activeRole ? " is-active" : ""}`} style={{ top: TRACKS_END + i * LANE, height: LANE }} />
            ))}
            {pieces.map((piece, i) => {
              const startAt = at;
              at += piece.endMs - piece.startMs;
              const left = x(startAt);
              const width = (piece.endMs - piece.startMs) * pxPerMs;
              const on = selected?.kind === "piece" && selected.id === piece.id;
              const name = pieces.length > 1 ? `Piece ${i + 1}` : "Clip";
              return (
                <div
                  key={piece.id}
                  className={`piece${on ? " is-selected" : ""}${held?.id === piece.id ? " is-held" : ""}`}
                  style={{ left, width: Math.max(2, width - 1), top: RULER, height: VIDEO + SOUND + 4 }}
                  onPointerDown={(e) => scrub(e, { kind: "piece", id: piece.id })}
                >
                  <PieceArt piece={piece} footage={footage} pxPerMs={pxPerMs} from={view.left - left} width={view.width} />
                  {note && <span className="piece-note">{note}</span>}
                  {(["start", "end"] as const).map((edge) => (
                    <button
                      key={edge}
                      type="button"
                      className={`trim-grip is-${edge}`}
                      aria-label={`${name} ${edge}s at ${clockTime(edge === "start" ? startAt : startAt + piece.endMs - piece.startMs)}. Arrow keys trim it.`}
                      onFocus={() => onSelect({ kind: "piece", id: piece.id })}
                      onPointerDown={(e) => dragEdge(e, piece, startAt, edge)}
                      onKeyDown={(e) => nudgeEdge(e, piece, edge)}
                    />
                  ))}
                </div>
              );
            })}
            {markStart !== null && (
              // The line you would get if you pressed Mark end right now.
              <span
                ref={ghost}
                className="timeline-ghost"
                style={{ top: TRACKS_END + Math.max(0, roles.findIndex((r) => r.id === activeRole)) * LANE + 3, height: LANE - 6, borderColor: roles.find((r) => r.id === activeRole)?.color }}
              />
            )}
            {lines.map((line) => {
              const lane = Math.max(0, roles.findIndex((r) => r.id === line.roleId));
              const role = roles[lane];
              const up = held?.id === line.id;
              const left = x(line.startMs);
              const width = Math.max(6, xEnd(line.endMs) - left);
              return (
                <div
                  key={line.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${role?.name ?? "Line"}, ${clockTime(line.startMs)} to ${clockTime(line.endMs)}. Arrow keys move it, Shift and arrow keys change its end.`}
                  className={`timeline-line${up ? " is-held" : ""}${selected?.kind === "line" && selected.id === line.id ? " is-selected" : ""}`}
                  style={
                    {
                      left,
                      width,
                      top: TRACKS_END + lane * LANE + 3,
                      height: LANE - 6,
                      translate: up ? `${held.over}px 0` : undefined,
                      "--role": role?.color ?? "var(--bone)",
                      "--grip": `${Math.max(4, Math.min(16, width / 4))}px`,
                    } as React.CSSProperties
                  }
                  onKeyDown={(e) => nudgeLine(e, line)}
                  onFocus={() => onSelect({ kind: "line", id: line.id })}
                  onPointerDown={(e) => dragLine(e, line, "body")}
                >
                  <i className="grip" onPointerDown={(e) => dragLine(e, line, "start")} />
                  <span>{line.text || role?.name}</span>
                  <i className="grip" onPointerDown={(e) => dragLine(e, line, "end")} />
                </div>
              );
            })}
            {snapLine !== null && <span className="snap-line" style={{ left: x(snapLine) }} aria-hidden="true" />}
            <span className="timeline-head" ref={head} aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  );
}

export function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.matches("input:not([type=range]):not([type=file]), textarea, select");
}

/** Stills and sound for one piece. Only the part in view is drawn, so a long Clip can zoom right in. */
function PieceArt({ piece, footage, pxPerMs, from, width }: { piece: Piece; footage: Footage | null; pxPerMs: number; from: number; width: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const full = (piece.endMs - piece.startMs) * pxPerMs;
  const a = Math.max(0, Math.floor(from - 200));
  const b = Math.min(full, Math.ceil(from + width + 200));
  const colours = useMemo(() => (typeof window === "undefined" ? null : getComputedStyle(document.documentElement)), []);

  useLayoutEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx || b <= a) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.ceil((b - a) * dpr);
    el.height = (VIDEO + SOUND + 4) * dpr;
    ctx.scale(dpr, dpr);
    if (!footage) return;
    const { stills, peaks } = footage;
    if (stills.length) {
      const tile = VIDEO * stills[0].ratio;
      let s = 0;
      // Tiles are pinned to the source, so trimming an edge doesn't slide the pictures.
      for (let n = Math.floor((piece.startMs * pxPerMs + a) / tile); ; n++) {
        const left = n * tile - piece.startMs * pxPerMs - a;
        if (left > b - a) break;
        const ms = ((n + 0.5) * tile) / pxPerMs;
        while (s < stills.length - 1 && Math.abs(stills[s + 1].atMs - ms) <= Math.abs(stills[s].atMs - ms)) s++;
        ctx.drawImage(stills[s].image, left, 0, tile, VIDEO);
      }
    }
    ctx.fillStyle = colours?.getPropertyValue("--lip").trim() || "#e23b3b";
    const mid = VIDEO + 4 + SOUND / 2;
    for (let px = 0; px < b - a; px += 2) {
      const t0 = piece.startMs + (a + px) / pxPerMs;
      const i0 = Math.floor((t0 / 1000) * PEAKS_PER_SECOND);
      const i1 = Math.max(i0 + 1, Math.floor(((t0 + 2 / pxPerMs) / 1000) * PEAKS_PER_SECOND));
      let peak = 0;
      for (let i = i0; i < i1; i++) peak = Math.max(peak, peaks[i] ?? 0);
      const h = Math.max(0.5, Math.sqrt(Math.min(1, peak)) * (SOUND / 2 - 3));
      ctx.fillRect(px, mid - h, 1.25, h * 2);
    }
  }, [piece.startMs, piece.endMs, footage, pxPerMs, a, b, colours]);

  return <canvas ref={canvas} className="piece-art" aria-hidden="true" style={{ left: a, width: Math.max(0, b - a) }} />;
}
