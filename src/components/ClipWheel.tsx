"use client";

import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { clockTime } from "@/lib/roomCode";
import { ClipArt, ClipProblem, ClipSource, type ShelfItem } from "./Clips";
import { Odometer } from "./ui/bits";
import { leaveFast, spring } from "./ui/motionPresets";
import { pressOrigin } from "./ui/Sheet";

const TILT = 8;
const REACH = 5;

function useWheelStep() {
  const [step, setStep] = useState(84);
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 720px)");
    const sync = () => setStep(narrow.matches ? 76 : 92);
    sync();
    narrow.addEventListener("change", sync);
    return () => narrow.removeEventListener("change", sync);
  }, []);
  return step;
}

export interface ClipPack {
  id: string;
  title: string;
  items: ShelfItem[];
  loading?: boolean;
  empty?: ReactNode;
}

/** Packs stay in their own compartments. Choosing opens a wheel over the whole screen. */
export function ClipPicker({
  packs,
  onOpen,
  actions,
}: {
  packs: ClipPack[];
  onOpen?: (item: ShelfItem, artId: string) => void;
  actions?: (item: ShelfItem) => ReactNode;
}) {
  const visible = packs.filter((pack) => pack.loading || pack.items.length > 0 || pack.empty);
  const [packId, setPackId] = useState(visible[0]?.id ?? "");
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [wheelOpen, setWheelOpen] = useState(false);
  const pending = useRef<{ item: ShelfItem; artId: string } | null>(null);
  const pack = visible.find((item) => item.id === packId) ?? visible[0];
  const selected = pack?.items.find((item) => item.clip.id === picked[pack.id]) ?? pack?.items[0];

  const next = pack && selected && pack.items.length > 1 ? pack.items[(pack.items.indexOf(selected) + 1) % pack.items.length] : null;

  useEffect(() => {
    if (pack && pack.id !== packId) setPackId(pack.id);
  }, [pack, packId]);

  if (!pack) return null;

  return (
    <div className="clip-picker">
      {visible.length > 1 && (
        <div className="pack-tabs" role="tablist" aria-label="Clip packs">
          {visible.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === pack.id}
              className={item.id === pack.id ? "is-on" : undefined}
              onClick={() => setPackId(item.id)}
            >
              {item.title}
              {!item.loading && <span className="count">{item.items.length}</span>}
            </button>
          ))}
        </div>
      )}
      {pack.loading ? (
        <ClipSkeleton label={`Loading ${pack.title}`} />
      ) : pack.items.length === 0 ? (
        <p className="shelf-empty">{pack.empty}</p>
      ) : selected ? (
        <div className={`clip-shelf${next ? " has-more" : ""}`}>
        <div className="clip-wheel-stage">
          <button type="button" className="clip-wheel-open" onClick={() => setWheelOpen(true)}>
            <span className="clip-card-top">
              <ClipArt clip={selected.clip} video={selected.video} layoutId={`${pack.id}-${selected.clip.id}`} />
              <span className="clip-time">{clockTime(selected.clip.durationMs)}</span>
              {selected.votes ? (
                <span className="clip-votes">
                  <Odometer value={selected.votes} /> {selected.votes === 1 ? "wants" : "want"} this
                </span>
              ) : null}
            </span>
            <span className="clip-name">{selected.clip.title}</span>
            <span className="clip-meta">
              <ClipSource clip={selected.clip} />
              {selected.clip.roles.length} {selected.clip.roles.length === 1 ? "Role" : "Roles"}
              {(selected.clip.ageRating === "16+" || selected.clip.ageRating === "18+") && <b className="age">{selected.clip.ageRating}</b>}
              {selected.note && <span>{selected.note}</span>}
            </span>
          </button>
          <ClipProblem clip={selected.clip} />
          {actions?.(selected)}
          {pack.items.length > 1 && (
            <button type="button" className="btn btn-soft" onClick={() => setWheelOpen(true)}>
              Choose a Clip
            </button>
          )}
        </div>
        {/* The next one, cut off at the edge, so it's plain there are more. */}
        {next && (
          <span className="clip-peek" aria-hidden="true" onClick={() => setWheelOpen(true)}>
            <ClipArt clip={next.clip} video={next.video} />
          </span>
        )}
        </div>
      ) : null}
      <ClipWheelOverlay
        open={wheelOpen}
        id={pack.id}
        title={pack.title}
        items={pack.items}
        startId={selected?.clip.id}
        onClose={() => setWheelOpen(false)}
        onChoose={(item) => {
          setPicked((current) => ({ ...current, [pack.id]: item.clip.id }));
          pending.current = { item, artId: `${pack.id}-${item.clip.id}` };
          setWheelOpen(false);
        }}
        onGone={() => {
          const chosen = pending.current;
          pending.current = null;
          if (chosen) onOpen?.(chosen.item, chosen.artId);
        }}
      />
    </div>
  );
}

