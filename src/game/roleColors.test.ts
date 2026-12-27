import { describe, expect, test } from "vitest";
import { contrastRoles, nextRoleColor } from "./roleColors";

describe("role colors", () => {
  test("a new Role does not reuse a gold already on the Clip", () => {
    expect(nextRoleColor(["#f59e0b"])).not.toBe("#f0b429");
    expect(nextRoleColor(["#f59e0b"]).toLowerCase()).not.toBe("#f59e0b");
  });

  test("look-alike Role colors are pulled apart", () => {
    const roles = contrastRoles([
      { id: "r1", name: "Speed", color: "#f59e0b" },
      { id: "r2", name: "Role 2", color: "#d99a00" },
    ]);
    expect(roles[0].color).toBe("#f59e0b");
    expect(roles[1].color).not.toBe("#d99a00");
    expect(roles[1].color).not.toBe(roles[0].color);
  });
});
