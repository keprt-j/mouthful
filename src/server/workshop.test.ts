import { expect, test } from "vitest";
import { testClip } from "../game/fixtures";
import { scriptOf } from "../game/script";
import type { Clip } from "../game/types";
import { copyOf, MAX_PUBLISHED, MAX_VIDEO_BYTES } from "../lib/workshop";
import { createMemoryWorkshopStore, createWorkshop, MAX_PER_HOUR, MAX_SENDING, type Visitor } from "./workshop";
import { workshopRoute } from "./workshopRoutes";

const who = (id: string, reviewer = false): Visitor => ({ id, persona: { name: id, look: 1 }, reviewer });
const [ada, bo, cy, di, mod] = [who("ada"), who("bo"), who("cy"), who("di"), who("mod", true)];
const clip = (n = 1, over: Partial<Clip> = {}): Clip => ({ ...testClip, id: `mine-${n}`, title: `Scene ${n}`, videoUrl: "youtube:dQw4w9WgXcQ", roomOnly: true, lines: [{ ...testClip.lines[0], text: `Line number ${n}` }], ...over });

function setup() {
  const store = createMemoryWorkshopStore();
  let clock = Date.UTC(2026, 11, 30);
  const shop = createWorkshop(store, { now: () => new Date((clock += 400_000)) });
  const publish = async (by = ada, c = clip()) => {
    const done = await shop.publish(by, c, "en");
    if (!done.ok) throw new Error(done.error);
    return done.listing;
  };
  return { store, shop, publish };
}

test("a published Clip can be found by its words and language", async () => {
  const { shop, publish } = setup();
  await publish(ada, clip(1, { title: "Café fight" }));
  await shop.publish(bo, clip(2), "fr");
  expect((await shop.browse({ q: "cafe FIGHT" })).listings.map((l) => l.maker.name)).toEqual(["ada"]);
  expect((await shop.browse({ q: "number 2" })).total).toBe(1);
  expect((await shop.browse({ language: "fr" })).total).toBe(1);
  expect((await shop.browse({})).languages.sort()).toEqual(["en", "fr"]);
  expect(JSON.stringify(await shop.browse({}))).not.toContain("owner");
});

test("publishing needs a chosen name, a YouTube Clip and a language", async () => {
  const { shop } = setup();
  expect((await shop.publish({ ...ada, persona: null }, clip(), "en")).ok).toBe(false);
  expect((await shop.publish(ada, clip(1, { videoUrl: "" }), "en")).ok).toBe(false);
  expect((await shop.publish(ada, clip(), "xx")).ok).toBe(false);
  expect((await shop.publish(ada, clip(1, { lines: [{ ...testClip.lines[0], text: "a".repeat(301) }] }), "en")).ok).toBe(false);
});

test("a copy keeps its origin, and can't be published again", async () => {
  const { shop, publish } = setup();
  const listing = await publish(ada);
  const copy = scriptOf(copyOf(listing))!;
  expect(copy).toMatchObject({ workshopId: listing.id });
  expect((await shop.publish(bo, copy, "en")).ok).toBe(false);
  expect((await shop.publish(bo, clip(1, { id: "other" }), "en")).ok).toBe(false);
});

test("there are limits per hour and per account", async () => {
  const fast = createWorkshop(createMemoryWorkshopStore());
  const tries = await Promise.all(Array.from({ length: MAX_PER_HOUR + 1 }, (_, i) => fast.publish(ada, clip(i), "en")));
  expect(tries.filter((t) => t.ok)).toHaveLength(MAX_PER_HOUR);
  const { shop, publish } = setup();
  for (let i = 0; i < MAX_PUBLISHED; i++) await publish(ada, clip(i));
  expect((await shop.publish(ada, clip(99), "en")).ok).toBe(false);
});

test("three different reporters hide a Clip until a reviewer decides", async () => {
  const { shop, publish } = setup();
  const { id } = await publish();
  expect((await shop.report(ada, id, "spam", "")).ok).toBe(false);
  await shop.report(bo, id, "spam", "");
  await shop.report(bo, id, "spam", "");
  await shop.report(cy, id, "hateful", "rude");
  expect((await shop.browse({})).total).toBe(1);
  await shop.report(di, id, "spam", "");
  expect((await shop.browse({})).total).toBe(0);
  expect(await shop.open(id, bo)).toBeNull();
  expect((await shop.open(id, ada))?.state).toBe("hidden");
  expect(await shop.review(bo)).toBeNull();
  expect((await shop.decide(bo, id, "keep")).ok).toBe(false);
  expect((await shop.review(mod))?.reported[0].reports).toHaveLength(3);

  await shop.decide(mod, id, "keep");
  for (const r of [bo, cy, di]) await shop.report(r, id, "spam", "");
  expect((await shop.browse({})).total).toBe(1);
  await shop.decide(mod, id, "remove");
  expect((await shop.browse({})).total).toBe(0);
  expect((await shop.publish(ada, clip(), "en")).ok).toBe(false);
});