/** A Clip's shape while it loads. */
export function ClipSkeleton({ label }: { label: string }) {
  return (
    <div className="clip-wheel-stage is-skeleton" aria-busy="true" aria-label={label}>
      <span className="clip-art" />
      <span className="bone" />
      <span className="bone bone-short" />
    </div>
  );
}

/** A single shelf of Clips, opened as a wheel. */
export function ClipWheel({
  id,
  items,
  onOpen,
  actions,
}: {
  id: string;
  items: ShelfItem[];
  onOpen?: (item: ShelfItem, artId: string) => void;
  actions?: (item: ShelfItem) => ReactNode;
}) {
  return <ClipPicker packs={[{ id, title: "My Clips", items }]} onOpen={onOpen} actions={actions} />;
}

function ClipWheelOverlay({
  open,
  id,
  title,
  items,
  startId,
  onClose,
  onChoose,
  onGone,
}: {
  open: boolean;
  id: string;
  title: string;
  items: ShelfItem[];
  startId?: string;
  onClose: () => void;
  onChoose: (item: ShelfItem) => void;
  onGone: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence onExitComplete={onGone}>
      {open && items.length > 0 && (
        <WheelStage key={id} id={id} title={title} items={items} startId={startId} onClose={onClose} onChoose={onChoose} />
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Past either end it gives a little, and less the further you pull. */
function stretch(at: number, last: number) {
  const past = at < 0 ? at : at > last ? at - last : 0;
  return at - past + Math.sign(past) * (1 - 1 / (Math.abs(past) * 0.55 + 1));
}

function WheelStage({
  id,
  title,
  items,
  startId,
  onClose,
  onChoose,
}: {
  id: string;
  title: string;
  items: ShelfItem[];
  startId?: string;
  onClose: () => void;
  onChoose: (item: ShelfItem) => void;
}) {
  const label = useId();
  const reduce = useReducedMotion() ?? false;
  const step = useWheelStep();
  const last = items.length - 1;
  const start = Math.max(0, items.findIndex((item) => item.clip.id === startId));
  /** Where the wheel is, in Clips. It's a fraction while it moves, so it stays under the finger. */
  const at = useMotionValue(start);
  const [index, setIndex] = useState(start);
  const drag = useRef<{ y: number; from: number; moved: boolean } | null>(null);
  /** This press moved the wheel or caught it mid-glide, so it isn't a choice. */
  const spent = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const [origin] = useState(() => ({ ...pressOrigin(), width: window.innerWidth, height: window.innerHeight }));
  const near = Math.max(0, Math.min(last, index));
  const selected = items[near];
  useMotionValueEvent(at, "change", (v) => setIndex(Math.max(0, Math.min(last, Math.round(v)))));

  const settleOn = (next: number) => {
    const to = Math.max(0, Math.min(last, Math.round(next)));
    if (reduce) at.jump(to);
    else animate(at, to, spring);
  };
  const latest = useRef({ settleOn, step, last, onClose });
  latest.current = { settleOn, step, last, onClose };

  useEffect(() => {
    const html = document.documentElement;
    const previousHtml = html.style.overflow;
    const previousBody = document.body.style.overflow;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") latest.current.onClose();
    };
    // A trackpad sends its own glide. Follow it exactly, then land on a whole Clip once it goes quiet.
    let raw: number | null = null;
    let quiet = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = latest.current;
      const delta = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 30 : 1);
      raw = Math.max(-1, Math.min(now.last + 1, (raw ?? at.get()) + delta / now.step));
      at.stop();
      at.set(stretch(raw, now.last));
      window.clearTimeout(quiet);
      quiet = window.setTimeout(() => {
        raw = null;
        now.settleOn(at.get());
      }, 110);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    root.current?.querySelector<HTMLElement>("[role=listbox]")?.focus({ preventScroll: true });
    return () => {
      html.style.overflow = previousHtml;
      document.body.style.overflow = previousBody;
      window.clearTimeout(quiet);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel, { capture: true });
    };
  }, [at]);

  function release() {
    const held = drag.current;
    drag.current = null;
    if (!held) return;
    // Let go gently and it drops onto the nearest one. Flick it and it glides.
    if (!held.moved || reduce || Math.abs(at.getVelocity()) < 0.8) return settleOn(at.get());
    animate(at, 0, {
      type: "inertia",
      velocity: at.getVelocity(),
      power: 0.32,
      timeConstant: 210,
      min: 0,
      max: last,
      bounceStiffness: 320,
      bounceDamping: 34,
      restDelta: 0.002,
      restSpeed: 0.02,
      modifyTarget: Math.round,
    });
  }

  return (
    <motion.div
      ref={root}
      className="wheel-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      onPointerDown={(e) => {
        if (e.button !== 0 || (e.target as HTMLElement).closest(".wheel-overlay-close")) return;
        spent.current = at.isAnimating() && Math.abs(at.getVelocity()) > 0.6;
        at.stop();
        drag.current = { y: e.clientY, from: at.get(), moved: false };
      }}
      onPointerMove={(e) => {
        const held = drag.current;
        if (!held) return;
        if (!held.moved) {
          if (Math.abs(e.clientY - held.y) < 6) return;
          held.moved = true;
          held.y = e.clientY;
          spent.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        at.set(stretch(held.from + (held.y - e.clientY) / step, last));
      }}
      onPointerUp={release}
      onPointerCancel={release}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: leaveFast }}
      transition={{ duration: reduce ? 0 : 0.2 }}
    >
      <button type="button" className="wheel-overlay-close" onClick={onClose}>
        Close
      </button>
      <motion.div
        className="clip-wheel is-overlay"
        // Grows out of whatever was pressed.
        style={{ transformOrigin: `calc(${origin.x}px - (${origin.width}px - 100%) / 2) calc(${origin.y}px - (${origin.height}px - 100%) / 2)` }}
        initial={reduce ? false : { scale: 0.82 }}
        animate={{ scale: 1 }}
        exit={reduce ? undefined : { scale: 0.94, transition: leaveFast }}
        transition={spring}
      >
        <div
          className="clip-wheel-dial"
          role="listbox"
          aria-labelledby={label}
          aria-activedescendant={`${label}-${selected.clip.id}`}
          tabIndex={0}
          onKeyDown={(e) => {
            const to =
              e.key === "ArrowDown" || e.key === "ArrowRight" ? near + 1
              : e.key === "ArrowUp" || e.key === "ArrowLeft" ? near - 1
              : e.key === "Home" ? 0
              : e.key === "End" ? last
              : null;
            if (to !== null) {
              e.preventDefault();
              setIndex(Math.max(0, Math.min(last, to)));
              settleOn(to);
            } else if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onChoose(selected);
            }
          }}
        >
          <p id={label} className="sr-only">
            Clips
          </p>
          {items.map((item, i) =>
            Math.abs(i - near) > REACH ? null : (
              <WheelItem
                key={item.clip.id}
                id={`${label}-${item.clip.id}`}
                title={item.clip.title}
                i={i}
                at={at}
                step={step}
                flat={reduce}
                on={i === near}
                onClick={() => {
                  if (!spent.current) onChoose(item);
                }}
              />
            ),
          )}
        </div>
        <div className="clip-wheel-stage" aria-hidden="true">
          <span className="clip-card-top">
            <ClipArt clip={selected.clip} video={selected.video} />
            <span className="clip-time">{clockTime(selected.clip.durationMs)}</span>
          </span>
        </div>
      </motion.div>
      <p className="wheel-hint">Drag or scroll. Press a title to choose it.</p>
    </motion.div>
  );
}

function WheelItem({ id, title, i, at, step, flat, on, onClick }: { id: string; title: string; i: number; at: MotionValue<number>; step: number; flat: boolean; on: boolean; onClick: () => void }) {
  const x = useTransform(at, (v) => (flat ? 0 : (1 - Math.cos(((i - v) * TILT * Math.PI) / 180)) * 110));
  const y = useTransform(at, (v) => (i - v) * step);
  const rotate = useTransform(at, (v) => (flat ? 0 : (i - v) * TILT));
  const opacity = useTransform(at, (v) => Math.max(0.16, 1 - Math.abs(i - v) * 0.22));
  return (
    <motion.button id={id} type="button" role="option" tabIndex={-1} aria-selected={on} className={`clip-wheel-item${on ? " is-on" : ""}`} style={{ x, y, rotate, opacity }} onClick={onClick}>
      {title}
    </motion.button>
  );
}
