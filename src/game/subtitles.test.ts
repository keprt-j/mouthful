import { describe, expect, test } from "vitest";
import { cuesToClipParts, parseSubtitles } from "./subtitles";

describe("parseSubtitles", () => {
  test("reads SRT cues with comma milliseconds", () => {
    const cues = parseSubtitles("1\n00:00:01,000 --> 00:00:02,500\nHello there\n");
    expect(cues).toEqual([{ startMs: 1000, endMs: 2500, speaker: null, text: "Hello there" }]);
  });

  test("reads WebVTT voice tags as speakers", () => {
    const cues = parseSubtitles("WEBVTT\n\n00:01.000 --> 00:02.000\n<v Ada>Hi Bo</v>\n");
    expect(cues[0]).toEqual({ startMs: 1000, endMs: 2000, speaker: "Ada", text: "Hi Bo" });
  });

  test("reads a leading 'Name:' as the speaker", () => {
    const cues = parseSubtitles("1\n00:00:00,000 --> 00:00:01,000\nBO: Hey!\n");
    expect(cues[0].speaker).toBe("BO");
    expect(cues[0].text).toBe("Hey!");
  });

  test("joins multi-line cues and drops empty blocks", () => {
    const cues = parseSubtitles("1\n00:00:00,000 --> 00:00:01,000\nOne\nTwo\n\nNOTE nothing\n");
    expect(cues).toHaveLength(1);
    expect(cues[0].text).toBe("One Two");
  });
});

describe("cuesToClipParts", () => {
  test("makes one Role per speaker and Lines pointing at them", () => {
    const { roles, lines } = cuesToClipParts([
      { startMs: 0, endMs: 900, speaker: "Ada", text: "Hi" },
      { startMs: 1000, endMs: 1900, speaker: "Bo", text: "Hey" },
      { startMs: 2000, endMs: 2900, speaker: "Ada", text: "Bye" },
    ]);
    expect(roles.map((r) => r.name)).toEqual(["Ada", "Bo"]);
    expect(lines.map((l) => l.roleId)).toEqual(["r1", "r2", "r1"]);
  });
});
