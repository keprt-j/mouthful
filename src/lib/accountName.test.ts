import type { UserIdentity } from "@supabase/supabase-js";
import { expect, test } from "vitest";
import { accountName, accountServices, nameFits, personaOf, tidyName } from "./accountName";

const identity = (provider: string, name: string, created_at: string): UserIdentity => ({
  id: provider,
  identity_id: provider,
  user_id: "u1",
  provider,
  created_at,
  identity_data: { full_name: name },
});

test("signing in with a second service adds it without changing the name", () => {
  const discord = identity("discord", "ada_draws", "2026-12-30T03:03:49Z");
  const google = identity("google", "Ada Lovelace", "2026-12-30T03:04:44Z");
  expect(accountName({ user_metadata: { full_name: "ada_draws" }, identities: [discord] })).toBe("ada_draws");
  const both = { user_metadata: { full_name: "Ada Lovelace" }, identities: [google, discord] };
  expect(accountName(both)).toBe("ada_draws");
  expect(accountServices(both)).toEqual(["Discord", "Google"]);
});

test("an account with no name anywhere is still called something", () => {
  expect(accountName({ user_metadata: {}, identities: [] })).toBe("Player");
  expect(accountName({ user_metadata: { name: "Bo" } })).toBe("Bo");
});

test("a picked name wins over every service, and messy input is tidied", () => {
  const google = identity("google", "Ada Lovelace", "2026-12-30T03:04:44Z");
  const user = { id: "u1", user_metadata: { full_name: "Ada Lovelace" }, identities: [google], app_metadata: { mouthful: { name: "Loud Ada", look: 7 } } };
  expect(accountName(user)).toBe("Loud Ada");
  expect(personaOf(user)).toEqual({ name: "Loud Ada", look: 7 });
  expect(personaOf({ ...user, app_metadata: {} })).toBeNull();
  expect(tidyName("  Loud \n\t Ada\u200b\u202e ")).toBe("Loud Ada");
  expect(nameFits(" a ")).toBe(false);
  expect(nameFits("ab")).toBe(true);
  expect(nameFits("x".repeat(21))).toBe(false);
});
