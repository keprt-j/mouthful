"use client";

import { useEffect, useRef } from "react";

/** Dual waveform: original line underneath, live mic on top, playhead on top. */
export function Waveform({
  original,
  live,
  playhead,
}: {
  original: number[];
  live: number[] | null;
  playhead: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const mid = height / 2;
      const drawWave = (peaks: number[], color: string) => {
        if (!peaks.length) return;
        ctx.fillStyle = color;
        const bar = width / peaks.length;
        peaks.forEach((peak, i) => {
          const h = Math.max(2, peak * (height * 0.86));
          ctx.fillRect(i * bar, mid - h / 2, Math.max(1, bar - 1), h);
        });
      };
      drawWave(original, "#888");
      if (live) drawWave(live, "#111");
      const x = Math.max(0, Math.min(1, playhead)) * width;
      ctx.fillStyle = "#111";
      ctx.fillRect(x, 0, 2, height);
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [original, live, playhead]);

  return <canvas ref={ref} className="wave-canvas" aria-label="Line waveform" />;
}
