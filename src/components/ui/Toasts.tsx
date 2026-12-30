"use client";

import { CheckCircleIcon, ExclamationTriangleIcon, InformationCircleIcon } from "@heroicons/react/24/solid";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Hang } from "./bits";
import { leaveFast, spring } from "./motionPresets";

type Tone = "plain" | "good" | "bad";

interface ToastInput {
  text: string;
  tone?: Tone;
  action?: { label: string; run: () => void };
  /** Runs when the toast goes away without its action being used. */
  commit?: () => void;
  ms?: number;
}

interface ToastItem extends ToastInput {
  id: number;
}

interface ToastApi {
  toast: (input: ToastInput) => void;
  /** Say it is happening, wait a few seconds, then do it unless Undo is pressed. */
  undoable: (text: string, commit: () => void, undo?: () => void) => void;
}

const ToastContext = createContext<ToastApi>({ toast: () => {}, undoable: () => {} });

export const useToasts = () => useContext(ToastContext);

const ICONS = { plain: InformationCircleIcon, good: CheckCircleIcon, bad: ExclamationTriangleIcon };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const toast = useCallback((input: ToastInput) => {
    setItems((list) => {
      const item = { ...input, id: nextId.current++ };
      // The same message twice refreshes the first one instead of piling up.
      const rest = input.commit || input.action ? list : list.filter((t) => t.text !== input.text);
      return [item, ...rest];
    });
  }, []);

  const undoable = useCallback(
    (text: string, commit: () => void, undo: () => void = () => {}) => toast({ text, commit, action: { label: "Undo", run: undo }, ms: 5000 }),
    [toast],
  );

  const drop = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), []);
  const api = useMemo(() => ({ toast, undoable }), [toast, undoable]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ol className="toasts" aria-live="polite">
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((item) => (
            <Toast key={item.id} item={item} onGone={drop} />
          ))}
        </AnimatePresence>
      </ol>
    </ToastContext.Provider>
  );
}

function Toast({ item, onGone, ref }: { item: ToastItem; onGone: (id: number) => void; ref?: React.Ref<HTMLLIElement> }) {
  const total = item.ms ?? (item.tone === "bad" ? 7000 : 3600);
  const left = useRef(total);
  const [held, setHeld] = useState(false);
  const settled = useRef(false);

  const finish = useCallback(
    (useAction: boolean) => {
      if (settled.current) return;
      settled.current = true;
      if (useAction) item.action?.run();
      else item.commit?.();
      onGone(item.id);
    },
    [item, onGone],
  );

  useEffect(() => {
    if (held) return;
    const began = performance.now();
    const timer = window.setTimeout(() => finish(false), left.current);
    return () => {
      window.clearTimeout(timer);
      left.current = Math.max(400, left.current - (performance.now() - began));
    };
  }, [held, finish]);

  // Closing the page isn't Undo, so do what was promised before it goes.
  useEffect(() => {
    if (!item.commit) return;
    const onHide = () => finish(false);
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [item, finish]);

  const Icon = ICONS[item.tone ?? "plain"];
  return (
    <motion.li
      ref={ref}
      layout
      className={`toast toast-${item.tone ?? "plain"}`}
      initial={{ opacity: 0, y: -28, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92, transition: leaveFast }}
      transition={spring}
      drag="x"
      whileDrag={{ scale: 1.03 }}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.x) > 110 || Math.abs(info.velocity.x) > 500) finish(false);
      }}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
    >
      <Icon className="icon-s" aria-hidden="true" />
      <span className="toast-text">
        <Hang>{item.text}</Hang>
      </span>
      {item.action && (
        <button type="button" className="toast-action" onClick={() => finish(true)}>
          {item.action.label}
          {item.commit && <Countdown ms={total} held={held} />}
        </button>
      )}
      {item.commit && <span className="toast-drain" style={{ animationDuration: `${total}ms`, animationPlayState: held ? "paused" : "running" }} />}
    </motion.li>
  );
}

/** The time left to press Undo, in words, because a shrinking line alone is easy to miss. */
function Countdown({ ms, held }: { ms: number; held: boolean }) {
  const [left, setLeft] = useState(Math.ceil(ms / 1000));
  useEffect(() => {
    if (held) return;
    const timer = window.setInterval(() => setLeft((n) => Math.max(1, n - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [held]);
  return (
    <span className="toast-left" aria-hidden="true">
      {left} s left
    </span>
  );
}
