import { describe, expect, test } from "vitest";
import { testClip } from "../game/fixtures";
import type { Clip } from "../game/types";
import { createMemoryWorkshopStore, createWorkshopService, HIDE_AFTER_REPORTS } from "./workshop";

const youtube: Clip = { ...testClip, id: "mine-1", videoUrl: "youtube:dQw4w9WgXcQ", roomOnly: true };
const ada = { id: "ada", name: "Ada", picked: true };
const bo = { id: "bo", name: "Bo", picked: true };

function setup(youtubeGone: string | null = null) {
  const store = createMemoryWorkshopStore();
  return { workshop: createWorkshopService(store, async () => youtubeGone), store };
}

const publishYoutube = (workshop: ReturnType<typeof setup>["workshop"], person = ada, over: Record<string, unknown> = {}) =>
  workshop.publish(person, { clip: youtube, language: "en", ageRating: "all", ...over });

describe("Publishing", () => {
  test("a YouTube Clip is listed as its Script, under the name the publisher picked", async () => {
    const { workshop } = setup();
    const done = await publishYoutube(workshop);
    expect(done.ok).toBe(true);
    const [listed] = await workshop.browse();
    expect(listed).toMatchObject({ ownerName: "Ada", kind: "youtube", language: "en", ageRating: "all", version: 1 });
    expect(listed.clip.videoUrl).toBe("youtube:dQw4w9WgXcQ");
    expect(listed.fileUrl).toBe("");
  });

  test("publishing needs a picked name, a language, and an age rating", async () => {
    const { workshop } = setup();
    expect((await workshop.publish({ ...ada, picked: false }, { clip: youtube, language: "en", ageRating: "all" })).ok).toBe(false);
    expect((await publishYoutube(workshop, ada, { language: "klingon" })).ok).toBe(false);
    expect((await publishYoutube(workshop, ada, { ageRating: "PG" })).ok).toBe(false);
  });

  test("a Video file Clip is listed with its size and a link, and never with a hosted video", async () => {
    const { workshop } = setup();
    const file: Clip = { ...testClip, id: "mine-2", videoUrl: "", roomOnly: true };
    expect((await workshop.publish(ada, { clip: file, language: "en", ageRating: "16+" })).ok).toBe(false);
    const done = await workshop.publish(ada, {
      clip: file,
      language: "en",
      ageRating: "16+",
      fileUrl: "https://example.com/clips/scene.mp4",
      fileBytes: 12_000_000,
    });
    expect(done.ok).toBe(true);
    const listed = (await workshop.browse())[0];
    expect(listed).toMatchObject({ kind: "file", fileUrl: "https://example.com/clips/scene.mp4", fileBytes: 12_000_000 });
    expect(listed.clip.videoUrl).toBe("");
  });

  test("a gone YouTube video cannot be published", async () => {
    const { workshop } = setup("This video is no longer on YouTube.");
    expect(await publishYoutube(workshop)).toMatchObject({ ok: false });
    expect(await workshop.browse()).toEqual([]);
  });

  test("publishing the same Clip again is a new version", async () => {
    const { workshop } = setup();
    await publishYoutube(workshop);
    const again = await publishYoutube(workshop, ada, { clip: { ...youtube, title: "Test Scene, cut" }, changeNote: "Shorter lines" });
    expect(again.listing?.version).toBe(2);
    expect(again.listing?.changeNote).toBe("Shorter lines");
    expect((await workshop.browse())[0].clip.title).toBe("Test Scene, cut");
  });

  test("only the publisher can remove a Clip", async () => {
    const { workshop } = setup();
    const { listing } = await publishYoutube(workshop);
    expect((await workshop.unpublish("bo", listing!.id)).ok).toBe(false);
    expect((await workshop.unpublish("ada", listing!.id)).ok).toBe(true);
    expect(await workshop.browse()).toEqual([]);
  });
});

describe("Browsing", () => {
  test("anyone can search and filter, and 18+ stays hidden until asked for", async () => {
    const { workshop } = setup();
    await publishYoutube(workshop);
    await publishYoutube(workshop, bo, { clip: { ...youtube, id: "mine-bo", title: "Night Bus" }, language: "ja", ageRating: "18+" });
    expect((await workshop.browse()).map((l) => l.clip.title)).toEqual(["Test Scene"]);
    expect((await workshop.browse({ mature: true, age: "18+" })).map((l) => l.clip.title)).toEqual(["Night Bus"]);
    expect((await workshop.browse({ q: "ada" })).map((l) => l.ownerName)).toEqual(["Ada"]);
    expect((await workshop.browse({ language: "ja", mature: true })).map((l) => l.language)).toEqual(["ja"]);
  });
});

describe("Reports and upvotes", () => {
  test("enough reports hide a Clip from everyone but its publisher", async () => {
    const { workshop } = setup();
    const { listing } = await publishYoutube(workshop);
    for (let i = 0; i < HIDE_AFTER_REPORTS; i++) {
      expect((await workshop.report(listing!.id, `reporter-${i}xx`, "age")).ok).toBe(true);
    }
    expect(await workshop.browse()).toEqual([]);
    expect(await workshop.open(listing!.id)).toBeNull();
    expect((await workshop.open(listing!.id, "ada"))?.hidden).toBe(true);
    expect((await workshop.report(listing!.id, "reporter-0xx", "age")).ok).toBe(false);
  });

  test("an upvote can be taken back", async () => {
    const { workshop } = setup();
    const { listing } = await publishYoutube(workshop);
    expect(await workshop.upvote(listing!.id, "visitor-1")).toMatchObject({ ok: true, upvotes: 1, voted: true });
    expect(await workshop.upvote(listing!.id, "visitor-1")).toMatchObject({ ok: true, upvotes: 0, voted: false });
  });
});

describe("Packs", () => {
  test("a Pack holds several of the publisher's Clips", async () => {
    const { workshop } = setup();
    const one = (await publishYoutube(workshop)).listing!;
    const two = (await publishYoutube(workshop, ada, { clip: { ...youtube, id: "mine-2", title: "Second" } })).listing!;
    expect((await workshop.publishPack(ada, { title: "A", listingIds: [one.id], language: "en", ageRating: "all" })).ok).toBe(false);
    const made = await workshop.publishPack(ada, { title: "Night set", listingIds: [one.id, two.id], language: "en", ageRating: "all" });
    expect(made.ok).toBe(true);
    const opened = await workshop.openPack(made.pack!.id);
    expect(opened?.listings.map((l) => l.clip.title).sort()).toEqual(["Second", "Test Scene"]);
    expect((await workshop.unpublishPack("bo", made.pack!.id)).ok).toBe(false);
    expect((await workshop.unpublishPack("ada", made.pack!.id)).ok).toBe(true);
  });
});
