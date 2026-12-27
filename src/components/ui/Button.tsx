"use client";

import { CheckIcon } from "@heroicons/react/24/solid";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from "react";
import { leaveFast, settle, spring } from "./motionPresets";

/** Say what is happening now, and how much of it is done from 0 to 1. */
export type Report = (label: string, done: number) => void;
export type IconType = ComponentType<SVGProps<SVGSVGElement>>;
type Look = "main" | "soft" | "plain";

interface Common {
  children: ReactNode;
  icon?: IconType;
  look?: Look;
  block?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
}

export function Button({
  children,
  icon: Icon,
  look = "soft",
  block,
  type = "button",
  ...rest
}: Common & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof Common>) {
  return (
    <button type={type} className={`btn btn-${look}${block ? " btn-block" : ""}`} {...rest}>
      {Icon && <Icon className="icon-s" aria-hidden="true" />}
      <span>{children}</span>
    </button>
  );
}

export function LinkButton({
  children,
  icon: Icon,
  look = "soft",
  block,
  ...rest
}: { children: ReactNode; icon?: IconType; look?: Look; block?: boolean } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a className={`btn btn-${look}${block ? " btn-block" : ""}`} {...rest}>
      {Icon && <Icon className="icon-s" aria-hidden="true" />}
      <span>{children}</span>
    </a>
  );
}

/** True only once something has been slow for a while, so fast work never flashes a spinner. */
export function useSlow(active: boolean, ms = 300): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) {
      setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), ms);
    return () => window.clearTimeout(timer);
  }, [active, ms]);
  return slow;
}

/** Spins while the length is unknown, fills like a clock face when it is known. */
export function Spinner({ value }: { value?: number }) {
  if (value === undefined) return <span className="spinner" aria-hidden="true" />;
  return <span className="spinner-dial" style={{ "--done": `${Math.round(value * 100)}%` } as React.CSSProperties} aria-hidden="true" />;
}

/**
 * A button for work that takes time. It shrinks into a spinner if the work is
 * slow, then becomes a check. Return false from the action to skip the check.
 */
export function ActionButton({
  children,
  icon: Icon,
  look = "main",
  block,
  disabled,
  type = "button",
  busyLabel = "Working",
  onAction,
}: Common & { busyLabel?: string; onAction: (report: Report) => Promise<unknown> | unknown }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [note, setNote] = useState<{ label: string; done: number } | null>(null);
  const slow = useSlow(state === "busy");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function run() {
    if (state !== "idle") return;
    setNote(null);
    setState("busy");
    let ok = true;
    try {
      ok = (await onAction((label, done) => alive.current && setNote({ label, done }))) !== false;
    } catch {
      ok = false;
    }
    if (!alive.current) return;
    if (!ok) return setState("idle");
    setState("done");
    window.setTimeout(() => alive.current && setState("idle"), 900);
  }

  const round = slow || state === "done";
  return (
    <span className={`btn-slot${block ? " btn-block" : ""}`}>
      <motion.button
        type={type}
        className={`btn btn-${look} btn-morph${state === "done" ? " is-done" : ""}`}
        initial={false}
        animate={{ width: round ? 54 : block ? "100%" : "auto", borderRadius: round ? 27 : 0 }}
        transition={spring}
        disabled={disabled}
        aria-disabled={state !== "idle"}
        aria-busy={state === "busy"}
        onClick={() => void run()}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={round ? (state === "done" ? "done" : "busy") : "idle"}
            className="btn-face"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1, transition: settle }}
            exit={{ opacity: 0, transition: leaveFast }}
          >
            {state === "done" ? (
              <>
                <CheckIcon className="icon-s" aria-hidden="true" />
                <span className="sr-only">Done</span>
              </>
            ) : round ? (
              <>
                <Spinner value={note?.done} />
                <span className="sr-only">{busyLabel}</span>
              </>
            ) : (
              <>
                {Icon && <Icon className="icon-s" aria-hidden="true" />}
                <span>{children}</span>
              </>
            )}
          </motion.span>
        </AnimatePresence>
      </motion.button>
      {slow && note && (
        <small className="btn-note" role="status">
          {note.label} {Math.round(note.done * 100)}%
        </small>
      )}
    </span>
  );
}
