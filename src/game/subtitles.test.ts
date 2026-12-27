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

  test("collapses YouTube auto-caption karaoke VTT into one line per phrase", () => {
    const cues = parseSubtitles(`WEBVTT

00:00:03.600 --> 00:00:11.350 align:start position:0%
 
oh<00:00:03.879><c> my</c><00:00:04.279><c> God</c>

00:00:11.350 --> 00:00:11.360 align:start position:0%
 
 

00:00:11.360 --> 00:00:15.230 align:start position:0%
 
lose<00:00:12.360><c> please</c>

00:00:15.230 --> 00:00:15.240 align:start position:0%
lose please

00:00:15.240 --> 00:00:20.429 align:start position:0%
lose please
this<00:00:16.240><c> my</c><00:00:16.480><c> mom</c>
`);
    expect(cues.map((c) => c.text)).toEqual(["oh my God", "lose please", "this my mom"]);
  });

  test("peels a YouTube caption that still shows the previous line", () => {
    const cues = parseSubtitles(`WEBVTT

00:00:25.320 --> 00:00:27.189
Stream why you try not to laugh bro

00:00:27.199 --> 00:00:28.109
Stream why you try not to laugh bro
that's
`);
    expect(cues.map((c) => c.text)).toEqual(["Stream why you try not to laugh bro", "that's"]);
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
