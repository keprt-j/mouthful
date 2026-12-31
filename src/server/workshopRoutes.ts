import { isListingId, isPart, MAX_POSTER_BYTES, MAX_VIDEO_BYTES, type Part } from "../lib/workshop";
import type { FileAt, Visitor, Workshop } from "./workshop";

export interface Reply {
  status: number;
  body: unknown;
  file?: FileAt & { type: string };
}

/** The raw bytes of an upload. `read` gives null once there are more than `limit`. */
export interface Upload {
  size: number;
  read(limit: number): Promise<Buffer | null>;
}

const reply = (done: { ok: boolean; status?: number }): Reply => ({ status: done.ok ? 200 : (done.status ?? 400), body: done });
const signIn: Reply = { status: 401, body: { error: "Sign in first." } };

/** Browsing is open to everyone. Everything else needs somebody signed in. */
export async function workshopRoute(shop: Workshop, who: Visitor | null, method: string, url: URL, body: () => Promise<Record<string, unknown>>, upload?: Upload): Promise<Reply> {
  const [id = "", act = "", extra, more] = url.pathname.replace(/^\/api\/workshop\/?/, "").split("/");
  const missing: Reply = { status: 404, body: { error: "Not found" } };
  if (method === "GET" && isListingId(id) && act === "files" && isPart(extra) && more === undefined) {
    const file = await shop.file(id, extra, who);
    return file ? { status: 200, body: null, file } : missing;
  }
  if (extra !== undefined) return missing;

  if (method === "GET" && !id) {
    const q = url.searchParams;
    return { status: 200, body: await shop.browse({ q: q.get("q") ?? "", language: q.get("language") ?? "", source: q.get("source") === "youtube" ? "youtube" : q.get("source") === "file" ? "file" : "", page: Number(q.get("page") ?? 0), who: who?.id }) };
  }
  if (method === "GET" && isListingId(id) && !act) {
    const listing = await shop.open(id, who);
    return listing ? { status: 200, body: listing } : { status: 404, body: { error: "That Clip isn't in the Workshop any more." } };
  }
  if (!who) return signIn;

  if (method === "POST" && !id) {
    const b = await body();
    return reply(await shop.publish(who, b.clip, b.language, b.uploads));
  }
  if (method === "POST" && id === "uploads" && isPart(act) && upload) {
    const part: Part = act;
    const limit = part === "poster" ? MAX_POSTER_BYTES : MAX_VIDEO_BYTES;
    return reply(await shop.upload(who, part, upload.size, () => upload.read(limit)));
  }
  if (method === "GET" && id === "mine" && !act) return { status: 200, body: await shop.mine(who) };
  if (method === "GET" && id === "review" && !act) {
    const review = await shop.review(who);
    return review ? { status: 200, body: review } : missing;
  }
  if (method === "DELETE" && id === "blocks" && isListingId(act)) return reply(await shop.unblock(who, act));
  if (!isListingId(id)) return missing;
  if (method === "GET" && act === "maker") {
    const clips = await shop.makerClips(who, id);
    return clips === null ? missing : { status: 200, body: { clips } };
  }
  if (method === "DELETE" && !act) return reply(await shop.remove(who, id));
  if (method === "POST" && act === "report") {
    const b = await body();
    return reply(await shop.report(who, id, b.reason, b.note));
  }
  if (method === "POST" && act === "decide") return reply(await shop.decide(who, id, (await body()).verdict));
  return missing;
}
