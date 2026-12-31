"use client";

import { useEffect, useRef } from "react";

/** Dual waveform: original line underneath, live mic on top, playhead on top. */
export function Waveform({
  original,
  live,
  playhead,
  playheadRef,
  moving,
}: {
  original: number[];
  live: number[] | null;
  playhead: number;
  playheadRef?: { current: number };
  moving?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef(live);
  liveRef.current = live;
  const playheadNow = useRef(playhead);
  playheadNow.current = playheadRef?.current ?? playhead;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let frame = 0;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const nextW = Math.max(1, Math.floor(width * dpr));
      const nextH = Math.max(1, Math.floor(height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const mid = height / 2;
      const tone = getComputedStyle(canvas);
      const originalColor = tone.getPropertyValue("--wave-original").trim() || "#e23b3b";
      const liveColor = tone.getPropertyValue("--wave-live").trim() || "#e8b44b";
      const playheadColor = tone.getPropertyValue("--wave-playhead").trim() || "#e4dcd0";
      const peaks = liveRef.current;
      if (peaks?.length) {
        ctx.fillStyle = "rgba(232, 180, 75, 0.2)";
        ctx.fillRect(0, 0, width, height);
      }
      const drawWave = (values: number[], color: string) => {
        if (!values.length) return;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        const bar = width / values.length;
        values.forEach((peak, i) => {
          const h = Math.max(2, peak * (height * 0.86));
          const x = i * bar + bar / 2;
          ctx.beginPath();
          ctx.moveTo(x, mid - h / 2);
          ctx.lineTo(x, mid + h / 2);
          ctx.stroke();
        });
      };
      drawWave(original, originalColor);
      if (peaks) drawWave(peaks, liveColor);
      const x = Math.max(0, Math.min(1, playheadRef ? playheadRef.current : playheadNow.current)) * width;
      ctx.fillStyle = playheadColor;
      ctx.fillRect(x, 0, 2, height);
    };
    const loop = () => {
      draw();
      frame = playheadRef && moving ? requestAnimationFrame(loop) : 0;
    };
    draw();
    if (playheadRef && moving) frame = requestAnimationFrame(loop);
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [original, live, playhead, playheadRef, moving]);

  return (
    <canvas
      ref={ref}
      className={`wave-canvas${live?.length ? " has-take" : ""}`}
      aria-label="Line waveform"
    />
  );
}
