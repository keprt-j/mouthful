import { describe, expect, test } from "vitest";
import { apply, createRoom, linesFor, currentLine } from "./room";
import { testClip } from "./fixtures";
import type { Action, Room } from "./types";

function run(room: Room, actorId: string, ...actions: Action[]): Room {
  for (const action of actions) {
    const result = apply(room, actorId, action);
    if (!result.ok) throw new Error(`${action.type}: ${result.error}`);
    room = result.room;
  }
  return room;
}

function expectError(room: Room, actorId: string, action: Action): string {
  const result = apply(room, actorId, action);
  if (result.ok) throw new Error(`${action.type} unexpectedly succeeded`);
  return result.error;
}

/** Host h + Player p, Clip picked, Roles auto-assigned (h: Ada, p: Bo). */
function assignedRoom(): Room {
  let room = createRoom("WXYZ", { id: "h", name: "Host" });
  room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
  room = run(room, "h", { type: "pickClip", clip: testClip });
  return room;
}

function take(lineId: string): Action {
  return { type: "submitTake", lineId, url: `/media/takes/WXYZ/${lineId}.webm`, delayMs: 40 };
}

describe("Room", () => {
  test("the creator is the Host and the Room starts in the lobby", () => {
    const room = createRoom("WXYZ", { id: "h", name: "Host" });
    expect(room.phase).toBe("lobby");
    expect(room.players).toEqual([{ id: "h", name: "Host", isHost: true, cheers: 0 }]);
    expect(room.recordingMode).toBe("together");
  });

  test("a ninth Player cannot join", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    for (let i = 1; i < 8; i++) {
      room = run(room, `p${i}`, { type: "join", playerId: `p${i}`, name: `P${i}` });
    }
    expect(expectError(room, "p9", { type: "join", playerId: "p9", name: "P9" })).toMatch(/full/);
  });

  test("when a Player leaves, the Room stays open", () => {
    const room = run(assignedRoom(), "p", { type: "leave", playerId: "p" });
    expect(room.phase).toBe("assign");
    expect(room.players.map((p) => p.name)).toEqual(["Host"]);
    expect(room.assignments.b).toBeNull();
  });

  test("when the Host leaves, the next Player becomes the Host", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    room = run(room, "h", { type: "leave", playerId: "h" });
    expect(room.phase).toBe("lobby");
    expect(room.players).toEqual([{ id: "p", name: "Pal", isHost: true, cheers: 0 }]);
  });

  test("when the last Player leaves, the Room closes", () => {
    const room = run(createRoom("WXYZ", { id: "h", name: "Host" }), "h", { type: "leave", playerId: "h" });
    expect(room.phase).toBe("closed");
  });

  test("the Host can remove a Player and the Room stays open", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    room = run(room, "h", { type: "removePlayer", playerId: "p" });
    expect(room.phase).toBe("lobby");
    expect(room.players.map((p) => p.name)).toEqual(["Host"]);
  });

  test("only the Host can remove a Player, and not themselves", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    expect(expectError(room, "p", { type: "removePlayer", playerId: "h" })).toMatch(/Host/);
    expect(expectError(room, "h", { type: "removePlayer", playerId: "h" })).toMatch(/yourself/);
  });

  test("removing a Player during recording gives their Roles back to the original audio", () => {
    let room = assignedRoom();
    room = run(room, "h", { type: "startRecording" });
    room = run(room, "h", { type: "removePlayer", playerId: "p" });
    expect(room.phase).toBe("record");
    expect(room.players.map((p) => p.id)).toEqual(["h"]);
    expect(room.assignments.b).toBeNull();
    expect(linesFor(room, "h").map((l) => l.id)).toEqual(["l1", "l3"]);
  });
});

