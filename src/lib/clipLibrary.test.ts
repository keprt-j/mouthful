import { describe, expect, test } from "vitest";
import { createMemoryClipLibrary } from "./clipLibrary";
import { testClip } from "../game/fixtures";

describe("Clip library", () => {
  test("saves a user Clip and lists it later", async () => {
    const library = createMemoryClipLibrary();
    const video = new Blob(["video"], { type: "video/mp4" });
    await library.save({
      clip: { ...testClip, id: "mine-1", title: "My scene", roomOnly: true },
      video,
    });
    const listed = await library.list();
    expect(listed).toHaveLength(1);
    expect(listed[0].clip.title).toBe("My scene");
    const loaded = await library.get("mine-1");
    expect(loaded?.video?.size).toBe(video.size);
  });

  test("saves a YouTube Clip with no video file", async () => {
    const library = createMemoryClipLibrary();
    await library.save({
      clip: { ...testClip, id: "mine-yt", title: "Linked scene", videoUrl: "youtube:dQw4w9WgXcQ", roomOnly: true },
    });
    const loaded = await library.get("mine-yt");
    expect(loaded?.clip.videoUrl).toBe("youtube:dQw4w9WgXcQ");
    expect(loaded?.video).toBeUndefined();
  });

  test("an edited Clip takes the place of the one it came from", async () => {
    const library = createMemoryClipLibrary([{ clip: { ...testClip, id: "mine-1", title: "Before" } }]);
    await library.save({ clip: { ...testClip, id: "mine-2", title: "After" } }, "mine-1");
    expect((await library.list()).map((c) => c.clip.title)).toEqual(["After"]);
  });

  test("replaces a Clip with the same id and can delete it", async () => {
    const library = createMemoryClipLibrary();
    const video = new Blob(["a"], { type: "video/mp4" });
    await library.save({ clip: { ...testClip, id: "mine-1", title: "One" }, video });
    await library.save({ clip: { ...testClip, id: "mine-1", title: "Two" }, video });
    expect((await library.list()).map((c) => c.clip.title)).toEqual(["Two"]);
    await library.remove("mine-1");
    expect(await library.list()).toEqual([]);
  });
});
