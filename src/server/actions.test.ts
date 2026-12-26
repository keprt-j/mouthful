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
});