test("blocking a maker takes down all their Clips and stops them publishing", async () => {
  const { shop, publish } = setup();
  const { id } = await publish();
  await publish(ada, clip(2));
  expect(await shop.makerClips(bo, id)).toBeNull();
  expect(await shop.makerClips(mod, id)).toBe(2);
  await shop.decide(mod, id, "block");
  expect((await shop.browse({})).total).toBe(0);
  expect((await shop.publish(ada, clip(3), "en")).ok).toBe(false);
  await shop.unblock(mod, "ada");
  expect((await shop.publish(ada, clip(3), "en")).ok).toBe(true);
});

test("only the maker removes a Clip, and a reported one waits for review", async () => {
  const { shop, publish } = setup();
  const one = await publish();
  const two = await publish(ada, clip(2));
  expect((await shop.remove(bo, one.id)).ok).toBe(false);
  await shop.remove(ada, one.id);
  await shop.report(bo, two.id, "spam", "");
  await shop.remove(ada, two.id);
  expect((await shop.browse({})).total).toBe(0);
  expect((await shop.mine(ada)).listings.map((l) => l.state)).toEqual(["hidden"]);
});

test("renames and deleted accounts carry over, and everything survives a restart", async () => {
  const { store, shop, publish } = setup();
  await publish();
  await publish(bo, clip(2));
  await shop.renamed("ada", { name: "Loud Ada", look: 2 });
  await shop.forget("bo");
  expect((await createWorkshop(store).browse({})).listings.map((l) => l.maker.name)).toEqual(["Loud Ada"]);
});

const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(100)]);
const fileClip = (n = 1) => clip(n, { videoUrl: "" });

test("video files are refused unless the server turns them on, before any of the upload is read", async () => {
  const shop = createWorkshop(createMemoryWorkshopStore());
  let read = false;
  const url = new URL("http://x/api/workshop/uploads/video");
  const sent = await workshopRoute(shop, ada, "POST", url, async () => ({}), { size: mp4.length, read: async () => ((read = true), mp4) });
  expect(sent.status).toBe(403);
  expect(read).toBe(false);
  expect(await shop.publish(ada, fileClip(), "en")).toMatchObject({ ok: false, status: 403 });
  expect((await shop.publish(ada, clip(), "en")).ok).toBe(true);
});

test("a video that was uploaded can be published once video files are on", async () => {
  const shop = createWorkshop(createMemoryWorkshopStore(), { videos: true });
  const sent = await shop.upload(ada, "video", mp4.length, async () => mp4);
  if (!sent.ok) throw new Error(sent.error);
  const done = await shop.publish(ada, fileClip(), "en", { video: sent.upload });
  expect(done).toMatchObject({ ok: true, listing: { files: { bytes: mp4.length } } });
});

test("an upload takes its place before it's read, and gives it back however it ends", async () => {
  const shop = createWorkshop(createMemoryWorkshopStore(), { videos: true });
  const ends: ((b: Buffer | null) => void)[] = [];
  const fails: (() => void)[] = [];
  const slow = () => new Promise<Buffer | null>((resolve, reject) => (ends.push(resolve), fails.push(() => reject(new Error("cut off")))));
  const people = Array.from({ length: 20 }, (_, i) => who(`p${i}`));
  const all = people.map((p) => shop.upload(p, "video", MAX_VIDEO_BYTES, slow));
  const refused = await Promise.all(all.slice(MAX_SENDING));
  expect(ends).toHaveLength(MAX_SENDING);
  expect(refused.every((r) => !r.ok && r.status === 503)).toBe(true);
  expect(await shop.upload(people[0], "video", 1, slow)).toMatchObject({ ok: false, status: 409 });

  ends[0](null);
  fails[1]();
  expect((await all[0]).ok).toBe(false);
  await expect(all[1]).rejects.toThrow("cut off");
  expect((await shop.upload(ada, "video", mp4.length, async () => mp4)).ok).toBe(true);
  expect((await shop.upload(bo, "video", mp4.length, async () => mp4)).ok).toBe(true);
  // Uploaded but not published yet still counts, though the same person can send the next part.
  expect(await shop.upload(cy, "video", mp4.length, async () => mp4)).toMatchObject({ ok: false, status: 503 });
  expect((await shop.upload(ada, "video", mp4.length, async () => mp4)).ok).toBe(true);
});

test("an abandoned upload gives its place back after a while", async () => {
  let clock = 0;
  const shop = createWorkshop(createMemoryWorkshopStore(), { videos: true, now: () => new Date(clock) });
  for (const p of [ada, bo]) await shop.upload(p, "video", mp4.length, async () => mp4);
  expect((await shop.upload(cy, "video", mp4.length, async () => mp4)).ok).toBe(false);
  clock = 3 * 60_000;
  expect((await shop.upload(cy, "video", mp4.length, async () => mp4)).ok).toBe(true);
});
