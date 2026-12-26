import { describe, expect, test } from "vitest";
import { peaksForRange, writeLevelAt } from "./waveform";

describe("peaksForRange", () => {
  test("returns a normalised envelope for the requested slice", () => {
    const samples = new Float32Array(1000);
    for (let i = 200; i < 400; i++) samples[i] = i < 300 ? 0.2 : 0.8;
    const peaks = peaksForRange(samples, 1000, 200, 400, 4);
    expect(peaks).toHaveLength(4);
    expect(Math.max(...peaks)).toBe(1);
    expect(peaks[0]).toBeLessThan(peaks[3]);
  });
});

describe("writeLevelAt", () => {
  test("records the live level at the current playhead without wiping earlier slats", () => {
    const start = [0, 0, 0, 0];
    const mid = writeLevelAt(start, 0.4, 0.5);
    const later = writeLevelAt(mid, 0.9, 0.8);
    expect(later[1]).toBe(0.5);
    expect(later[3]).toBe(0.8);
    expect(later[0]).toBe(0);
  });
});
