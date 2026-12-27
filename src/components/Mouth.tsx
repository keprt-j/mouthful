"use client";

import { motion, type Transition } from "motion/react";
import type { ReactNode } from "react";

const OPEN: Transition = { duration: 0.95, times: [0, 0.34, 1], ease: ["easeOut", [0.7, 0, 0.2, 1]] };
/** The fine lines are looser than the lips, so they follow a beat behind. */
const TRAIL: Transition = { ...OPEN, delay: 0.09 };
const TRAIL_CLOSE: Transition = { type: "spring", visualDuration: 0.55, bounce: 0.4 };
const CLOSE: Transition = { type: "spring", visualDuration: 0.42, bounce: 0.28 };

/** How long the lips take to part, so sound can start as they finish. */
export const MOUTH_OPEN_MS = 900;

/**
 * Two black lips over the picture, drawn with one fine line each. They press
 * together first, then part. When the Dub ends they close again.
 */
export function Mouth({ open, children }: { open: boolean; children?: ReactNode }) {
  const top = { y: open ? ["0%", "2.5%", "-104%"] : "0%" };
  const bottom = { y: open ? ["0%", "-2.5%", "104%"] : "0%" };
  return (
    <div className={`mouth${open ? " is-open" : ""}`} aria-hidden={open}>
      <motion.svg className="mouth-half mouth-top" viewBox="0 0 160 52" preserveAspectRatio="none" initial={false} animate={top} transition={open ? OPEN : CLOSE}>
        <path className="mouth-lip" d="M0 -12H160V38C138 52 104 38 80 47C56 38 22 52 0 38Z" />
      </motion.svg>
      <motion.svg className="mouth-half mouth-top" viewBox="0 0 160 52" preserveAspectRatio="none" initial={false} animate={top} transition={open ? TRAIL : TRAIL_CLOSE}>
        <path className="mouth-shine" d="M30 34C44 37 58 29 70 32" />
      </motion.svg>
      <motion.svg className="mouth-half mouth-bottom" viewBox="0 0 160 52" preserveAspectRatio="none" initial={false} animate={bottom} transition={open ? OPEN : CLOSE}>
        <path className="mouth-lip" d="M0 64H160V-2C138 12 104 -2 80 7C56 -2 22 12 0 -2Z" />
      </motion.svg>
      <motion.svg className="mouth-half mouth-bottom" viewBox="0 0 160 52" preserveAspectRatio="none" initial={false} animate={bottom} transition={open ? TRAIL : TRAIL_CLOSE}>
        <path className="mouth-shine" d="M52 22C70 27 92 27 110 21" />
      </motion.svg>
      {!open && children && (
        <motion.div className="mouth-words" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          {children}
        </motion.div>
      )}
    </div>
  );
}
