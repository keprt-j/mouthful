import { expect, test } from "vitest";
import { change, redo, startHistory, undo } from "./history";

test("undo and redo walk the same steps", () => {
  const h = change(change(startHistory(1), 2), 3);
  expect(undo(h).now).toBe(2);
  expect(undo(undo(undo(h))).now).toBe(1);
  expect(redo(undo(h)).now).toBe(3);
});

test("one drag is one step", () => {
  const h = change(change(change(startHistory(1), 2, "drag-1"), 3, "drag-1"), 4, "drag-2");
  expect(undo(h).now).toBe(3);
  expect(undo(undo(h)).now).toBe(1);
});

test("a change after undo starts a new branch and a new step", () => {
  const h = change(undo(change(startHistory(1), 2, "a")), 5, "a");
  expect(h.future).toEqual([]);
  expect(undo(h).now).toBe(1);
});
