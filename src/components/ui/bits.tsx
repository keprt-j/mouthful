"use client";

import { CheckCircleIcon } from "@heroicons/react/24/solid";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useRef, useState, type ReactNode } from "react";
import { chunk, cleanRoomCode, ROOM_CODE_LENGTH } from "@/lib/roomCode";
import { settle, spring } from "./motionPresets";

/** Text whose opening quote mark hangs outside it, so the words line up. */
export function Hang({ children }: { children: string }) {
  if (!children.startsWith("“")) return children;
  return (
    <>
      <span className="hang">
        <span>“</span>
      </span>
      {children.slice(1)}
    </>
  );
}

/** Digits roll to their new value instead of swapping. */
export function Odometer({ value }: { value: number }) {
  const digits = String(Math.max(0, Math.round(value))).split("");
  return (
    <span className="odo">
      <span className="sr-only">{value}</span>
      {digits.map((d, i) => (
        <span key={digits.length - i} className="odo-window" aria-hidden="true">
          <motion.span className="odo-reel" initial={false} animate={{ y: `${-Number(d) * 10}%` }} transition={settle}>
            {"0123456789".split("").map((n) => (
              <span key={n}>{n}</span>
            ))}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** Pick one of a few. The highlight slides to the new choice. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  /** `swatch` puts a dot of that color before the label. */
  options: { id: T; label: string; swatch?: string }[];
  onChange: (id: T) => void;
}) {
  const id = useId();
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => o.id !== value && onChange(o.id)}>
          {o.id === value && <motion.span layoutId={`${id}-pill`} className="segmented-pill" transition={spring} />}
          <span>
            {o.swatch && <i className="dot segmented-dot" style={{ background: o.swatch }} aria-hidden="true" />}
            {o.label}
          </span>
        </button>
      ))}
    </div>
  );
}

/** A Room Code, one framed letter at a time. */
export function CodeLetters({ code, size = "m" }: { code: string; size?: "s" | "m" | "l" }) {
  return (
    <span className={`letters letters-${size}`} role="img" aria-label={`Room Code ${code.split("").join(" ")}`}>
      {code.split("").map((letter, i) => (
        <motion.span
          key={i}
          className="letter"
          initial={{ y: "-40%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ ...settle, delay: i * 0.04 }}
        >
          {letter}
        </motion.span>
      ))}
    </span>
  );
}

/** Type, paste a link, use lower case or spaces: the four letters come out. */
export function CodeInput({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const [focused, setFocused] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <span className="code-input" onClick={() => input.current?.focus()}>
      <span className={`letters letters-m${focused ? " is-focused" : ""}`} aria-hidden="true">
        {Array.from({ length: ROOM_CODE_LENGTH }, (_, i) => {
          const letter = value[i];
          return (
            <span key={i} className={`letter${letter ? "" : " is-gap"}${focused && i === Math.min(value.length, 3) ? " is-next" : ""}`}>
              {letter && (
                <motion.span key={letter} initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={settle}>
                  {letter}
                </motion.span>
              )}
            </span>
          );
        })}
      </span>
      <input
        ref={input}
        aria-label="Room Code, four letters. You can paste a join link."
        value={value}
        onChange={(e) => onChange(cleanRoomCode(e.target.value))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
      />
    </span>
  );
}

/** A long key in groups of four. */
export function KeyGroups({ text }: { text: string }) {
  return (
    <span className="key-groups code" aria-label={text}>
      {chunk(text).map((part, i) => (
        <span key={i}>{part}</span>
      ))}
    </span>
  );
}

export function Meter({ value, label, live }: { value: number; label: string; live?: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <span className={`meter${live ? " is-live" : ""}`} role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <motion.span initial={false} animate={{ width: `${pct}%` }} transition={spring} />
    </span>
  );
}

/** A disclosure that opens and closes by growing, instead of jumping. */
export function Fold({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  return (
    <div className={`advanced${open ? " is-open" : ""}`}>
      <button type="button" className="advanced-summary" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {summary}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="advanced-body"
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduce ? undefined : { height: 0, opacity: 0, transition: { duration: 0.15, ease: [0.4, 0, 0.6, 1] } }}
            transition={{ duration: reduce ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Face({ name, src, color }: { name: string; src?: string; color?: string }) {
  return (
    <span className="face" style={color ? { borderBottomColor: color, borderBottomWidth: 4, boxShadow: `inset 3px 0 0 ${color}` } : undefined} aria-hidden="true">
      {src ? <img src={src} alt="" /> : name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

export function Check({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span className={`check${ok ? " is-ok" : ""}`}>
      <motion.span key={String(ok)} initial={{ scale: ok ? 0.4 : 1 }} animate={{ scale: 1 }}>
        {ok ? <CheckCircleIcon className="icon-s" aria-label="Done" /> : <i className="check-ring" aria-label="Not yet" />}
      </motion.span>
      {children}
    </span>
  );
}

/** Type the name of the thing before it's gone. The tick says when it matches. */
export function ConfirmField({ word, value, onChange, matches, verb, ...rest }: { word: string; value: string; onChange: (text: string) => void; matches: boolean; verb: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <>
      <label>
        Type {word} to {verb}
        <input value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} {...rest} />
      </label>
      <Check ok={matches}>{matches ? "That matches" : `Matches ${word}`}</Check>
    </>
  );
}
