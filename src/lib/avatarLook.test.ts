import { expect, test } from "vitest";
import { personaOf } from "./accountName";
import { customDrops, fromLook, holdPoint, REACH, readAvatar, readHex, shuffleColors, shuffleShape, toHex, toHsv, tooDark } from "./avatarLook";

const made = fromLook(1957893870, "#e23b3b", "#e8b44b");

test("a hand-made avatar comes back from the account unchanged", () => {
  const user = { id: "u1", user_metadata: {}, app_metadata: { mouthful: { name: "Ada", look: 7, avatar: made } } };
  expect(personaOf(user)?.avatar).toEqual(made);
  expect(personaOf({ ...user, app_metadata: { mouthful: { name: "Ada", look: 7, avatar: { points: [] } } } })).toEqual({ name: "Ada", look: 7 });
});

test("only three points and two real colors make an avatar", () => {
  expect(readAvatar({ ...made, extra: "x" })).toEqual(made);
  expect(readAvatar({ ...made, points: made.points.slice(1) })).toBeNull();
  expect(readAvatar({ ...made, colors: ["url(x)", "#ffffff"] })).toBeNull();
  expect(readAvatar({ ...made, fullness: 400 })).toBeNull();
  expect(readAvatar({ ...made, points: [null, null, null] })).toBeNull();
});

test("points can't leave the plane, and every shuffled shape is valid", () => {
  const far = holdPoint(100, 100);
  expect(Math.hypot(far.x - 50, far.y - 50)).toBeLessThan(REACH + 0.1);
  for (let i = 0; i < 200; i++) {
    const a = { ...shuffleShape(), colors: shuffleColors() };
    expect(readAvatar(a)).toEqual(a);
    expect(a.colors.some(tooDark)).toBe(false);
  }
});

test("shuffled colors are never too dark, even deep blue", () => {
  const rolls = [240 / 360, 0.5, 0.5, 0, 1, 0, 1, 0];
  let i = 0;
  expect(shuffleColors(() => rolls[i++]).some(tooDark)).toBe(false);
});

test("moving a point moves the shape, and fullness thickens it", () => {
  const moved = { ...made, points: [{ x: 20, y: 50, tone: 1 as const }, made.points[1], made.points[2]] as typeof made.points };
  expect(customDrops(moved)).toContainEqual(expect.objectContaining({ x: 20, y: 50, tone: 1 }));
  expect(customDrops({ ...made, fullness: 100 })[0].r).toBeGreaterThan(customDrops({ ...made, fullness: 0 })[0].r);
});

test("colors survive the wheel, and typed codes are forgiving", () => {
  for (const c of ["#e23b3b", "#e8b44b", "#2ec4b6", "#4d8dff", "#000000", "#ffffff"]) expect(toHex(toHsv(c))).toBe(c);
  expect(readHex(" E23B3B ")).toBe("#e23b3b");
  expect(readHex("#fa0")).toBe("#ffaa00");
  expect(readHex("red")).toBeNull();
  expect(tooDark("#101010")).toBe(true);
});
