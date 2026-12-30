import { describe, expect, test } from "vitest";
import { testClip } from "../game/fixtures";
import type { Clip } from "../game/types";
import { createAccountService, createMemoryAccountStore, hashKey, MAX_ACCOUNT_CLIPS, type RoomDub } from "./accounts";

const youtube: Clip = { ...testClip, id: "mine-1", videoUrl: "youtube:dQw4w9WgXcQ", roomOnly: true };

function setup() {
  const { store, files } = createMemoryAccountStore({ "ada-token": { id: "ada", name: "Ada" }, "bo-token": { id: "bo", name: "Bo" } });
  return { accounts: createAccountService(store), files };
}

function roomDub(over: Partial<RoomDub> = {}): RoomDub {
  return {
    id: "dub-1",
    clip: testClip,
    assignments: { a: "p1", b: "p2" },
    voices: [
      { playerId: "p1", name: "Ada", keyHash: hashKey("ada-key") },
      { playerId: "p2", name: "Bo", keyHash: hashKey("bo-key") },
    ],
    takes: [
      { lineId: "l1", playerId: "p1", url: "/media/takes/ABCD/one.webm", delayMs: 40 },
      { lineId: "l2", playerId: "p2", url: "/media/takes/ABCD/two.webm", delayMs: 0 },
    ],
    read: async (take) => ({ bytes: Buffer.from(take.lineId), ext: ".webm", type: "audio/webm" }),
    ...over,
  };
}

test("people pick their own name, and the server tidies and checks it", async () => {
  const { accounts } = setup();
  expect(await accounts.setPersona("ada", "  Loud   Ada ", 7)).toEqual({ ok: true });
  expect(await accounts.person("ada-token")).toEqual({ id: "ada", name: "Loud Ada" });
  expect(await accounts.setPersona("ada", " a ", 7)).toMatchObject({ ok: false });
  expect(await accounts.setPersona("ada", "Ada", -1)).toMatchObject({ ok: false });
  expect((await accounts.person("bo-token"))?.name).toBe("Bo");
});

describe("Clips in an account", () => {
  test("only the Script of a video file Clip is saved, never an address for its video", async () => {
    const { accounts } = setup();
    const file: Clip = { ...testClip, id: "mine-2", videoUrl: "blob:http://localhost/123", backing: { kind: "stem", url: "blob:x" }, roomOnly: true };
    expect(await accounts.saveClips("ada", [file])).toEqual({ ok: true });
    const [saved] = await accounts.clips("ada");
    expect(saved.clip).toMatchObject({ id: "mine-2", title: "Test Scene", videoUrl: "", backing: { kind: "duck" } });
  });

  test("one person's Clips are not another's", async () => {
    const { accounts } = setup();
    await accounts.saveClips("ada", [youtube]);
    expect(await accounts.clips("bo")).toEqual([]);
  });

  test("a deleted Clip is remembered as deleted, and saving it again brings it back", async () => {
    const { accounts } = setup();
    await accounts.saveClips("ada", [youtube]);
    await accounts.removeClips("ada", ["mine-1", "never-saved"]);
    expect(await accounts.clips("ada")).toEqual([{ id: "mine-1", clip: null }]);
    await accounts.saveClips("ada", [youtube]);
    expect((await accounts.clips("ada"))[0].clip?.title).toBe("Test Scene");
  });

  test("things that aren't Clips, and more Clips than an account holds, are refused", async () => {
    const { accounts } = setup();
    expect((await accounts.saveClips("ada", [{ nope: true }])).ok).toBe(false);
    expect((await accounts.saveClips("ada", [null])).ok).toBe(false);
    const many = Array.from({ length: MAX_ACCOUNT_CLIPS + 1 }, (_, i) => ({ ...youtube, id: `mine-${i}` }));
    expect((await accounts.saveClips("ada", many)).ok).toBe(false);
    expect(await accounts.clips("ada")).toEqual([]);
  });
});

