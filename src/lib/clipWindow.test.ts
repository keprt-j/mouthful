import { describe, expect, test } from "vitest";
import { sampleEnded, sampleHoldMs, samplePlayed, shouldHearOriginal } from "./clipWindow";
import { testClip } from "@/game/fixtures";

const first = testClip.lines[0]; // Ada, 0–2000
const second = testClip.lines[1]; // Bo, 2500–4500

describe("sampleEnded", () => {
  test("a clock still at 0 has not finished a later sample", () => {
    expect(sampleEnded(0, second)).toBe(false);
  });

  test("playback inside the sample is not over", () => {
    expect(sampleEnded(3000, second)).toBe(false);
  });

  test("playback stops at the sample's end, not the Clip's end", () => {
    expect(sampleEnded(4420, second)).toBe(true);
    expect(sampleEnded(testClip.durationMs, second)).toBe(true);
    expect(sampleEnded(first.endMs, first)).toBe(true);
    expect(sampleEnded(first.endMs - 200, first)).toBe(false);
  });
});

describe("sampleHoldMs", () => {
  test("the hold is the sample length, not the rest of the Clip", () => {
    expect(sampleHoldMs(first)).toBe(2150);
    expect(sampleHoldMs(first)).toBeLessThan(testClip.durationMs);
    expect(sampleHoldMs(second)).toBe(2150);
  });
});

describe("samplePlayed", () => {
  test("sitting on the start frame is not a played sample", () => {
    expect(samplePlayed(second.startMs, second)).toBe(false);
    expect(samplePlayed(0, first)).toBe(false);
  });

  test("reaching the sample end counts as played", () => {
    expect(samplePlayed(second.endMs, second)).toBe(true);
    expect(samplePlayed(second.startMs + 400, second)).toBe(true);
  });
});

describe("shouldHearOriginal", () => {
  test("the original plays once, then Record again does not offer it", () => {
    expect(shouldHearOriginal(false, false)).toBe(true);
    expect(shouldHearOriginal(true, false)).toBe(false);
    expect(shouldHearOriginal(false, true)).toBe(false);
    expect(shouldHearOriginal(true, true)).toBe(false);
  });
});
