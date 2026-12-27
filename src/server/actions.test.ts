import { describe, expect, test } from "vitest";
import { parseAction } from "./actions";

describe("parseAction", () => {
  test("accepts a well-formed cheer", () => {
    expect(parseAction({ type: "cheer", targetId: "p1" })).toEqual({ type: "cheer", targetId: "p1" });
  });

  test("rejects unknown types and missing fields", () => {
    expect(parseAction({ type: "explode" })).toBeNull();
    expect(parseAction({ type: "cheer" })).toBeNull();
    expect(parseAction({ type: "submitTake", lineId: "l1", url: "/media/takes/WXYZ/a.webm" })).toBeNull();
  });

  test("accepts removing a Player", () => {
    expect(parseAction({ type: "removePlayer", playerId: "p1" })).toEqual({ type: "removePlayer", playerId: "p1" });
    expect(parseAction({ type: "removePlayer" })).toBeNull();
  });

  test("accepts submitClip and beginClip", () => {
    expect(parseAction({ type: "beginClip", clipId: "mine-1" })).toEqual({ type: "beginClip", clipId: "mine-1" });
    expect(parseAction({ type: "submitClip", clip: { id: "mine-1", lines: [] } })).toEqual({
      type: "submitClip",
      clip: { id: "mine-1", lines: [] },
    });
  });
});
