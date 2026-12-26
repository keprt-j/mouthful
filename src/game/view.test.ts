import { describe, expect, test } from "vitest";
import { apply, createRoom } from "./room";
import { roomForViewer } from "./view";
import { testClip } from "./fixtures";
import type { Action, Room } from "./types";

function run(room: Room, actorId: string, ...actions: Action[]): Room {
  for (const action of actions) {
    const result = apply(room, actorId, action);
    if (!result.ok) throw new Error(result.error);
    room = result.room;
  }
  return room;
}

describe("roomForViewer", () => {
  test("hides Take URLs while Players are recording", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    room = run(room, "h", { type: "pickClip", clip: testClip }, { type: "startRecording" });
    room = run(room, "h", {
      type: "submitTake",
      lineId: "l1",
      url: "/media/takes/WXYZ/h-l1.webm",
      delayMs: 20,
    });
    const view = roomForViewer(room);
    expect(view.takes.h.l1.url).toBe("");
    expect(view.takes.h.l1.lineId).toBe("l1");
    expect(room.takes.h.l1.url).toBe("/media/takes/WXYZ/h-l1.webm");
  });

  test("reveals Take URLs once the Dub can play", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    room = run(room, "h", { type: "pickClip", clip: testClip }, { type: "startRecording" });
    room = run(
      room,
      "h",
      { type: "submitTake", lineId: "l1", url: "/media/takes/WXYZ/h-l1.webm", delayMs: 20 },
      { type: "nextLine" },
      { type: "submitTake", lineId: "l3", url: "/media/takes/WXYZ/h-l3.webm", delayMs: 20 },
      { type: "finishRecording" },
    );
    room = run(
      room,
      "p",
      { type: "submitTake", lineId: "l2", url: "/media/takes/WXYZ/p-l2.webm", delayMs: 20 },
      { type: "nextLine" },
      { type: "submitTake", lineId: "l4", url: "/media/takes/WXYZ/p-l4.webm", delayMs: 20 },
      { type: "finishRecording" },
    );
    expect(room.phase).toBe("watch");
    expect(roomForViewer(room).takes.h.l1.url).toBe("/media/takes/WXYZ/h-l1.webm");
  });
});
