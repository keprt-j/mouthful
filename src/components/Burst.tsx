"use client";

import { useEffect, useRef, useState } from "react";

const COUNT = 96;
const INNER = 7;

const LINES = Array.from({ length: COUNT }, (_, i) => {
  const angle = (i / COUNT) * Math.PI * 2;
  const loud = 0.5 + 0.28 * Math.sin(i * 0.7) + 0.22 * Math.sin(i * 1.9 + 1);
  return {
    angle,
    end: 34 + loud * 62,
    tone: i % 31 === 14 ? "is-lip" : i % 37 === 20 ? "is-lamp" : undefined,
  };
});

function place(line: SVGLineElement, angle: number, reach: number) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  line.setAttribute("x1", (cos * INNER).toFixed(2));
  line.setAttribute("y1", (sin * INNER).toFixed(2));
  line.setAttribute("x2", (cos * reach).toFixed(2));
  line.setAttribute("y2", (sin * reach).toFixed(2));
}

/** A voice drawn as fine lines. They draw out, then keep breathing on their own. */
export function Burst() {
  const svg = useRef<SVGSVGElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const root = svg.current;
    if (!root) return;
    const strokes = [...root.querySelectorAll("line")];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const started = performance.now();

    const rest = () => {
      LINES.forEach((line, i) => place(strokes[i], line.angle, line.end));
    };

    const tick = (now: number) => {
      if (document.hidden) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const t = (now - started) / 1000;
      for (let i = 0; i < LINES.length; i++) {
        const line = LINES[i];
        const drawn = Math.min(1, Math.max(0, (t - i * 0.006) / 0.72));
        const eased = 1 - (1 - drawn) ** 3;
        const breath = 1 + 0.11 * Math.sin(t * 1.15 + i * 0.33) + 0.06 * Math.sin(t * 1.9 + i * 0.81);
        place(strokes[i], line.angle, line.end * eased * breath);
      }
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      setReady(true);
      if (reduce.matches) {
        rest();
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    start();
    reduce.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(frame);
      reduce.removeEventListener("change", start);
    };
  }, []);

  return (
    <svg ref={svg} className={`burst${ready ? "" : " is-waiting"}`} viewBox="-100 -100 200 200" aria-hidden="true">
      {LINES.map((line, i) => {
        const cos = Math.cos(line.angle);
        const sin = Math.sin(line.angle);
        return (
          <line
            key={i}
            x1={(cos * INNER).toFixed(2)}
            y1={(sin * INNER).toFixed(2)}
            x2={(cos * line.end).toFixed(2)}
            y2={(sin * line.end).toFixed(2)}
            className={line.tone}
          />
        );
      })}
    </svg>
  );
}
