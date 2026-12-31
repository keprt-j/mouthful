import { expect, test } from "vitest";
import { testClip } from "../game/fixtures";
import { scriptOf } from "../game/script";
import type { Clip } from "../game/types";
import { copyOf, MAX_PUBLISHED } from "../lib/workshop";
import { createContact, createMemoryContactStore } from "./contact";
import { createMemoryWorkshopStore, createWorkshop, MAX_PER_HOUR, type Visitor } from "./workshop";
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

const DRIVE = "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view";
const file = (over = {}) => ({ url: `${DRIVE}?usp=sharing`, bytes: 5_000_000, hash: "a".repeat(64), ...over });
const fileClip = (n = 1, over: Partial<Clip> = {}) => clip(n, { videoUrl: "", ...over });
const JPEG = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64")}`;

test("a Video file Clip is listed with its link, size and picture, and can be filtered", async () => {
  const { shop, publish } = setup();
  await publish(bo, clip(2));
  const done = await shop.publish(ada, fileClip(), "en", file(), JPEG);
  if (!done.ok) throw new Error(done.error);
  expect(done.listing).toMatchObject({ file: { url: DRIVE, bytes: 5_000_000 }, still: `/api/workshop/${done.listing.id}/still`, clip: { videoUrl: "" } });
  expect((await shop.still(done.listing.id))?.type).toBe("image/jpeg");
  expect((await shop.browse({ source: "file" })).listings.map((l) => l.id)).toEqual([done.listing.id]);
  expect((await shop.browse({ source: "youtube" })).total).toBe(1);
});

test("a Video file Clip needs a link we know, a fingerprint, and a size a Room could play", async () => {
  const { shop } = setup();
  for (const bad of [undefined, file({ url: "https://evil.com/x.mp4" }), file({ hash: "nope" }), file({ bytes: 0 }), file({ bytes: 1e9 }), file({ bytes: "5" })]) expect((await shop.publish(ada, fileClip(), "en", bad)).ok).toBe(false);
  // A picture that isn't one is left out, and the Clip still goes up.
  const done = await shop.publish(ada, fileClip(), "en", file(), `data:image/jpeg;base64,${Buffer.from("<script>").toString("base64")}`);
  expect(done).toMatchObject({ ok: true });
  expect(done.ok && done.listing.still).toBeUndefined();
});

test("the same file, or the same Clip saved again, can't be listed twice", async () => {
  const { shop } = setup();
  await shop.publish(ada, fileClip(), "en", file());
  expect(await shop.publish(bo, fileClip(9), "en", file())).toMatchObject({ ok: false, status: 409 });
  expect(await shop.publish(bo, fileClip(1, { id: "again" }), "en", file({ hash: "b".repeat(64) }))).toMatchObject({ ok: false, status: 409 });
  expect((await shop.publish(bo, fileClip(3), "en", file({ hash: "c".repeat(64) }))).ok).toBe(true);
});

test("only its maker can move a link, and the fingerprint stays", async () => {
  const { shop } = setup();
  const done = await shop.publish(ada, fileClip(), "en", file());
  if (!done.ok) throw new Error(done.error);
  const { id } = done.listing;
  const moved = "https://www.dropbox.com/scl/fi/abc/x.mp4?rlkey=k&dl=0";
  expect((await shop.relink(bo, id, moved)).ok).toBe(false);
  expect((await shop.relink(ada, id, "https://evil.com")).ok).toBe(false);
  expect(await shop.relink(ada, id, moved)).toMatchObject({ ok: true, listing: { file: { url: moved, hash: "a".repeat(64) } } });
});

test("hiding a Clip hides its picture from the public, and taking it down erases the picture and link", async () => {
  const { shop } = setup();
  const done = await shop.publish(ada, fileClip(), "en", file(), JPEG);
  if (!done.ok) throw new Error(done.error);
  const { id } = done.listing;
  for (const r of [bo, cy, di]) await shop.report(r, id, "broken", "");
  expect(await shop.still(id)).toBeNull();
  expect((await shop.review(mod))?.reported[0].listing.still).toBe(JPEG);
  await shop.decide(mod, id, "remove");
  const gone = (await shop.mine(ada)).listings[0];
  expect(gone.still).toBeUndefined();
  expect(gone.file?.url).toBe("");
  expect((await shop.publish(bo, fileClip(5), "en", file())).ok).toBe(false);
});

test("reviewers see how much waits, and nobody else can reach the review or messages", async () => {
  const { shop, publish } = setup();
  const contact = createContact(createMemoryContactStore());
  const go = (by: Visitor | null, method: string, path: string) => workshopRoute(shop, contact, by, method, new URL(`http://x/api/workshop/${path}`), async () => ({}));
  const { id } = await publish();
  await shop.report(bo, id, "spam", "");
  await contact.send("ip", { topic: "other", message: "Hello, I have a question." });
  expect((await go(mod, "GET", "mine")).body).toMatchObject({ waiting: 2 });
  expect((await go(ada, "GET", "mine")).body).not.toHaveProperty("waiting");
  expect((await go(ada, "GET", "review")).status).toBe(404);
  expect((await go(null, "GET", "review")).status).toBe(401);
  const review = (await go(mod, "GET", "review")).body as { messages: { id: string }[] };
  expect(review.messages).toHaveLength(1);
  expect((await go(ada, "DELETE", `messages/${review.messages[0].id}`)).status).toBe(403);
  expect((await go(mod, "DELETE", `messages/${review.messages[0].id}`)).status).toBe(200);
});
