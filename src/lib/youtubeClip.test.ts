import { describe, expect, test } from "vitest";
import { sampleEnded, sampleHoldMs } from "./clipWindow";
import { isYoutubeClipUrl, parseYoutubeInput, problemFor, youtubeClipMs, youtubeClipUrl, youtubeVideoId } from "./youtubeClip";

describe("YouTube Clip URLs", () => {
  test("accepts watch, share, Shorts, embed, and bare ids", () => {
    expect(parseYoutubeInput("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("youtube:dQw4w9WgXcQ");
    expect(parseYoutubeInput("https://youtu.be/dQw4w9WgXcQ?t=12")).toBe("youtube:dQw4w9WgXcQ");
    expect(parseYoutubeInput("youtube.com/embed/dQw4w9WgXcQ")).toBe("youtube:dQw4w9WgXcQ");
    expect(parseYoutubeInput("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("youtube:dQw4w9WgXcQ");
    expect(parseYoutubeInput("dQw4w9WgXcQ")).toBe("youtube:dQw4w9WgXcQ");
    expect(parseYoutubeInput("youtube:dQw4w9WgXcQ")).toBe("youtube:dQw4w9WgXcQ");
  });

  test("rejects non-YouTube URLs and short ids", () => {
    expect(parseYoutubeInput("https://example.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseYoutubeInput("https://vimeo.com/123")).toBeNull();
    expect(parseYoutubeInput("not-an-id")).toBeNull();
    expect(parseYoutubeInput("")).toBeNull();
  });

  test("reads the id back from the canonical Clip URL", () => {
    expect(youtubeVideoId("youtube:dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeVideoId("/clips/tos-bridge/video.mp4")).toBeNull();
    expect(isYoutubeClipUrl(youtubeClipUrl("dQw4w9WgXcQ"))).toBe(true);
  });

  test("a sample window is Clip-local time, not the rest of the YouTube video", () => {
    const sourceStartMs = 10_000;
    const line = { startMs: 0, endMs: 2500 };
    expect(youtubeClipMs(10, sourceStartMs)).toBe(0);
    expect(youtubeClipMs(12.5, sourceStartMs)).toBe(2500);
    expect(sampleEnded(youtubeClipMs(12.42, sourceStartMs), line)).toBe(true);
    expect(sampleEnded(youtubeClipMs(11, sourceStartMs), line)).toBe(false);
    expect(sampleHoldMs(line)).toBe(2650);
    expect(sampleHoldMs(line)).toBeLessThan(120_000);
  });
});

describe("A saved YouTube Clip whose video has changed", () => {
  test("says when it is gone or blocked, and stays quiet when YouTube is having trouble", () => {
    expect(problemFor(200)).toBeNull();
    expect(problemFor(404)).toMatch(/no longer on YouTube/);
    expect(problemFor(401)).toMatch(/private/);
    expect(problemFor(503)).toBeNull();
  });
});
