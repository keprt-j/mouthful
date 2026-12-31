import { isListingId } from "../lib/workshop";
import type { Contact } from "./contact";
import type { Visitor, Workshop } from "./workshop";

export interface Reply {
  status: number;
  body: unknown;
  picture?: { bytes: Buffer; type: string };
}

const reply = (done: { ok: boolean; status?: number }): Reply => ({ status: done.ok ? 200 : (done.status ?? 400), body: done });
const missing: Reply = { status: 404, body: { error: "Not found" } };
const signIn: Reply = { status: 401, body: { error: "Sign in first." } };

/** Browsing is open to everyone. Everything else needs somebody signed in. */
export async function workshopRoute(shop: Workshop, contact: Contact, who: Visitor | null, method: string, url: URL, body: () => Promise<Record<string, unknown>>): Promise<Reply> {
  const [id = "", act = "", extra] = url.pathname.replace(/^\/api\/workshop\/?/, "").split("/");
  if (extra !== undefined) return missing;

  if (method === "GET" && !id) {
    const q = url.searchParams;
    const source = q.get("source");
    return { status: 200, body: await shop.browse({ q: q.get("q") ?? "", language: q.get("language") ?? "", source: source === "youtube" || source === "file" ? source : "", page: Number(q.get("page") ?? 0), who: who?.id }) };
  }
  if (method === "GET" && isListingId(id) && !act) {
    const listing = await shop.open(id, who);
    return listing ? { status: 200, body: listing } : { status: 404, body: { error: "That Clip isn't in the Workshop any more." } };
  }
  if (method === "GET" && isListingId(id) && act === "still") {
    const picture = await shop.still(id);
    return picture ? { status: 200, body: null, picture } : missing;
  }
  if (!who) return signIn;

  if (method === "POST" && !id) {
    const b = await body();
    return reply(await shop.publish(who, b.clip, b.language, b.file, b.still));
  }
  if (method === "GET" && id === "mine" && !act) {
    const mine = await shop.mine(who);
    if (!who.reviewer) return { status: 200, body: mine };
    const [review, messages] = await Promise.all([shop.review(who), contact.list(who)]);
    return { status: 200, body: { ...mine, waiting: (review?.reported.length ?? 0) + (messages?.length ?? 0) } };
  }
  if (method === "GET" && id === "review" && !act) {
    const [review, messages] = await Promise.all([shop.review(who), contact.list(who)]);
    return review ? { status: 200, body: { ...review, messages } } : missing;
  }
  if (method === "DELETE" && id === "blocks" && isListingId(act)) return reply(await shop.unblock(who, act));
  if (method === "DELETE" && id === "messages" && isListingId(act)) return reply(await contact.settle(who, act));
  if (!isListingId(id)) return missing;
  if (method === "GET" && act === "maker") {
    const clips = await shop.makerClips(who, id);
    return clips === null ? missing : { status: 200, body: { clips } };
  }
  if (method === "DELETE" && !act) return reply(await shop.remove(who, id));
  if (method === "POST" && act === "link") return reply(await shop.relink(who, id, (await body()).url));
  if (method === "POST" && act === "report") {
    const b = await body();
    return reply(await shop.report(who, id, b.reason, b.note));
  }
  if (method === "POST" && act === "decide") return reply(await shop.decide(who, id, (await body()).verdict));
  return missing;
}
