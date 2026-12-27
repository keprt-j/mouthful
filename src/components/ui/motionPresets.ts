import type { Transition, Variants } from "motion/react";

/** Springs can be redirected mid-move, so a second tap never waits for the first. */
export const spring: Transition = { type: "spring", visualDuration: 0.24, bounce: 0.18 };
export const settle: Transition = { type: "spring", visualDuration: 0.28, bounce: 0.42 };
/** Closing is quicker than opening. */
export const leaveFast: Transition = { duration: 0.13, ease: [0.5, 0, 0.9, 0.4] };

export const cascade: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.035 } } };
export const cascadeItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: spring },
};
