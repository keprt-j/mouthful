import { expect, test } from "vitest";
import { createContact, createMemoryContactStore, MAX_SENT_PER_HOUR, MAX_WAITING } from "./contact";

const bo = { id: "bo", persona: null, reviewer: false };
const mod = { id: "mod", persona: null, reviewer: true };
const note = (over = {}) => ({ topic: "takedown", message: "Please take this\r\ndown\u200b, it's mine.", email: " me@example.com ", ...over });

test("only reviewers can read and settle messages", async () => {
  const contact = createContact(createMemoryContactStore());
  expect(await contact.send("1.1.1.1", note())).toEqual({ ok: true });
  expect(await contact.list(null)).toBeNull();
  expect(await contact.list(bo)).toBeNull();
  const [m] = (await contact.list(mod))!;
  expect(m).toMatchObject({ topic: "takedown", message: "Please take this\ndown, it's mine.", email: "me@example.com", listing: null });
  expect(JSON.stringify(m)).not.toContain("1.1.1.1");
  expect((await contact.settle(bo, m.id)).ok).toBe(false);
  await contact.settle(mod, m.id);
  expect(await contact.list(mod)).toEqual([]);
});

test("a message needs a topic, some words, and an email that could be one", async () => {
  const contact = createContact(createMemoryContactStore());
  for (const bad of [{ topic: "x" }, { message: "hi" }, { message: "a".repeat(2001) }, { email: "nope" }, { email: "a@b.co?bcc=x@y.co" }]) expect((await contact.send("a", note(bad))).ok).toBe(false);
  expect((await contact.send("a", note({ email: "" }))).ok).toBe(true);
});

test("one address can't flood it, even all at once, and bots go nowhere", async () => {
  let clock = 0;
  const contact = createContact(createMemoryContactStore(), () => new Date(clock));
  expect((await contact.send("bot", note({ website: "x" }))).ok).toBe(true);
  expect(await contact.list(mod)).toEqual([]);
  const tries = await Promise.all(Array.from({ length: MAX_SENT_PER_HOUR + 3 }, () => contact.send("a", note())));
  expect(tries.filter((t) => t.ok)).toHaveLength(MAX_SENT_PER_HOUR);
  clock = 3_700_000;
  expect((await contact.send("a", note())).ok).toBe(true);
});

test("it stops taking messages once too many wait", async () => {
  const store = createMemoryContactStore();
  for (let i = 0; i < MAX_WAITING; i++) await store.put({ id: String(i), topic: "other", message: "hello there", email: "", listing: null, at: "" });
  expect(await createContact(store).send("a", note())).toMatchObject({ ok: false, status: 503 });
});