describe("kept Dubs", () => {
  test("a kept Dub comes back with its Script, cast and playable Takes", async () => {
    const { accounts } = setup();
    expect(await accounts.keepDub("ada", roomDub())).toEqual({ ok: true });
    expect(await accounts.dubs("ada")).toMatchObject([{ id: "dub-1", title: "Test Scene", voices: ["Ada", "Bo"] }]);
    const dub = await accounts.openDub("ada", "dub-1");
    expect(dub?.takes).toEqual([
      { lineId: "l1", playerId: "p1", delayMs: 40, url: "memory:dub-1/0.webm" },
      { lineId: "l2", playerId: "p2", delayMs: 0, url: "memory:dub-1/1.webm" },
    ]);
    expect(dub?.players).toEqual([{ id: "p1", name: "Ada" }, { id: "p2", name: "Bo" }]);
    expect(JSON.stringify([dub, await accounts.dubs("ada")])).not.toContain(hashKey("ada-key"));
  });

  test("somebody who didn't keep a Dub can't open it", async () => {
    const { accounts } = setup();
    await accounts.keepDub("ada", roomDub());
    expect(await accounts.openDub("bo", "dub-1")).toBeNull();
  });

  test("two people keeping at once share one copy, which goes when the last lets go", async () => {
    const { accounts, files } = setup();
    let reads = 0;
    const dub = roomDub({ read: async () => ({ bytes: Buffer.from(`${reads++}`), ext: ".webm", type: "audio/webm" }) });
    await Promise.all([accounts.keepDub("ada", dub), accounts.keepDub("bo", dub)]);
    expect(reads).toBe(2);
    await accounts.letGo("ada", "dub-1");
    expect(await accounts.openDub("bo", "dub-1")).not.toBeNull();
    expect(files.size).toBe(2);
    await accounts.letGo("bo", "dub-1");
    expect(files.size).toBe(0);
  });

  test("a stranger letting go of a Dub doesn't delete it", async () => {
    const { accounts } = setup();
    await accounts.keepDub("ada", roomDub());
    await accounts.letGo("bo", "dub-1");
    expect(await accounts.openDub("ada", "dub-1")).not.toBeNull();
  });

  test("a Dub whose Takes are gone, or are too large, isn't kept", async () => {
    const { accounts, files } = setup();
    const gone = roomDub({ read: () => Promise.reject(new Error("ENOENT")) });
    const huge = roomDub({ read: async () => ({ bytes: Buffer.alloc(5 * 1024 * 1024), ext: ".webm", type: "audio/webm" }) });
    expect((await accounts.keepDub("ada", gone)).ok).toBe(false);
    expect((await accounts.keepDub("ada", huge)).ok).toBe(false);
    expect(await accounts.dubs("ada")).toEqual([]);
    expect(files.size).toBe(0);
  });
});

describe("taking your voice back", () => {
  test("a Player without an account can find and remove their voice from a Dub someone else kept", async () => {
    const { accounts, files } = setup();
    await accounts.keepDub("ada", roomDub());
    expect(await accounts.dubsWithVoice([{ id: "dub-1", key: "bo-key" }, { id: "unkept", key: "bo-key" }])).toMatchObject([{ id: "dub-1" }]);
    expect(await accounts.removeVoice("dub-1", "bo-key")).toEqual({ ok: true });
    const dub = await accounts.openDub("ada", "dub-1");
    expect(dub?.takes.map((t) => t.lineId)).toEqual(["l1"]);
    expect(dub?.assignments).toEqual({ a: "p1", b: null });
    expect(dub?.voices).toEqual(["Ada"]);
    expect([...files.keys()]).toEqual(["dub-1/0.webm"]);
    expect(await accounts.dubsWithVoice([{ id: "dub-1", key: "bo-key" }])).toEqual([]);
  });

  test("the wrong key finds and removes nothing", async () => {
    const { accounts } = setup();
    await accounts.keepDub("ada", roomDub());
    expect(await accounts.dubsWithVoice([{ id: "dub-1", key: "guess" }])).toEqual([]);
    expect((await accounts.removeVoice("dub-1", "guess")).ok).toBe(false);
    expect((await accounts.removeVoice("dub-1", "")).ok).toBe(false);
    expect((await accounts.openDub("ada", "dub-1"))?.takes).toHaveLength(2);
  });
});

test("deleting an account removes its Clips and the Dubs only it kept", async () => {
  const { accounts, files } = setup();
  await accounts.saveClips("ada", [youtube]);
  await accounts.keepDub("ada", roomDub());
  await accounts.keepDub("ada", roomDub({ id: "dub-2" }));
  await accounts.keepDub("bo", roomDub({ id: "dub-2" }));
  await accounts.removePerson("ada");
  expect(await accounts.person("ada-token")).toBeNull();
  expect(await accounts.clips("ada")).toEqual([]);
  expect([...files.keys()].every((path) => path.startsWith("dub-2/"))).toBe(true);
  expect(await accounts.openDub("bo", "dub-2")).not.toBeNull();
});

test("a hand-made avatar is checked before it's saved", async () => {
  const { store } = createMemoryAccountStore();
  const saved: unknown[] = [];
  const accounts = createAccountService({ ...store, setPersona: async (_, persona) => void saved.push(persona) });
  const avatar = { points: [{ x: 30, y: 40, tone: 1 }, { x: 60, y: 30, tone: 0 }, { x: 55, y: 70, tone: 1 }], colors: ["#2ec4b6", "#4d8dff"], fullness: 50, blend: 50 };
  expect(await accounts.setPersona("ada", "Ada", 7, avatar)).toEqual({ ok: true });
  expect(await accounts.setPersona("ada", "Ada", 7, { ...avatar, colors: ["red"] })).toMatchObject({ ok: false });
  expect(saved).toEqual([{ name: "Ada", look: 7, avatar }]);
});
