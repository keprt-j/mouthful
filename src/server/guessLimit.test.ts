import { describe, expect, test } from "vitest";
import { createGuessLimit } from "./guessLimit";

describe("Room Code guesses", () => {
  test("an address is blocked after too many misses, then allowed again later", () => {
    const guesses = createGuessLimit(3, 1000);
    expect(guesses.blocked("1.1.1.1", 0)).toBe(false);
    guesses.miss("1.1.1.1", 0);
    guesses.miss("1.1.1.1", 10);
    guesses.miss("1.1.1.1", 20);
    expect(guesses.blocked("1.1.1.1", 30)).toBe(true);
    expect(guesses.blocked("2.2.2.2", 30)).toBe(false);
    expect(guesses.blocked("1.1.1.1", 1021)).toBe(false);
  });
});
