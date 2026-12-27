import { describe, expect, test } from "vitest";
import { aimingAt } from "./menuAim";

const submenu = { left: 0, right: 100, top: 0, bottom: 200 };

describe("menu aim", () => {
  test("a diagonal move toward the submenu keeps it open", () => {
    expect(aimingAt({ x: 200, y: 20 }, { x: 170, y: 50 }, submenu)).toBe(true);
  });

  test("moving away or straight down lets it close", () => {
    expect(aimingAt({ x: 200, y: 20 }, { x: 230, y: 30 }, submenu)).toBe(false);
    expect(aimingAt({ x: 200, y: 20 }, { x: 200, y: 60 }, submenu)).toBe(false);
  });
});
