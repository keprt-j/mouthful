"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { clockTime } from "@/lib/roomCode";
import { ClipArt, ClipProblem, ClipSource, type ShelfItem } from "./Clips";
import { Odometer } from "./ui/bits";
import { spring } from "./ui/motionPresets";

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
        <p className="muted">Loading {pack.title}.</p>
      ) : pack.items.length === 0 ? (
        <p className="shelf-empty">{pack.empty}</p>
      ) : selected ? (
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
              {selected.clip.ageRating === "16+" && <b className="age">16+</b>}
              {selected.note && <span>{selected.note}</span>}
            </span>
            <ClipProblem clip={selected.clip} />
          </button>
          <button type="button" className="btn btn-soft" onClick={() => setWheelOpen(true)}>
            Choose a Clip
          </button>
          {actions?.(selected)}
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
          const next = pending.current;
          pending.current = null;
          if (next) onOpen?.(next.item, next.artId);
        }}
      />
    </div>
  );
}

/** My Clips uses the same wheel, and keeps the chosen Clip on the page afterwards. */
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
  const reduce = useReducedMotion();
  const step = useWheelStep();
  const start = Math.max(0, items.findIndex((item) => item.clip.id === startId));
  const [index, setIndex] = useState(start);
  const drag = useRef<{ y: number; index: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const wheel = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const selected = items[Math.min(index, items.length - 1)] ?? items[0];

  useEffect(() => {
    const html = document.documentElement;
    const previousHtml = html.style.overflow;
    const previousBody = document.body.style.overflow;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      wheel.current += delta;
      if (Math.abs(wheel.current) < 18) return;
      const stepBy = wheel.current > 0 ? 1 : -1;
      wheel.current = 0;
      setIndex((current) => Math.max(0, Math.min(items.length - 1, current + stepBy)));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    root.current?.focus();
    return () => {
      html.style.overflow = previousHtml;
      document.body.style.overflow = previousBody;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel, { capture: true });
    };
  }, [items.length, onClose]);

  function move(next: number) {
    setIndex(Math.max(0, Math.min(items.length - 1, next)));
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
        if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
        drag.current = { y: e.clientY, index, moved: false };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        if (!drag.current.moved && Math.abs(e.clientY - drag.current.y) < 8) return;
        drag.current.moved = true;
        move(drag.current.index + Math.round((drag.current.y - e.clientY) / step));
      }}
      onPointerUp={() => {
        dragged.current = Boolean(drag.current?.moved);
        drag.current = null;
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.28 }}
    >
      <button type="button" className="wheel-overlay-close" onClick={onClose}>
        Close
      </button>
      <motion.div
        className="clip-wheel is-overlay"
        initial={reduce ? false : { opacity: 0, x: -48 }}
        animate={{ opacity: 1, x: 0 }}
        exit={reduce ? undefined : { opacity: 0, x: -28 }}
        transition={spring}
      >
        <div
          className="clip-wheel-dial"
          role="listbox"
          aria-labelledby={label}
          aria-activedescendant={`${label}-${selected.clip.id}`}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowRight") {
              e.preventDefault();
              move(index + 1);
            } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
              e.preventDefault();
              move(index - 1);
            } else if (e.key === "Home") {
              e.preventDefault();
              move(0);
            } else if (e.key === "End") {
              e.preventDefault();
              move(items.length - 1);
            } else if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onChoose(selected);
            }
          }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            drag.current = { y: e.clientY, index, moved: false };
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            if (!drag.current.moved && Math.abs(e.clientY - drag.current.y) < 8) return;
            drag.current.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            move(drag.current.index + Math.round((drag.current.y - e.clientY) / step));
          }}
          onPointerUp={() => {
            dragged.current = Boolean(drag.current?.moved);
            drag.current = null;
          }}
          onPointerCancel={() => {
            dragged.current = false;
            drag.current = null;
          }}
        >
          <p id={label} className="sr-only">
            Clips
          </p>
          {items.map((item, i) => {
            const offset = i - index;
            if (Math.abs(offset) > REACH) return null;
            const angle = (offset * TILT * Math.PI) / 180;
            return (
              <motion.button
                key={item.clip.id}
                id={`${label}-${item.clip.id}`}
                type="button"
                role="option"
                aria-selected={i === index}
                className={`clip-wheel-item${i === index ? " is-on" : ""}`}
                initial={false}
                animate={{
                  x: reduce ? 0 : (1 - Math.cos(angle)) * 110,
                  y: offset * step,
                  rotate: reduce ? 0 : offset * TILT,
                  opacity: Math.max(0.16, 1 - Math.abs(offset) * 0.22),
                }}
                transition={reduce ? { duration: 0 } : spring}
                onClick={() => {
                  if (dragged.current) {
                    dragged.current = false;
                    return;
                  }
                  onChoose(item);
                }}
              >
                {item.clip.title}
              </motion.button>
            );
          })}
        </div>
        <div className="clip-wheel-stage" aria-hidden="true">
          <span className="clip-card-top">
            <ClipArt clip={selected.clip} video={selected.video} />
            <span className="clip-time">{clockTime(selected.clip.durationMs)}</span>
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}
