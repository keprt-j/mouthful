import type { Role } from "./types";

/** Eight hues spaced around the wheel, bright enough to read on the black editor. */
export const ROLE_COLORS = ["#f0b429", "#2ec4b6", "#ff5a36", "#4d8dff", "#c77dff", "#7dce3a", "#ff4f8b", "#ff9f1c"];

function hue(color: string): number | null {
  const hex = color.trim().replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const span = max - min;
  if (span < 0.08) return null;
  const raw = max === r ? (g - b) / span : max === g ? (b - r) / span + 2 : (r - g) / span + 4;
  return ((raw * 60) + 360) % 360;
}

function tooClose(a: string, b: string): boolean {
  if (a.toLowerCase() === b.toLowerCase()) return true;
  const ha = hue(a);
  const hb = hue(b);
  if (ha === null || hb === null) return false;
  const gap = Math.abs(ha - hb);
  return Math.min(gap, 360 - gap) < 28;
}

/** The first palette color that is not already close to one in use. */
export function nextRoleColor(used: string[]): string {
  return ROLE_COLORS.find((color) => used.every((taken) => !tooClose(color, taken))) ?? ROLE_COLORS[used.length % ROLE_COLORS.length];
}

/** Keep a Role's color when it is distinct. Replace missing or look-alike colors. */
export function contrastRoles(roles: Role[]): Role[] {
  const used: string[] = [];
  return roles.map((role) => {
    const color = role.color && used.every((taken) => !tooClose(role.color, taken)) ? role.color : nextRoleColor(used);
    used.push(color);
    return color === role.color ? role : { ...role, color };
  });
}