describe("Picking a Clip and assigning Roles", () => {
  test("only the Host can begin a Starter Set Clip", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    expect(expectError(room, "p", { type: "pickClip", clip: testClip })).toMatch(/Host/);
  });

  test("a Player can submit a Room-only Clip, and the Host can begin it", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    const submitted = {
      ...testClip,
      id: "mine-1",
      videoUrl: "peer:mine-1",
      roomOnly: true,
      sourcePlayerId: "p",
    };
    room = run(room, "p", { type: "submitClip", clip: submitted });
    expect(room.submittedClips).toHaveLength(1);
    expect(room.phase).toBe("lobby");
    room = run(room, "h", { type: "beginClip", clipId: "mine-1" });
    expect(room.phase).toBe("assign");
    expect(room.clip?.id).toBe("mine-1");
    expect(room.clip?.sourcePlayerId).toBe("p");
  });

  test("a Player cannot begin a submitted Clip", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    const submitted = {
      ...testClip,
      id: "mine-1",
      videoUrl: "peer:mine-1",
      roomOnly: true,
      sourcePlayerId: "p",
    };
    room = run(room, "p", { type: "submitClip", clip: submitted });
    expect(expectError(room, "p", { type: "beginClip", clipId: "mine-1" })).toMatch(/Host/);
  });

  test("picking a Clip auto-assigns Roles evenly and moves to assign", () => {
    const room = assignedRoom();
    expect(room.phase).toBe("assign");
    expect(room.assignments).toEqual({ a: "h", b: "p" });
  });

  test("the Host can leave a Role unassigned", () => {
    const room = run(assignedRoom(), "h", { type: "assignRole", roleId: "b", playerId: null });
    expect(room.assignments.b).toBeNull();
  });

  test("a Player can change Role assignments", () => {
    const room = run(assignedRoom(), "p", { type: "assignRole", roleId: "b", playerId: "h" });
    expect(room.assignments.b).toBe("h");
  });

  test("a Clip with no lines is rejected", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    const empty = { ...testClip, lines: [] };
    expect(expectError(room, "h", { type: "pickClip", clip: empty })).toMatch(/missing/);
  });

  test("a Clip with a remote video URL is rejected", () => {
    const room = createRoom("WXYZ", { id: "h", name: "Host" });
    const remote = { ...testClip, videoUrl: "https://example.com/movie.mp4" };
    expect(expectError(room, "h", { type: "pickClip", clip: remote })).toMatch(/missing/);
  });

  test("a Player can submit a YouTube Clip from a YouTube id", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    const submitted = {
      ...testClip,
      id: "mine-yt",
      videoUrl: "youtube:dQw4w9WgXcQ",
      sourceStartMs: 1000,
      roomOnly: true,
    };
    room = run(room, "p", { type: "submitClip", clip: submitted });
    expect(room.submittedClips[0]?.clip.videoUrl).toBe("youtube:dQw4w9WgXcQ");
    expect(room.submittedClips[0]?.clip.sourcePlayerId).toBe("p");
    room = run(room, "h", { type: "beginClip", clipId: "mine-yt" });
    expect(room.phase).toBe("assign");
    expect(room.clip?.videoUrl).toBe("youtube:dQw4w9WgXcQ");
  });

  test("a watch URL is not a valid Clip video URL", () => {
    const room = createRoom("WXYZ", { id: "h", name: "Host" });
    const watch = { ...testClip, videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" };
    expect(expectError(room, "h", { type: "pickClip", clip: watch })).toMatch(/missing/);
  });

  test("a Room-uploaded Clip cannot be picked as a Starter Set Clip", () => {
    const room = createRoom("WXYZ", { id: "h", name: "Host" });
    const uploaded = { ...testClip, id: "mine-1", videoUrl: "/media/rooms/WXYZ/mine-1/video.webm", roomOnly: true };
    expect(expectError(room, "h", { type: "pickClip", clip: uploaded })).toMatch(/Submit a Room-only Clip first/);
  });

  test("a Player can submit a Clip stored on this Room", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    const submitted = {
      ...testClip,
      id: "mine-1",
      videoUrl: "/media/rooms/WXYZ/mine-1/video.webm",
      roomOnly: true,
    };
    room = run(room, "p", { type: "submitClip", clip: submitted });
    expect(room.submittedClips[0]?.clip.videoUrl).toBe("/media/rooms/WXYZ/mine-1/video.webm");
    expect(room.submittedClips[0]?.clip.sourcePlayerId).toBe("p");
    room = run(room, "h", { type: "beginClip", clipId: "mine-1" });
    expect(room.phase).toBe("assign");
    expect(room.clip?.videoUrl).toBe("/media/rooms/WXYZ/mine-1/video.webm");
  });

  test("a Clip stored on another Room is rejected", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    const other = { ...testClip, id: "mine-1", videoUrl: "/media/rooms/ABCD/mine-1/video.webm", roomOnly: true };
    expect(expectError(room, "p", { type: "submitClip", clip: other })).toMatch(/missing/);
  });

  test("submitClip keeps the submitting Player as the source", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    const submitted = {
      ...testClip,
      id: "mine-1",
      videoUrl: "peer:mine-1",
      roomOnly: true,
      sourcePlayerId: "h",
    };
    room = run(room, "p", { type: "submitClip", clip: submitted });
    expect(room.submittedClips[0]?.clip.sourcePlayerId).toBe("p");
  });

  test("cancel keeps submitted Clips so the Host can begin one again", () => {
    let room = createRoom("WXYZ", { id: "h", name: "Host" });
    room = run(room, "p", { type: "join", playerId: "p", name: "Pal" });
    room = run(room, "p", {
      type: "submitClip",
      clip: { ...testClip, id: "mine-1", videoUrl: "peer:mine-1", roomOnly: true, sourcePlayerId: "p" },
    });
    room = run(room, "h", { type: "beginClip", clipId: "mine-1" }, { type: "cancelDub" });
    expect(room.phase).toBe("lobby");
    expect(room.submittedClips).toHaveLength(1);
  });

  test("a Player can change Recording Mode before recording", () => {
    const room = run(assignedRoom(), "p", { type: "setRecordingMode", mode: "inTurns" });
    expect(room.recordingMode).toBe("inTurns");
  });

  test("Recording Mode cannot change once recording starts", () => {
    const room = run(assignedRoom(), "h", { type: "startRecording" });
    expect(expectError(room, "h", { type: "setRecordingMode", mode: "inTurns" })).toMatch(/before recording/);
  });

  test("Players cannot join in the middle of a Round", () => {
    const room = run(assignedRoom(), "h", { type: "startRecording" });
    expect(expectError(room, "late", { type: "join", playerId: "late", name: "Late" })).toMatch(/middle/);
  });

  test("recording cannot start if no Role is assigned", () => {
    let room = assignedRoom();
    room = run(
      room,
      "h",
      { type: "assignRole", roleId: "a", playerId: null },
      { type: "assignRole", roleId: "b", playerId: null },
    );
    expect(expectError(room, "h", { type: "startRecording" })).toMatch(/Role/);
  });
});

