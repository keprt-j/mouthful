"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { settle } from "./ui/motionPresets";

interface Drop {
  x: number;
  y: number;
  r: number;
  tone: "lip" | "lamp";
}

/** The same number always gives the same drops: one big one, and three that pull at its edge. */
function dropsFor(look: number): Drop[] {
  let a = look >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const [body, edge] = next() < 0.6 ? (["lip", "lamp"] as const) : (["lamp", "lip"] as const);
  const turn = next() * Math.PI * 2;
  const drops: Drop[] = [{ x: 50 + (next() - 0.5) * 8, y: 50 + (next() - 0.5) * 8, r: 21 + next() * 6, tone: body }];
  for (let i = 0; i < 3; i++) {
    const angle = turn + ((i + (next() - 0.5) * 0.7) / 3) * Math.PI * 2;
    const reach = 23 + next() * 9;
    drops.push({ x: 50 + Math.cos(angle) * reach, y: 50 + Math.sin(angle) * reach, r: 7 + next() * 8, tone: i === 1 ? body : edge });
  }
  return drops;
}

/** A person's shape, cut from the same liquid as the home page. It flows into the next one when `look` changes. */
export function Avatar({ look, size }: { look: number; size?: number }) {
  const id = useId();
  return (
    <svg className="avatar" viewBox="13 13 74 74" style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      <filter id={id} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation="5" />
        <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
      </filter>
      <g filter={`url(#${id})`}>
        {dropsFor(look).map((drop, i) => (
          <motion.circle
            key={i}
            initial={false}
            animate={{ cx: drop.x, cy: drop.y, r: drop.r, fill: drop.tone === "lip" ? "var(--lip)" : "var(--lamp)" }}
            transition={{ ...settle, delay: i * 0.03 }}
          />
        ))}
      </g>
    </svg>
  );
}
