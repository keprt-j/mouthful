import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { afterEach, describe, expect, test, vi } from "vitest";
import { testClip } from "../game/fixtures";
import { hashKey } from "./accounts";
import { createRoomService, FREE_VOLUME_BYTES, MAX_MEDIA_BYTES, MAX_ROOM_CLIPS, MAX_ROOM_MEDIA_BYTES, MAX_ROOM_TAKE_BYTES, MAX_STORED_BYTES, writeUpload } from "./live";

const dirs: string[] = [];

function service(graceMs = 40) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mute-point-"));
  dirs.push(root);
  return createRoomService({
    takesDir: path.join(root, "takes"),
    mediaDir: path.join(root, "media"),
    graceMs,
  });
}

afterEach(() => {
  vi.useRealTimers();
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe("live Room", () => {
  test("Room files stay inside the Railway Free volume", () => {
    expect(MAX_STORED_BYTES).toBeLessThan(FREE_VOLUME_BYTES);
    expect(MAX_ROOM_MEDIA_BYTES + MAX_ROOM_TAKE_BYTES).toBeLessThanOrEqual(MAX_STORED_BYTES);
    expect(MAX_MEDIA_BYTES).toBeLessThanOrEqual(MAX_ROOM_MEDIA_BYTES);
  });

  test("creating a Room returns a code and Host key, with no Players yet", () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const snap = rooms.snapshot(code)!;
    expect(code).toMatch(/^[A-Z]{4}$/);
    expect(hostKey.length).toBeGreaterThan(8);
    expect(snap.room.players).toEqual([]);
    expect(snap.hostClaimed).toBe(false);
  });

  test("the Host claims the Room, then a Player can join", () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const host = rooms.claimHost(code, hostKey, "Host");
    expect(host.ok).toBe(true);
    const pal = rooms.join(code, "Pal");
    expect(pal.ok).toBe(true);
    expect(rooms.snapshot(code)!.room.players.map((p) => p.name)).toEqual(["Host", "Pal"]);
  });

  test("a Player reconnects with the same seat key", () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    rooms.claimHost(code, hostKey, "Host");
    const pal = rooms.join(code, "Pal");
    if (!pal.ok) throw new Error(pal.error);
    rooms.drop(code, { playerId: pal.playerId, isScreen: false }, []);
    const again = rooms.reconnect(code, pal.playerKey);
    expect(again?.ok).toBe(true);
    if (!again?.ok) throw new Error(again?.error ?? "reconnect failed");
    expect(again.playerId).toBe(pal.playerId);
    expect(again.reconnected).toBe(true);
    expect(rooms.snapshot(code)!.room.players).toHaveLength(2);
  });

  test("the Host reclaims a disconnected Host seat with the Host key", () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const host = rooms.claimHost(code, hostKey, "Host");
    if (!host.ok) throw new Error(host.error);
    rooms.drop(code, { playerId: host.playerId, isScreen: false }, []);
    const again = rooms.claimHost(code, hostKey, "Host");
    expect(again.ok).toBe(true);
    if (!again.ok) throw new Error(again.error);
    expect(again.playerId).toBe(host.playerId);
    expect(again.reconnected).toBe(true);
  });

  test("a seat that stays gone past grace leaves, and the Room stays open", () => {
    vi.useFakeTimers();
    const rooms = service(1000);
    const { code, hostKey } = rooms.create();
    rooms.claimHost(code, hostKey, "Host");
    const pal = rooms.join(code, "Pal");
    if (!pal.ok) throw new Error(pal.error);
    rooms.drop(code, { playerId: pal.playerId, isScreen: false }, []);
    vi.advanceTimersByTime(1000);
    expect(rooms.snapshot(code)!.room.players.map((p) => p.name)).toEqual(["Host"]);
  });

  test("a Host Screen attaches with the Host key and closes the Room if it stays gone", () => {
    vi.useFakeTimers();
    const rooms = service(1000);
    const { code, hostKey } = rooms.create();
    expect(rooms.attachScreen(code, "wrong").ok).toBe(false);
    expect(rooms.attachScreen(code, hostKey).ok).toBe(true);
    rooms.drop(code, { playerId: "", isScreen: true }, []);
    vi.advanceTimersByTime(1000);
    expect(rooms.snapshot(code)).toBeUndefined();
  });

  test("an unclaimed Room expires", () => {
    vi.useFakeTimers();
    const rooms = service();
    const { code } = rooms.create();
    vi.advanceTimersByTime(15 * 60 * 1000);
    expect(rooms.snapshot(code)).toBeUndefined();
  });

  test("a Player uploads a Take for the Current Line, then submits it", async () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const host = rooms.claimHost(code, hostKey, "Host");
    if (!host.ok) throw new Error(host.error);
    const pal = rooms.join(code, "Pal");
    if (!pal.ok) throw new Error(pal.error);
    expect(rooms.dispatch(code, host.playerId, { type: "pickClip", clip: testClip })).toBeNull();
    expect(rooms.dispatch(code, host.playerId, { type: "startRecording" })).toBeNull();

    const denied = await rooms.uploadTake(code, host.playerId, host.playerKey, "l3", Buffer.from("nope"), "audio/webm");
    expect(denied).toMatchObject({ error: expect.stringMatching(/Current Line/) });

    const uploaded = await rooms.uploadTake(code, host.playerId, host.playerKey, "l1", Buffer.from("take"), "audio/webm");
    expect(uploaded).toMatchObject({ url: expect.stringMatching(new RegExp(`^/media/takes/${code}/${host.playerId}-l1-`)) });
    if (!("url" in uploaded)) throw new Error(uploaded.error);

    expect(
      rooms.dispatch(code, host.playerId, { type: "submitTake", lineId: "l1", url: uploaded.url, delayMs: 20 }),
    ).toBeNull();
    expect(rooms.snapshot(code)!.room.takes[host.playerId].l1.url).toBe(uploaded.url);
  });

  test("submitting a Take that was not uploaded is rejected", () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const host = rooms.claimHost(code, hostKey, "Host");
    if (!host.ok) throw new Error(host.error);
    rooms.join(code, "Pal");
    rooms.dispatch(code, host.playerId, { type: "pickClip", clip: testClip });
    rooms.dispatch(code, host.playerId, { type: "startRecording" });
    expect(
      rooms.dispatch(code, host.playerId, {
        type: "submitTake",
        lineId: "l1",
        url: `/media/takes/${code}/${host.playerId}-l1-missing.webm`,
        delayMs: 20,
      }),
    ).toMatch(/not uploaded/);
  });

  test("a replaced socket closing does not start leave while the new socket holds the seat", () => {
    vi.useFakeTimers();
    const rooms = service(1000);
    const { code, hostKey } = rooms.create();
    rooms.claimHost(code, hostKey, "Host");
    const pal = rooms.join(code, "Pal");
    if (!pal.ok) throw new Error(pal.error);
    rooms.drop(code, { playerId: pal.playerId, isScreen: false }, [{ playerId: pal.playerId, isScreen: false }]);
    vi.advanceTimersByTime(1000);
    expect(rooms.snapshot(code)!.room.phase).toBe("lobby");
    expect(rooms.snapshot(code)!.room.players).toHaveLength(2);
  });

  test("a Player uploads a Room-only Clip file, then submits it", async () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const host = rooms.claimHost(code, hostKey, "Host");
    if (!host.ok) throw new Error(host.error);
    const pal = rooms.join(code, "Pal");
    if (!pal.ok) throw new Error(pal.error);

    const denied = await rooms.uploadClipMedia(code, pal.playerId, "wrong", "mine-1", "video", Buffer.from("vid"), "video/webm");
    expect(denied).toMatchObject({ error: expect.stringMatching(/seat/) });

    const uploaded = await rooms.uploadClipMedia(
      code,
      pal.playerId,
      pal.playerKey,
      "mine-1",
      "video",
      Buffer.from("vid"),
      "video/webm",
    );
    expect(uploaded).toMatchObject({ url: `/media/rooms/${code}/mine-1/video.webm` });
    if (!("url" in uploaded)) throw new Error(uploaded.error);

    expect(
      rooms.dispatch(code, pal.playerId, {
        type: "submitClip",
        clip: { ...testClip, id: "mine-1", videoUrl: uploaded.url, roomOnly: true },
      }),
    ).toBeNull();
    expect(rooms.snapshot(code)!.room.submittedClips[0]?.clip.videoUrl).toBe(uploaded.url);
  });

  test("submitting a Room Clip that was not uploaded is rejected", () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const host = rooms.claimHost(code, hostKey, "Host");
    if (!host.ok) throw new Error(host.error);
    expect(
      rooms.dispatch(code, host.playerId, {
        type: "submitClip",
        clip: { ...testClip, id: "mine-1", videoUrl: `/media/rooms/${code}/mine-1/video.webm`, roomOnly: true },
      }),
    ).toMatch(/Upload the Clip file first/);
  });

  test("a Room refuses another video once it already holds as many as it can", async () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const host = rooms.claimHost(code, hostKey, "Host");
    if (!host.ok) throw new Error(host.error);
    for (let i = 0; i < MAX_ROOM_CLIPS; i++) {
      const uploaded = await rooms.uploadClipMedia(code, host.playerId, host.playerKey, `mine-${i}`, "video", Buffer.from("vid"), "video/webm");
      expect(uploaded).toMatchObject({ url: expect.stringContaining(`/media/rooms/${code}/mine-${i}/`) });
    }
    const denied = await rooms.uploadClipMedia(code, host.playerId, host.playerKey, "mine-extra", "video", Buffer.from("vid"), "video/webm");
    expect(denied).toMatchObject({ error: expect.stringMatching(/as many videos/) });
  });

  test("the Host can remove a Player, and that seat cannot come back", () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const host = rooms.claimHost(code, hostKey, "Host");
    if (!host.ok) throw new Error(host.error);
    const pal = rooms.join(code, "Pal");
    if (!pal.ok) throw new Error(pal.error);
    expect(rooms.dispatch(code, host.playerId, { type: "removePlayer", playerId: pal.playerId })).toBeNull();
    expect(rooms.snapshot(code)!.room.players.map((p) => p.name)).toEqual(["Host"]);
    expect(rooms.reconnect(code, pal.playerKey)).toBeNull();
    expect(rooms.join(code, "Pal", pal.playerKey)).toMatchObject({ ok: false, error: expect.stringMatching(/removed/) });
    expect(rooms.join(code, "Pal", undefined, "203.0.113.8")).toMatchObject({ ok: true });
  });

  test("a removed Player cannot rejoin from the same address after clearing their seat", () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const host = rooms.claimHost(code, hostKey, "Host", undefined, "203.0.113.1");
    if (!host.ok) throw new Error(host.error);
    const pal = rooms.join(code, "Pal", undefined, "203.0.113.8");
    if (!pal.ok) throw new Error(pal.error);
    expect(rooms.dispatch(code, host.playerId, { type: "removePlayer", playerId: pal.playerId })).toBeNull();
    expect(rooms.join(code, "Pal", undefined, "203.0.113.8")).toMatchObject({ ok: false, error: expect.stringMatching(/removed/) });
  });

  test("an open Room is still there after the server starts again", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "mouthful-save-"));
    dirs.push(root);
    const opts = { takesDir: path.join(root, "takes"), mediaDir: path.join(root, "media"), graceMs: 60_000 };
    const first = createRoomService(opts);
    const { code, hostKey } = first.create();
    const host = first.claimHost(code, hostKey, "Host");
    if (!host.ok) throw new Error(host.error);
    first.save();
    const second = createRoomService(opts);
    expect(second.snapshot(code)!.room.players.map((p) => p.name)).toEqual(["Host"]);
    expect(second.reconnect(code, host.playerKey)?.ok).toBe(true);
  });

  test("a finished Dub can be kept by anyone in the Room, and names whoever voiced it even after they leave", async () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const host = rooms.claimHost(code, hostKey, "Host");
    const pal = rooms.join(code, "Pal");
    if (!host.ok || !pal.ok) throw new Error("no seats");
    expect(rooms.lastDub(code, host.playerKey)).toBeNull();
    const act = (who: string, action: Parameters<typeof rooms.dispatch>[2]) => expect(rooms.dispatch(code, who, action)).toBeNull();
    act(host.playerId, { type: "pickClip", clip: testClip });
    act(host.playerId, { type: "assignRole", roleId: "a", playerId: pal.playerId });
    act(host.playerId, { type: "assignRole", roleId: "b", playerId: null });
    act(host.playerId, { type: "startRecording" });
    for (const lineId of ["l1", "l3"]) {
      const up = await rooms.uploadTake(code, pal.playerId, pal.playerKey, lineId, Buffer.from(lineId), "audio/mp4");
      if (!("url" in up)) throw new Error(up.error);
      act(pal.playerId, { type: "submitTake", lineId, url: up.url, delayMs: 0 });
      act(pal.playerId, { type: "nextLine" });
    }
    if (rooms.snapshot(code)!.room.phase === "record") act(pal.playerId, { type: "finishRecording" });
    act(host.playerId, { type: "dubEnded" });
    act(host.playerId, { type: "endCheer" });
    act(pal.playerId, { type: "leave", playerId: pal.playerId });

    const dub = rooms.lastDub(code, host.playerKey)!;
    expect(dub.id).toBe(rooms.snapshot(code)!.room.lastDub!.id);
    expect(dub.voices).toEqual([{ playerId: pal.playerId, name: "Pal", keyHash: hashKey(pal.playerKey) }]);
    expect(await dub.read(dub.takes[0])).toEqual({ bytes: Buffer.from("l1"), ext: ".mp4", type: "audio/mp4" });
    expect(rooms.lastDub(code, "a-stranger")).toBeNull();
    expect(rooms.lastDub(code, pal.playerKey)).toBeNull();
  });

  test("media can be read with a seat key or the Host key, not with a stranger key", () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const host = rooms.claimHost(code, hostKey, "Host");
    if (!host.ok) throw new Error(host.error);
    expect(rooms.canRead(code, host.playerKey)).toBe(true);
    expect(rooms.canRead(code, hostKey)).toBe(true);
    expect(rooms.canRead(code, "nope")).toBe(false);
  });
});

describe("saving an upload", () => {
  const folder = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mouthful-"));
    dirs.push(dir);
    return dir;
  };

  test("writes it whole as it arrives", async () => {
    const file = path.join(folder(), "video.mp4");
    expect(await writeUpload(Readable.from([Buffer.from("one "), Buffer.from("two")]), file, 100)).toBeNull();
    expect(fs.readFileSync(file, "utf8")).toBe("one two");
  });

  test("leaves nothing behind, and keeps the earlier file, when it is too large, empty or cut off", async () => {
    const dir = folder();
    const file = path.join(dir, "video.mp4");
    fs.writeFileSync(file, "earlier");
    const cutOff = Readable.from(
      (async function* () {
        yield Buffer.from("half");
        throw new Error("aborted");
      })(),
    );
    expect(await writeUpload(Readable.from([Buffer.alloc(60), Buffer.alloc(60)]), file, 100)).toMatch(/too large/);
    expect(await writeUpload(Readable.from([]), file, 100)).toMatch(/empty/);
    expect(await writeUpload(cutOff, file, 100)).toBe("Upload failed.");
    expect(fs.readdirSync(dir)).toEqual(["video.mp4"]);
    expect(fs.readFileSync(file, "utf8")).toBe("earlier");
  });
});
