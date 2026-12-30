import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const tokens = read("src/app/tokens.css");
const css = read("src/app/globals.css");
const code = (fs.readdirSync("src", { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => read(`src/${f}`)).join("\n");

function hue(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const max = Math.max(r, g, b);
  const spread = max - Math.min(r, g, b);
  return 60 * (max === r ? (g - b) / spread : max === g ? 2 + (b - r) / spread : 4 + (r - g) / spread);
}

test("every shade between black and bone has the same hue", () => {
  for (const name of ["void", "shade", "rule-soft", "rule", "dust", "fog", "bone"]) {
    const hex = new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(tokens)![1];
    // The darkest shade has only a few steps per channel, so its hue can't land exactly.
    expect(Math.abs(hue(hex) - 35), `${name} ${hex}`).toBeLessThan(name === "void" ? 6 : 3);
  }
});

test("colours come from the tokens", () => {
  const strays = css.split("\n").filter((line) => /#[0-9a-f]{6}\b/i.test(line) || (/rgb\(/.test(line) && !line.includes("--fade:")));
  expect(strays).toEqual([]);
});

test("nothing takes the focus ring away", () => {
  expect(css).toContain("outline: 2px solid var(--lamp) !important");
  expect(css + code).not.toMatch(/outline(-width|-style)?: ?["']?(none|0)\b/);
});

test("heights use svh, so phone pages don't jump", () => {
  expect(css + code).not.toMatch(/\d(vh|dvh|lvh)\b/);
});

test("fades are eased", () => {
  const raw = css.split("\n").filter((line) => line.includes("linear-gradient(") && !line.includes("var(--fade)") && !line.startsWith(".piece "));
  expect(raw).toEqual([]);
});

test("button text stays on one line", () => {
  expect(css).toContain("button, .btn { white-space: nowrap; }");
});
