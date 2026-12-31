import { describe, expect, test } from "vitest";
import { testClip } from "../game/fixtures";
import type { Clip } from "../game/types";
import { createMemoryClipLibrary, type StoredClip } from "./clipLibrary";
import { createMyClips, type AccountClips } from "./myClips";

const link = (id: string): StoredClip => ({ clip: { ...testClip, id, videoUrl: "youtube:dQw4w9WgXcQ" } });
const file = (id: string): StoredClip => ({ clip: { ...testClip, id, videoUrl: "" }, video: new Blob(["video"]) });

function fakeAccount() {
  const rows = new Map<string, Clip | null>();
  const state = { down: false };
  const up = () => {
    if (state.down) throw new Error("offline");
  };
  const account: AccountClips = {
    async list() {
      up();
      return [...rows].map(([id, clip]) => ({ id, clip }));
    },
    async save(clips) {
      up();
      for (const clip of clips) rows.set(clip.id, clip);
    },
    async remove(ids) {
      up();
      for (const id of ids) if (rows.has(id)) rows.set(id, null);
    },
  };
  return { account, rows, state };
}

function device(account: AccountClips, seed: StoredClip[] = []) {
  let waiting: string[] = [];
  const pending = { get: () => waiting, set: (ids: string[]) => void (waiting = ids) };
  return createMyClips(createMemoryClipLibrary(seed), account, pending);
}

const titles = async (lib: { list(): Promise<StoredClip[]> }) => (await lib.list()).map((e) => `${e.clip.id}${e.elsewhere ? " elsewhere" : ""}`).sort();

describe("My Clips when signed in", () => {
  test("Clips already in a browser join the account, and show up on another device", async () => {
    const { account } = fakeAccount();
    await device(account, [link("yt"), file("vid")]).list();
    expect(await titles(device(account))).toEqual(["vid elsewhere", "yt"]);
  });

  test("a Clip deleted on one device goes from the other instead of coming back", async () => {
    const { account } = fakeAccount();
    const laptop = device(account, [link("yt")]);
    const phone = device(account, [link("yt")]);
    await laptop.list();
    await phone.remove("yt");
    expect(await titles(laptop)).toEqual([]);
    expect(await titles(phone)).toEqual([]);
  });

  test("deleting elsewhere never removes a video from the device that holds it", async () => {
    const { account } = fakeAccount();
    const laptop = device(account, [file("vid")]);
    await laptop.list();
    await device(account).remove("vid");
    expect(await titles(laptop)).toEqual(["vid"]);
  });

  test("a delete made offline still reaches the account later", async () => {
    const { account, state } = fakeAccount();
    const phone = device(account, [link("yt")]);
    await phone.list();
    state.down = true;
    await phone.remove("yt");
    state.down = false;
    expect(await titles(phone)).toEqual([]);
    expect(await titles(device(account))).toEqual([]);
  });

  test("editing a Clip replaces the old one everywhere", async () => {
    const { account } = fakeAccount();
    const laptop = device(account, [link("old")]);
    await laptop.list();
    await laptop.save(link("new"), "old");
    expect(await titles(laptop)).toEqual(["new"]);
    expect(await titles(device(account))).toEqual(["new"]);
  });

  test("the same Clip saved separately on two devices is only in the account once", async () => {
    const { account, rows } = fakeAccount();
    await device(account, [file("one")]).list();
    const other = device(account, [file("two")]);
    expect(await titles(other)).toEqual(["two"]);
    expect([...rows.keys()]).toEqual(["one"]);
    const edited = file("three");
    edited.clip.title = "Another cut";
    await device(account, [edited]).list();
    expect([...rows.keys()]).toEqual(["one", "three"]);
  });

  test("a Clip saved while offline is kept here and sent next time", async () => {
    const { account, state } = fakeAccount();
    const phone = device(account);
    state.down = true;
    await phone.save(link("yt"));
    state.down = false;
    await phone.list();
    expect(await titles(device(account))).toEqual(["yt"]);
  });
});
