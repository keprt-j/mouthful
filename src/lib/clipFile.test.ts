import { describe, expect, test } from "vitest";
import { testClip } from "../game/fixtures";
import type { Clip } from "../game/types";
import { clipFileName, packClip, unpackClip } from "./clipFile";

const mp4 = new Blob([new Uint8Array([0, 0, 0, 16]), "ftypisom", new Uint8Array(400).fill(7)], { type: "video/mp4" });
const webm = new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]), new Uint8Array(400).fill(9)], { type: "video/webm" });
const mine: Clip = { ...testClip, id: "mine-1", videoUrl: "", roomOnly: true };
const linked: Clip = { ...mine, videoUrl: "youtube:jNQXAC9IVRw", sourceStartMs: 4000 };
const raw = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())];

describe("Clip files", () => {
  test.each([
    ["MP4", mp4],
    ["WebM", webm],
  ])("an %s comes back with the same video and script", async (_, video) => {
    const packed = await packClip({ clip: mine, video });
    expect(packed.type).toBe(video.type);
    expect((await raw(packed)).slice(0, video.size)).toEqual(await raw(video));
    const back = await unpackClip(packed);
    expect(back?.clip.lines).toEqual(testClip.lines);
    expect(back?.clip.roles).toEqual(testClip.roles);
    expect(back?.stem).toBeUndefined();
    expect(await raw(back!.video!)).toEqual(await raw(video));
  });

  test("the added MP4 box covers exactly the bytes that were added", async () => {
    const packed = await packClip({ clip: mine, video: mp4 });
    const box = new DataView(await packed.slice(mp4.size).arrayBuffer());
    expect(box.getUint32(0)).toBe(packed.size - mp4.size);
  });

  test("a music track travels with the video", async () => {
    const stem = new Blob(["la la la"], { type: "audio/wav" });
    const back = await unpackClip(await packClip({ clip: { ...mine, backing: { kind: "stem", url: "" } }, video: mp4, stem }));
    expect(back?.clip.backing.kind).toBe("stem");
    expect(back?.stem?.type).toBe("audio/wav");
    expect(await back?.stem?.text()).toBe("la la la");
  });

  test("a YouTube Clip is only its script", async () => {
    const packed = await packClip({ clip: linked });
    expect(packed.type).toBe("application/json");
    const back = await unpackClip(packed);
    expect(back?.video).toBeUndefined();
    expect(back?.clip.videoUrl).toBe("youtube:jNQXAC9IVRw");
    expect(back?.clip.sourceStartMs).toBe(4000);
  });

  test("an ordinary video or JSON file is not a Clip file", async () => {
    expect(await unpackClip(mp4)).toBeNull();
    expect(await unpackClip(new Blob(['{"hello":1}']))).toBeNull();
    expect(await unpackClip(new Blob([]))).toBeNull();
  });

  test("a file cut short in transit is not a Clip file", async () => {
    const packed = await packClip({ clip: mine, video: mp4 });
    expect(await unpackClip(packed.slice(0, packed.size - 5))).toBeNull();
    expect(await unpackClip(packed.slice(packed.size - 20))).toBeNull();
  });

  test("refuses a script a Room would refuse, and drops anything unexpected", async () => {
    expect(await unpackClip(await packClip({ clip: { ...mine, lines: [] }, video: mp4 }))).toBeNull();
    const odd = { ...mine, sourcePlayerId: "p1", roles: mine.roles.map((r) => ({ ...r, color: "url(https://x.test)", portrait: "https://x.test/spy.png" })) };
    const back = await unpackClip(await packClip({ clip: odd, video: mp4 }));
    expect(back?.clip.sourcePlayerId).toBeUndefined();
    expect(back?.clip.roles.every((r) => /^#/.test(r.color) && !r.portrait)).toBe(true);
  });

  test("names the download after the Clip", () => {
    expect(clipFileName({ clip: { ...mine, title: 'Who? What/Where: "Now"' }, video: mp4 })).toBe("Who What Where Now - Mouthful Clip.mp4");
    expect(clipFileName({ clip: mine, video: webm })).toMatch(/\.webm$/);
    expect(clipFileName({ clip: linked })).toMatch(/\.json$/);
  });
});
