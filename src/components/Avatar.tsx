"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { blurFor, CUSTOM_FRAME, customDrops, dropsFor, frameFor, SEEDED_FRAME, type CustomAvatar } from "@/lib/avatarLook";
import { settle } from "./ui/motionPresets";

/**
 * A person's shape, cut from the same liquid as the home page. It flows into the next one when it changes.
 * `direct` follows a finger exactly, without the flow. `whole` shows the full plane the points sit on.
 */
export function Avatar({ look, avatar, size, direct, whole }: { look: number; avatar?: CustomAvatar | null; size?: number; direct?: boolean; whole?: boolean }) {
  const id = useId();
  const [start, span] = avatar ? CUSTOM_FRAME : SEEDED_FRAME;
  const seeded = dropsFor(look);
  const drops = avatar ? customDrops(avatar) : seeded.drops;
  const [x, y, fit] = avatar && !whole ? frameFor(drops) : [start, start, span];
  const colors = avatar ? avatar.colors : seeded.swapped ? ["var(--lamp)", "var(--lip)"] : ["var(--lip)", "var(--lamp)"];
  return (
    <svg className="avatar" viewBox={`${x} ${y} ${fit} ${fit}`} style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      <filter id={id} filterUnits="userSpaceOnUse" x={start - 20} y={start - 20} width={span + 40} height={span + 40} colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation={avatar ? blurFor(avatar.blend) : 5} />
        <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
      </filter>
      <g filter={`url(#${id})`} key={avatar ? "custom" : "seeded"}>
        {drops.map((drop, i) => (
          <motion.circle
            key={i}
            initial={false}
            animate={{ cx: drop.x, cy: drop.y, r: drop.r, fill: colors[drop.tone] }}
            transition={direct ? { duration: 0 } : { ...settle, delay: (i % 4) * 0.03 }}
          />
        ))}
      </g>
    </svg>
  );
}
