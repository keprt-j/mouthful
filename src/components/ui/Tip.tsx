"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { IconType } from "./Button";
import { leaveFast } from "./motionPresets";

const FIRST_WAIT = 550;
const WARM_FOR = 500;
let lastSeen = -Infinity;

/** Icon-only button with a name on hover. The first tooltip waits; its neighbours then show at once. */
export function IconButton({
  label,
  hint,
  icon: Icon,
  className = "",
  ...rest
}: { label: string; /** Its keyboard shortcut. */ hint?: string; icon: IconType } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const show = (wait: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(true), wait);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    if (open) lastSeen = performance.now();
    setOpen(false);
  };

  return (
    <span
      className="tip-host"
      onPointerEnter={(e) => e.pointerType === "mouse" && show(performance.now() - lastSeen < WARM_FOR ? 0 : FIRST_WAIT)}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(e) => e.target.matches(":focus-visible") && show(0)}
      onBlur={hide}
    >
      <button type="button" className={`icon-btn ${className}`.trim()} aria-label={label} {...rest}>
        <Icon className="icon-m" aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            className="tip"
            aria-hidden="true"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: leaveFast }}
          >
            {label}
            {hint && <kbd>{hint}</kbd>}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
