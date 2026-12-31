import { expect, test } from "vitest";
import { testClip } from "../game/fixtures";
import { packClip } from "./clipFile";
import type { StoredClip } from "./clipLibrary";
import type { Listing } from "./workshop";
import { canPublish, entryProblem, fingerprint, openPublished } from "./workshopFiles";

const portrait = "data:image/png;base64,AAAA";
const entry: StoredClip = {
  clip: { ...testClip, id: "mine-1", videoUrl: "", roomOnly: true, roles: testClip.roles.map((r) => ({ ...r, portrait })) },
  video: new Blob([new Uint8Array(5000).fill(7)], { type: "video/mp4" }),
  stem: new Blob([new Uint8Array(300).fill(3)], { type: "audio/mpeg" }),
};
async function listed(): Promise<{ listing: Listing; file: Blob }> {
  const file = await packClip(entry);
  const { portrait: _p, ...role } = entry.clip.roles[0];
  const id = "0f6c001a-3ae3-4cf9-b564-127edce52037";
  return { file, listing: { id, clip: { ...entry.clip, id: `workshop-${id}`, roles: [role, { ...testClip.roles[1] }] }, language: "en", maker: { name: "Ada", look: 1 }, publishedAt: "", state: "live", file: { url: "", bytes: file.size, hash: await fingerprint(file) } } };
}

test("a downloaded Clip file has the same fingerprint every time", async () => {
  expect(await fingerprint(await packClip(entry))).toBe(await fingerprint(await packClip(structuredClone(entry))));
});

test("opening the published file gives a playable copy that remembers where it came from", async () => {
  const { listing, file } = await listed();
  const copy = await openPublished(listing, file);
  expect(copy.clip).toMatchObject({ id: `workshop-${listing.id}`, workshopId: listing.id, backing: { kind: "stem" } });
  expect(copy.clip.roles[0].portrait).toBe(portrait);
  expect([copy.video?.size, copy.stem?.size]).toEqual([5000, 300]);
  expect(canPublish(copy)).toBe(false);
});

test("a changed file is refused, even at the same size", async () => {
  const { listing, file } = await listed();
  const bytes = new Uint8Array(await file.arrayBuffer());
  bytes[100] ^= 1;
  await expect(openPublished(listing, new Blob([bytes]))).rejects.toThrow("isn't the file Ada published");
  await expect(openPublished(listing, new Blob(["x"]))).rejects.toThrow("isn't the file");
});

test("a video on another device can't be published, nor one too big for a Room", () => {
  expect(canPublish({ clip: entry.clip, elsewhere: true })).toBe(false);
  expect(canPublish(entry)).toBe(true);
  expect(entryProblem(entry)).toBeNull();
  expect(entryProblem({ ...entry, video: { size: 41 * 1024 * 1024 } as Blob })).toContain("41 MB");
});