describe("Together mode recording", () => {
  function recordingRoom(): Room {
    return run(assignedRoom(), "h", { type: "startRecording" });
  }

  test("a Player's lines are their Roles' lines in story order", () => {
    const room = recordingRoom();
    expect(linesFor(room, "h").map((l) => l.id)).toEqual(["l1", "l3"]);
    expect(currentLine(room, "p")?.id).toBe("l2");
  });

  test("Players voice their own Roles at the same time, not in turns", () => {
    const room = recordingRoom();
    expect(currentLine(room, "h")?.id).toBe("l1");
    expect(currentLine(room, "p")?.id).toBe("l2");
    const after = run(room, "p", take("l2"), { type: "nextLine" }, take("l4"));
    expect(currentLine(after, "h")?.id).toBe("l1");
    expect(after.takes.p.l4).toBeDefined();
    expect(after.done.p).toBe(false);
    expect(after.phase).toBe("record");
    expect(after.done.h).toBe(false);
  });

  test("a Player can only submit a Take for their Current Line", () => {
    expect(expectError(recordingRoom(), "h", take("l3"))).toMatch(/Current Line/);
  });

  test("a Player cannot record another Player's line", () => {
    expect(expectError(recordingRoom(), "h", take("l2"))).toMatch(/Current Line/);
  });

  test("nextLine moves to the following line and locks the previous one", () => {
    let room = run(recordingRoom(), "h", take("l1"), { type: "nextLine" });
    expect(currentLine(room, "h")?.id).toBe("l3");
    expect(expectError(room, "h", take("l1"))).toMatch(/Current Line/);
    room = run(room, "h", take("l3"));
    expect(room.takes.h.l1.url).toBe("/media/takes/WXYZ/l1.webm");
  });

  test("redoLine clears only the Current Line's Take", () => {
    let room = run(recordingRoom(), "h", take("l1"), { type: "redoLine" });
    expect(room.takes.h.l1).toBeUndefined();
    room = run(room, "h", take("l1"));
    expect(room.takes.h.l1).toBeDefined();
  });

  test("nextLine is refused until the Current Line has a Take", () => {
    expect(expectError(recordingRoom(), "h", { type: "nextLine" })).toMatch(/Record/);
  });

  test("Done is refused until every line has a Take", () => {
    const room = run(recordingRoom(), "h", take("l1"), { type: "nextLine" });
    expect(expectError(room, "h", { type: "finishRecording" })).toMatch(/every line/);
  });

  test("the watch phase starts once every Player with lines is Done", () => {
    let room = recordingRoom();
    room = run(room, "h", take("l1"), { type: "nextLine" }, take("l3"), { type: "finishRecording" });
    expect(room.phase).toBe("record");
    room = run(room, "p", take("l2"), { type: "nextLine" }, take("l4"), { type: "finishRecording" });
    expect(room.phase).toBe("watch");
  });

  test("moving on from the last line finishes that Player's recording", () => {
    let room = recordingRoom();
    room = run(room, "h", take("l1"), { type: "nextLine" }, take("l3"), { type: "nextLine" });
    expect(room.done.h).toBe(true);
  });

  test("a Player with no assigned lines is Done from the start", () => {
    let room = run(assignedRoom(), "h", { type: "assignRole", roleId: "b", playerId: "h" });
    room = run(room, "h", { type: "startRecording" });
    expect(room.done.p).toBe(true);
  });
});

