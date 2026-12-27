import { describe, expect, test } from "vitest";
import { testClip } from "../game/fixtures";
import {
  clipIdFromPeerUrl,
  concatChunks,
  isPeerUrl,
  neededClipIds,
  peerClipFromStored,
  peerStemUrl,
  peerVideoUrl,
  SCREEN_ID,
} from "./clipPeer";
import { createRoom } from "../game/room";

describe("peer Clip URLs", () => {
  test("builds and reads peer video and stem URLs", () => {
    expect(peerVideoUrl("mine-1")).toBe("peer:mine-1");
    expect(peerStemUrl("mine-1")).toBe("peer:mine-1:stem");
    expect(isPeerUrl("peer:mine-1")).toBe(true);
    expect(isPeerUrl("/clips/tos-bridge/video.mp4")).toBe(false);
    expect(clipIdFromPeerUrl("peer:mine-1:stem")).toBe("mine-1");
  });

  test("turns a saved Clip into a Room-only peer Clip", () => {
    const clip = peerClipFromStored({
      clip: { ...testClip, id: "mine-1", videoUrl: "", roomOnly: true },
      video: new Blob(["v"]),
      stem: new Blob(["s"]),
    });
    expect(clip.videoUrl).toBe("peer:mine-1");
    expect(clip.backing).toEqual({ kind: "stem", url: "peer:mine-1:stem" });
    expect(clip.roomOnly).toBe(true);
  });

  test("keeps a YouTube Clip on its YouTube URL and does not wrap it as peer", () => {
    const clip = peerClipFromStored({
      clip: { ...testClip, id: "mine-yt", videoUrl: "youtube:dQw4w9WgXcQ", roomOnly: true },
    });
    expect(clip.videoUrl).toBe("youtube:dQw4w9WgXcQ");
    expect(clip.backing).toEqual({ kind: "duck" });
  });
});

describe("Clip transfer helpers", () => {
  test("joins received chunks only when the byte count matches", () => {
    const a = new Uint8Array([1, 2]).buffer;
    const b = new Uint8Array([3]).buffer;
    expect(new Uint8Array(concatChunks([a, b], 3)!)).toEqual(new Uint8Array([1, 2, 3]));
    expect(concatChunks([a, b], 4)).toBeNull();
  });

  test("keeps the current Clip and last Dub until the Room ends", () => {
    const room = createRoom("WXYZ", { id: "h", name: "Host" });
    room.clip = { ...testClip, id: "mine-1", videoUrl: "peer:mine-1", roomOnly: true, sourcePlayerId: "p" };
    room.lastDub = {
      clip: { ...testClip, id: "mine-0", videoUrl: "peer:mine-0", roomOnly: true, sourcePlayerId: "h" },
      assignments: {},
      takes: [],
    };
    expect(neededClipIds(room).sort()).toEqual(["mine-0", "mine-1"]);
    expect(neededClipIds({ ...room, phase: "closed" })).toEqual([]);
    expect(SCREEN_ID).toBe("screen");
  });

  test("does not transfer a YouTube Clip over WebRTC", () => {
    const room = createRoom("WXYZ", { id: "h", name: "Host" });
    room.clip = { ...testClip, id: "mine-yt", videoUrl: "youtube:dQw4w9WgXcQ", roomOnly: true, sourcePlayerId: "p" };
    expect(neededClipIds(room)).toEqual([]);
  });
});
