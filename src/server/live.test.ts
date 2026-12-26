import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { testClip } from "../game/fixtures";
import {
  canReadMedia,
  canUploadTake,
  claimHost,
  createRoomService,
  joinPlayer,
  markSeatConnected,
  onSocketGone,
  scheduleLeave,
  scheduleScreenClose,
} from "./live";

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

describe("Room service", () => {
  test("creating a Room returns a code and Host key, with no Players yet", () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const live = rooms.get(code)!;
    expect(code).toMatch(/^[A-Z]{4}$/);
    expect(hostKey.length).toBeGreaterThan(8);
    expect(live.room.players).toEqual([]);
    expect(live.hostClaimed).toBe(false);
  });

  test("the Host claims the Room, then a Player can join", () => {
    const rooms = service();
    const { code } = rooms.create();
    const live = rooms.get(code)!;
    const host = claimHost(live, "Host");
    expect("error" in host).toBe(false);
    const pal = joinPlayer(rooms, live, "Pal");
    expect("error" in pal).toBe(false);
    expect(live.room.players.map((p) => p.name)).toEqual(["Host", "Pal"]);
  });

  test("a disconnected seat can be marked connected again before grace ends", () => {
    vi.useFakeTimers();
    const rooms = service(1000);
    const { code } = rooms.create();
    const live = rooms.get(code)!;
    const host = claimHost(live, "Host");
    if ("error" in host) throw new Error(host.error);
    const pal = joinPlayer(rooms, live, "Pal");
    if ("error" in pal) throw new Error(pal.error);
    scheduleLeave(rooms, live, pal.playerId);
    markSeatConnected(live, pal.playerId);
    vi.advanceTimersByTime(1000);
    expect(live.room.phase).toBe("lobby");
    expect(live.room.players).toHaveLength(2);
  });

  test("a seat that stays gone past grace closes the Room", () => {
    vi.useFakeTimers();
    const rooms = service(1000);
    const { code } = rooms.create();
    const live = rooms.get(code)!;
    claimHost(live, "Host");
    const pal = joinPlayer(rooms, live, "Pal");
    if ("error" in pal) throw new Error(pal.error);
    scheduleLeave(rooms, live, pal.playerId);
    vi.advanceTimersByTime(1000);
    expect(rooms.get(code)).toBeUndefined();
  });

  test("a Host Screen that stays gone past grace closes the Room", () => {
    vi.useFakeTimers();
    const rooms = service(1000);
    const { code } = rooms.create();
    const live = rooms.get(code)!;
    live.screenConnected = true;
    scheduleScreenClose(rooms, live);
    vi.advanceTimersByTime(1000);
    expect(rooms.get(code)).toBeUndefined();
  });

  test("an unclaimed Room expires", () => {
    vi.useFakeTimers();
    const rooms = service();
    const { code } = rooms.create();
    vi.advanceTimersByTime(15 * 60 * 1000);
    expect(rooms.get(code)).toBeUndefined();
  });

  test("Takes can only be uploaded for the Current Line by that seat", () => {
    const rooms = service();
    const { code } = rooms.create();
    const live = rooms.get(code)!;
    const host = claimHost(live, "Host");
    if ("error" in host) throw new Error(host.error);
    const pal = joinPlayer(rooms, live, "Pal");
    if ("error" in pal) throw new Error(pal.error);
    rooms.dispatch(live, host.playerId, { type: "pickClip", clip: testClip });
    rooms.dispatch(live, host.playerId, { type: "startRecording" });
    expect(canUploadTake(live, host.playerId, host.playerKey, "l1")).toBeNull();
    expect(canUploadTake(live, host.playerId, host.playerKey, "l3")).toMatch(/Current Line/);
    expect(canUploadTake(live, host.playerId, "wrong", "l1")).toMatch(/seat/);
  });

  test("a replaced socket closing does not start leave while the new socket holds the seat", () => {
    vi.useFakeTimers();
    const rooms = service(1000);
    const { code } = rooms.create();
    const live = rooms.get(code)!;
    claimHost(live, "Host");
    const pal = joinPlayer(rooms, live, "Pal");
    if ("error" in pal) throw new Error(pal.error);
    onSocketGone(rooms, live, { playerId: pal.playerId, isScreen: false }, [
      { playerId: pal.playerId, isScreen: false },
    ]);
    vi.advanceTimersByTime(1000);
    expect(live.room.phase).toBe("lobby");
    expect(live.room.players).toHaveLength(2);
  });

  test("media can be read with a seat key or the Host key, not with a stranger key", () => {
    const rooms = service();
    const { code, hostKey } = rooms.create();
    const live = rooms.get(code)!;
    const host = claimHost(live, "Host");
    if ("error" in host) throw new Error(host.error);
    expect(canReadMedia(live, host.playerKey)).toBe(true);
    expect(canReadMedia(live, hostKey)).toBe(true);
    expect(canReadMedia(live, "nope")).toBe(false);
  });
});