describe("In Turns mode recording", () => {
  function turnsRoom(): Room {
    return run(
      assignedRoom(),
      "h",
      { type: "setRecordingMode", mode: "inTurns" },
      { type: "startRecording" },
    );
  }

  test("the Room's Current Line follows story order across Players", () => {
    let room = turnsRoom();
    expect(currentLine(room, "h")?.id).toBe("l1");
    expect(currentLine(room, "p")).toBeNull();
    room = run(room, "h", take("l1"), { type: "nextLine" });
    expect(currentLine(room, "p")?.id).toBe("l2");
    expect(currentLine(room, "h")).toBeNull();
  });

  test("lines of unassigned Roles are skipped", () => {
    let room = run(assignedRoom(), "h", { type: "assignRole", roleId: "b", playerId: null });
    room = run(
      room,
      "h",
      { type: "setRecordingMode", mode: "inTurns" },
      { type: "startRecording" },
      take("l1"),
      { type: "nextLine" },
    );
    expect(currentLine(room, "h")?.id).toBe("l3");
  });

  test("the watch phase starts after the last line", () => {
    let room = turnsRoom();
    for (const [actor, line] of [["h", "l1"], ["p", "l2"], ["h", "l3"], ["p", "l4"]] as const) {
      room = run(room, actor, take(line), { type: "nextLine" });
    }
    expect(room.phase).toBe("watch");
  });
});

describe("Watching, Cheering, and the next Round", () => {
  function watchedRoom(): Room {
    let room = run(assignedRoom(), "h", { type: "startRecording" });
    room = run(room, "h", take("l1"), { type: "nextLine" }, take("l3"), { type: "finishRecording" });
    room = run(room, "p", take("l2"), { type: "nextLine" }, take("l4"), { type: "finishRecording" });
    return room;
  }

  test("the cheer phase follows the Dub", () => {
    const room = run(watchedRoom(), "h", { type: "dubEnded" });
    expect(room.phase).toBe("cheer");
  });

  test("a Cheer adds one to the target's count", () => {
    let room = run(watchedRoom(), "h", { type: "dubEnded" });
    room = run(room, "p", { type: "cheer", targetId: "h" });
    expect(room.players.find((x) => x.id === "h")?.cheers).toBe(1);
  });

  test("a Player can Cheer only once per Round", () => {
    const room = run(watchedRoom(), "p", { type: "cheer", targetId: "h" });
    expect(expectError(room, "p", { type: "cheer", targetId: "h" })).toMatch(/already/);
  });

  test("a Player cannot Cheer themselves", () => {
    expect(expectError(watchedRoom(), "p", { type: "cheer", targetId: "p" })).toMatch(/yourself/);
  });

  test("Cheers are allowed while the Dub plays", () => {
    const room = run(watchedRoom(), "p", { type: "cheer", targetId: "h" });
    expect(room.cheers.p).toBe("h");
  });

  test("ending the cheer phase returns to the lobby and keeps Cheer counts", () => {
    let room = run(watchedRoom(), "p", { type: "cheer", targetId: "h" });
    room = run(room, "h", { type: "dubEnded" }, { type: "endCheer" });
    expect(room.phase).toBe("lobby");
    expect(room.players.find((x) => x.id === "h")?.cheers).toBe(1);
    expect(room.lastDubClipId).toBe("clip-test");
    expect(room.clip).toBeNull();
    expect(room.lastDub?.takes).toHaveLength(4);
    expect(room.lastDub?.clip.durationMs).toBe(testClip.durationMs);
    expect(room.lastDub?.takes.map((t) => t.lineId).sort()).toEqual(["l1", "l2", "l3", "l4"]);
  });

  test("the Host can cancel a Dub and return to the lobby", () => {
    const room = run(watchedRoom(), "h", { type: "cancelDub" });
    expect(room.phase).toBe("lobby");
  });

  test("a Player can cancel a Dub and return to the lobby", () => {
    const room = run(watchedRoom(), "p", { type: "cancelDub" });
    expect(room.phase).toBe("lobby");
  });

  test("a Take URL outside the Room media folder is rejected", () => {
    const room = run(assignedRoom(), "h", { type: "startRecording" });
    expect(expectError(room, "h", { type: "submitTake", lineId: "l1", url: "/tmp/steal.webm", delayMs: 10 })).toMatch(/URL/);
  });
});
