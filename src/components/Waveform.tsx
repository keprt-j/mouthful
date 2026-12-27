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
      const tone = getComputedStyle(canvas);
      const originalColor = tone.getPropertyValue("--wave-original").trim() || "#e23b3b";
      const liveColor = tone.getPropertyValue("--wave-live").trim() || "#e8b44b";
      const playheadColor = tone.getPropertyValue("--wave-playhead").trim() || "#e4dcd0";
      if (live?.length) {
        ctx.fillStyle = "rgba(232, 180, 75, 0.2)";
        ctx.fillRect(0, 0, width, height);
      }
      const drawWave = (peaks: number[], color: string) => {
        if (!peaks.length) return;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        const bar = width / peaks.length;
        peaks.forEach((peak, i) => {
          const h = Math.max(2, peak * (height * 0.86));
          const x = i * bar + bar / 2;
          ctx.beginPath();
          ctx.moveTo(x, mid - h / 2);
          ctx.lineTo(x, mid + h / 2);
          ctx.stroke();
        });
      };
      drawWave(original, originalColor);
      if (live) drawWave(live, liveColor);
      const x = Math.max(0, Math.min(1, playhead)) * width;
      ctx.fillStyle = playheadColor;
      ctx.fillRect(x, 0, 2, height);
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [original, live, playhead]);

  return (
    <canvas
      ref={ref}
      className={`wave-canvas${live?.length ? " has-take" : ""}`}
      aria-label="Line waveform"
    />
  );
}
