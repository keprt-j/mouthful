import { describe, expect, test } from "vitest";
import { joined, keptParts, linesInSequence, pieceAt, sequenceLength, snapDelta, splitAt, toSequence, toSource, trimPiece } from "./cutMath";

// 0-2 s and 5-9 s stay. 2-5 s was cut out.
const pieces = [
  { id: "a", startMs: 0, endMs: 2000 },
  { id: "b", startMs: 5000, endMs: 9000 },
];

describe("time in a cut Clip", () => {
  test("the sequence is as long as what is left", () => expect(sequenceLength(pieces)).toBe(6000));

  test("source moments map past the cut", () => {
    expect(toSequence(pieces, 1000)).toBe(1000);
    expect(toSequence(pieces, 6000)).toBe(3000);
  });

  test("a removed moment lands on the cut", () => {
    expect(toSequence(pieces, 3500)).toBe(2000);
    expect(toSequence(pieces, 99_000)).toBe(6000);
  });

  test("on a cut, a start is the next piece and an end is the last one", () => {
    expect(toSource(pieces, 2000, "start")).toBe(5000);
    expect(toSource(pieces, 2000, "end")).toBe(2000);
    expect(toSource(pieces, 6000, "start")).toBe(9000);
    expect(toSource(pieces, 3000)).toBe(6000);
  });

  test("the piece under a cut is the one about to play", () => {
    expect(pieceAt(pieces, 2000)?.id).toBe("b");
    expect(pieceAt(pieces, 6000)?.id).toBe("b");
  });
});

describe("cutting and trimming", () => {
  test("a cut makes two pieces that touch", () => {
    expect(splitAt(pieces, 3000, "c")).toEqual([pieces[0], { id: "b", startMs: 5000, endMs: 6000 }, { id: "c", startMs: 6000, endMs: 9000 }]);
  });

  test("no cut right beside an edge", () => {
    expect(splitAt(pieces, 100, "c")).toBeNull();
    expect(splitAt(pieces, 2000, "c")).toBeNull();
  });

  test("an edge can bring footage back, up to its neighbour", () => {
    expect(trimPiece(pieces, "b", "start", -1000, 10_000)[1].startMs).toBe(4000);
    expect(trimPiece(pieces, "b", "start", -9000, 10_000)[1].startMs).toBe(2000);
    expect(trimPiece(pieces, "b", "end", 9000, 10_000)[1].endMs).toBe(10_000);
  });

  test("a piece never shrinks to nothing", () => {
    expect(trimPiece(pieces, "a", "end", -9000, 10_000)[0].endMs).toBe(200);
  });

  test("touching pieces join, separated ones do not", () => {
    expect(joined(splitAt(pieces, 3000, "c")!)).toEqual([{ startMs: 0, endMs: 2000 }, { startMs: 5000, endMs: 9000 }]);
  });

  test("a span across a cut keeps both sides, back to back", () => {
    expect(keptParts({ startMs: 1500, endMs: 5500 }, pieces)).toEqual([
      { startMs: 1500, endMs: 2000, atMs: 1500 },
      { startMs: 5000, endMs: 5500, atMs: 2000 },
    ]);
  });
});

describe("lines in a cut Clip", () => {
  test("lines after the cut move earlier, and lines inside it go", () => {
    const lines = [
      { id: "1", startMs: 6000, endMs: 7000 },
      { id: "2", startMs: 2500, endMs: 4500 },
      { id: "3", startMs: 1500, endMs: 3000 },
    ];
    expect(linesInSequence(lines, pieces)).toEqual([
      { id: "3", startMs: 1500, endMs: 2000 },
      { id: "1", startMs: 3000, endMs: 4000 },
    ]);
  });
});

describe("snapping", () => {
  const span = { startMs: 1000, endMs: 2000 };
  test("either end of a moved line can catch", () => {
    expect(snapDelta(span, "body", 480, [2500], 50)).toEqual({ deltaMs: 500, at: 2500 });
    expect(snapDelta(span, "body", 480, [1510], 50)).toEqual({ deltaMs: 510, at: 1510 });
  });
  test("nothing near leaves the drag alone", () => expect(snapDelta(span, "end", 480, [1000], 50)).toEqual({ deltaMs: 480, at: null }));
});
