/** Private messages to whoever runs Mouthful. Anyone can send one; only reviewers can read them. */
import { randomUUID } from "node:crypto";
import { isTopic, looksLikeEmail, MAX_MESSAGE, MIN_MESSAGE, type Message } from "../lib/contact";
import { isListingId } from "../lib/workshop";
import type { Visitor } from "./workshop";

export const MAX_WAITING = 500;
export const MAX_SENT_PER_HOUR = 5;
const HOUR = 3_600_000;

export interface ContactStore {
  messages(): Promise<Message[]>;
  put(message: Message): Promise<void>;
  remove(id: string): Promise<void>;
}

type Done = { ok: true } | { ok: false; error: string; status: number };
const fail = (error: string, status = 400): Done => ({ ok: false, error, status });

/** Line breaks stay, and invisible characters go. */
const tidy = (raw: unknown) =>
  typeof raw === "string"
    ? raw
        .normalize("NFC")
        .replace(/\r\n?/g, "\n")
        .replace(/[^\P{C}\n]/gu, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : "";

export type Contact = ReturnType<typeof createContact>;

export function createContact(store: ContactStore, now = () => new Date()) {
  /** Kept in memory only, and never beside a message. */
  const sent = new Map<string, number[]>();

  return {
    async send(from: string, body: Record<string, unknown>): Promise<Done> {
      // People can't see this field, so only a bot fills it in. It's told it worked, so it doesn't try again.
      if (body.website) return { ok: true };
      if (!isTopic(body.topic)) return fail("Choose what this is about.");
      const message = tidy(body.message);
      if ([...message].length < MIN_MESSAGE) return fail("Say a little more, so we know what to do.");
      if ([...message].length > MAX_MESSAGE) return fail(`Messages can be up to ${MAX_MESSAGE} characters.`);
      const email = tidy(body.email);
      if (email && !looksLikeEmail(email)) return fail("That email address doesn't look right.");
      const at = now().getTime();
      for (const [who, times] of sent) if (times.every((t) => at - t >= HOUR)) sent.delete(who);
      const recent = (sent.get(from) ?? []).filter((t) => at - t < HOUR);
      if (recent.length >= MAX_SENT_PER_HOUR) return fail("You've sent several messages this hour. Try again later.", 429);
      // Counted before anything waits, so a burst can't slip past.
      sent.set(from, [...recent, at]);
      if ((await store.messages()).length >= MAX_WAITING) return fail("We can't take more messages right now. Try again tomorrow.", 503);
      await store.put({ id: randomUUID(), topic: body.topic, message, email, listing: isListingId(body.listing) ? body.listing : null, at: new Date(at).toISOString() });
      return { ok: true };
    },

    async list(who: Visitor | null): Promise<Message[] | null> {
      if (!who?.reviewer) return null;
      return (await store.messages()).sort((a, b) => a.at.localeCompare(b.at));
    },

    async settle(who: Visitor | null, id: string): Promise<Done> {
      if (!who?.reviewer) return fail("Only reviewers can do that.", 403);
      await store.remove(id);
      return { ok: true };
    },
  };
}

export function createMemoryContactStore(): ContactStore {
  const all = new Map<string, Message>();
  return {
    messages: async () => [...all.values()],
    put: async (m) => void all.set(m.id, m),
    remove: async (id) => void all.delete(id),
  };
}
