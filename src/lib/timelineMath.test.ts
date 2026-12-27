import { describe, expect, test } from "vitest";
import { dragSpan } from "./timelineMath";

const line = { startMs: 1000, endMs: 3000 };

describe("dragging a line on the timeline", () => {
  test("moving the body keeps its length", () => {
    expect(dragSpan(line, "body", 500, 10_000)).toEqual({ startMs: 1500, endMs: 3500 });
  });

  test("the body stops at both ends of the video", () => {
    expect(dragSpan(line, "body", -5000, 10_000)).toEqual({ startMs: 0, endMs: 2000 });
    expect(dragSpan(line, "body", 50_000, 10_000)).toEqual({ startMs: 8000, endMs: 10_000 });
  });

  test("an edge cannot cross the other edge", () => {
    expect(dragSpan(line, "start", 9000, 10_000)).toEqual({ startMs: 2920, endMs: 3000 });
    expect(dragSpan(line, "end", -9000, 10_000)).toEqual({ startMs: 1000, endMs: 1080 });
  });
});
