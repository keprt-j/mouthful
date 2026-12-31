/**
 * Mouthful server: Next.js plus a WebSocket Room adapter on one port.
 *
 * Rooms live in memory. Takes and Room-only Clip files live on local disk. A dropped socket has a short
 * grace period so a refresh or a brief network blip can reclaim the same seat.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import fs from "node:fs";
import path from "node:path";
import { parse } from "node:url";
import next from "next";
import { WebSocketServer, WebSocket } from "ws";
import { createAccountService, MAX_SCRIPT_BYTES, type AccountService, type Person } from "../src/server/accounts";
import { parseAction } from "../src/server/actions";
import { roomForViewer } from "../src/game/view";
import { createFileWorkshopStore } from "../src/server/fileWorkshop";
import { createGuessLimit } from "../src/server/guessLimit";
import { createRoomService, MAX_TAKE_BYTES, sweepOrphanMedia } from "../src/server/live";
import { createSupabaseAccountStore } from "../src/server/supabaseAccounts";
import { createSupabaseWorkshopStore } from "../src/server/supabaseWorkshop";
import { createWorkshopService, type WorkshopService } from "../src/server/workshop";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3000);
const DATA = path.resolve(process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.DATA_DIR || ".data");

interface Client {
  ws: WebSocket;
  playerId: string;
  isScreen: boolean;
}

const clients = new Map<string, Set<Client>>();
const hits = new Map<string, number[]>();
const guesses = createGuessLimit();

function sockets(code: string): Set<Client> {
  let set = clients.get(code);
  if (!set) {
    set = new Set();
    clients.set(code, set);
  }
  return set;
}

function send(ws: WebSocket, msg: unknown) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function broadcast(code: string) {
  const snap = service.snapshot(code);
  if (!snap) return;
  const room = roomForViewer(snap.room);
  for (const c of sockets(code)) send(c.ws, { type: "state", room, youId: c.isScreen ? null : c.playerId });
}

const service = createRoomService({
  takesDir: path.join(DATA, "takes"),
  mediaDir: path.join(DATA, "room-media"),
  onChange: broadcast,
  onClose: (code, room) => {
    const view = roomForViewer(room);
    for (const c of sockets(code)) send(c.ws, { type: "state", room: view, youId: c.isScreen ? null : c.playerId });
    clients.delete(code);
  },
});

let accountService: AccountService | null | undefined;
/** Null when this server has no Supabase settings. Everything else still works. Next.js reads .env as it starts, so this waits until it's asked for. */
function accounts(): AccountService | null {
  if (accountService === undefined) {
    const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: open, SUPABASE_SECRET_KEY: secret } = process.env;
    accountService = url && open && secret ? createAccountService(createSupabaseAccountStore(url, secret)) : null;
  }
  return accountService;
}

let workshopService: WorkshopService | undefined;
/** Supabase when accounts are on, otherwise a file on this machine so a local server can still list Clips. */
function workshop(): WorkshopService {
  if (!workshopService) {
    const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret } = process.env;
    const store = url && secret ? createSupabaseWorkshopStore(url, secret) : createFileWorkshopStore(path.join(DATA, "workshop.json"));
    workshopService = createWorkshopService(store);
  }
  return workshopService;
}

sweepOrphanMedia(service.takesDir, service.mediaDir, new Set(service.codes()));

function json(res: ServerResponse, status: number, body: unknown, extra?: Record<string, string>) {
  res.writeHead(status, { "content-type": "application/json", ...extra });
  res.end(JSON.stringify(body));
}

function ipOf(req: IncomingMessage): string {
  // Railway's proxy makes every request, and names the real sender here. Anywhere else, anyone could fake this header.
  const real = process.env.RAILWAY_ENVIRONMENT ? header(req, "x-real-ip") : "";
  return real || (req.socket.remoteAddress ?? "unknown");
}

function rateLimited(req: IncomingMessage, max = 40, windowMs = 10_000): boolean {
  const now = Date.now();
  const ip = ipOf(req);
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > max;
}

function originOk(req: IncomingMessage): boolean {
  const origin = header(req, "origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === header(req, "host");
  } catch {
    return false;
  }
}

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > limit) throw new Error("Upload too large.");
    chunks.push(buf);
  }
  if (!size) throw new Error("Upload was empty.");
  return Buffer.concat(chunks);
}

async function readJson(req: IncomingMessage, limit = 4096): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > limit) throw new Error("Body too large.");
    chunks.push(buf);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString()) as Record<string, unknown>;
}

const MIME: Record<string, string> = {
  ".webm": "video/webm",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".mov": "video/quicktime",
  ".aac": "audio/aac",
};

async function serveFile(req: IncomingMessage, res: ServerResponse, file: string, mime?: string) {
  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(file);
  } catch {
    return json(res, 404, { error: "Not found" });
  }
  if (!stat.isFile()) return json(res, 404, { error: "Not found" });
  const type = mime ?? MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  const range = req.headers.range;
  if (range) {
    const [s, e] = range.replace("bytes=", "").split("-");
    const start = Number(s);
    const end = e ? Number(e) : stat.size - 1;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end >= stat.size || start > end) {
      res.writeHead(416, { "content-range": `bytes */${stat.size}` });
      res.end();
      return;
    }
    const origin = header(req, "origin");
    res.writeHead(206, {
      "content-type": type,
      "content-range": `bytes ${start}-${end}/${stat.size}`,
      "accept-ranges": "bytes",
      "content-length": end - start + 1,
      "cache-control": "private, max-age=60",
      ...(origin && originOk(req)
        ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" }
        : {}),
    });
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  const origin = header(req, "origin");
  res.writeHead(200, {
    "content-type": type,
    "content-length": stat.size,
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=60",
    ...(origin && originOk(req)
      ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" }
      : {}),
  });
  fs.createReadStream(file).pipe(res);
}

const safe = (s: string) => /^[A-Za-z0-9._-]+$/.test(s) && !s.includes("..");

function header(req: IncomingMessage, name: string): string {
  const value = req.headers[name];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function cookie(req: IncomingMessage, name: string): string {
  for (const part of header(req, "cookie").split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function mediaKey(req: IncomingMessage, url: URL, code: string): string {
  return (
    header(req, "x-player-key") ||
    header(req, "x-host-key") ||
    url.searchParams.get("k") ||
    cookie(req, `mp_${code}`)
  );
}

function remainingClients(code: string, except: Client): { playerId: string; isScreen: boolean }[] {
  return [...sockets(code)].filter((c) => c !== except).map((c) => ({ playerId: c.playerId, isScreen: c.isScreen }));
}

const isDubId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
const strings = (list: unknown): string[] => (Array.isArray(list) ? list.filter((s) => typeof s === "string") : []);

/** Sign-in, saved Clips and kept Dubs. The browser proves who it is with the token Supabase gave it. */
async function handleAccounts(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
  const p = url.pathname;
  const keep = /^\/api\/rooms\/([A-Z]{4})\/keep$/.exec(p);
  if (!keep && !/^\/api\/(account|voices)(\/|$)/.test(p)) return false;
  const people = accounts();
  if (p === "/api/account/config" && req.method === "GET") {
    json(res, 200, people ? { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_PUBLISHABLE_KEY } : {});
    return true;
  }
  if (!people) return json(res, 503, { error: "Accounts aren't set up on this server." }), true;
  const route = `${req.method} ${p}`;

  // A voice belongs to whoever recorded it, with or without an account, so these take the Player's key instead.
  if (route === "POST /api/voices") {
    const body = await readJson(req, 16 * 1024);
    const claims = (Array.isArray(body.dubs) ? body.dubs : []).filter((c) => isDubId(c?.id) && typeof c.key === "string").slice(0, 50);
    return json(res, 200, { dubs: await people.dubsWithVoice(claims) }), true;
  }
  if (route === "POST /api/voices/remove") {
    const body = await readJson(req);
    const done = isDubId(body.id) && typeof body.key === "string" ? await people.removeVoice(body.id, body.key) : { ok: false, error: "Bad request." };
    return json(res, done.ok ? 200 : 403, done), true;
  }

  const person: Person | null = await people.person(header(req, "authorization").replace(/^Bearer /, ""));
  if (!person) return json(res, 401, { error: "Sign in again." }), true;

  if (keep && req.method === "POST") {
    const dub = service.lastDub(keep[1], header(req, "x-player-key"));
    if (!dub) return json(res, 403, { error: "There's no Dub here for you to keep." }), true;
    const done = await people.keepDub(person.id, dub);
    return json(res, done.ok ? 200 : 400, { ...done, id: dub.id }), true;
  }
  if (route === "PATCH /api/account") {
    const body = await readJson(req);
    const done = await people.setPersona(person.id, body.name, body.look, body.avatar);
    return json(res, done.ok ? 200 : 400, done), true;
  }
  if (route === "GET /api/account/clips") return json(res, 200, { clips: await people.clips(person.id) }), true;
  if (route === "POST /api/account/clips") {
    const body = await readJson(req, 4 * MAX_SCRIPT_BYTES);
    const done = await people.saveClips(person.id, Array.isArray(body.clips) ? body.clips : []);
    return json(res, done.ok ? 200 : 400, done), true;
  }
  if (route === "POST /api/account/clips/remove") {
    const body = await readJson(req, 64 * 1024);
    await people.removeClips(person.id, strings(body.ids));
    return json(res, 200, { ok: true }), true;
  }
  if (route === "GET /api/account/dubs") return json(res, 200, { dubs: await people.dubs(person.id) }), true;
  const one = /^\/api\/account\/dubs\/([^/]+)$/.exec(p);
  if (one && isDubId(one[1])) {
    if (req.method === "GET") {
      const dub = await people.openDub(person.id, one[1]);
      return json(res, dub ? 200 : 404, dub ?? { error: "That Dub isn't in your account." }), true;
    }
    if (req.method === "DELETE") {
      await people.letGo(person.id, one[1]);
      return json(res, 200, { ok: true }), true;
    }
  }
  if (route === "DELETE /api/account") {
    await people.removePerson(person.id);
    return json(res, 200, { ok: true }), true;
  }
  return json(res, 404, { error: "Not found" }), true;
}

const listingId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

/** Browse is open. Publishing, removing, and packing need an Account. Reports and upvotes use a visitor key. */
async function handleWorkshop(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
  const p = url.pathname;
  if (!p.startsWith("/api/workshop")) return false;
  const shop = workshop();
  const people = accounts();
  const token = header(req, "authorization").replace(/^Bearer /, "");
  const person: Person | null = people && token ? await people.person(token) : null;
  const visitor = header(req, "x-visitor") || url.searchParams.get("visitor") || "";
  const voter = person?.id || visitor;

  if (p === "/api/workshop" && req.method === "GET") {
    const q = Object.fromEntries(url.searchParams);
    return json(res, 200, {
      listings: await shop.browse({ ...q, mature: q.mature === "1" || q.age === "18+", owner: person?.id }),
      packs: await shop.packs({ ...q, mature: q.mature === "1" || q.age === "18+", owner: person?.id }),
    }), true;
  }
  if (p === "/api/workshop/mine" && req.method === "GET") {
    if (!person) return json(res, 401, { error: "Sign in again." }), true;
    return json(res, 200, { listings: await shop.mine(person.id) }), true;
  }
  if (p === "/api/workshop/publish" && req.method === "POST") {
    if (!people) return json(res, 503, { error: "Publishing needs an Account, and accounts aren't set up on this server." }), true;
    if (!person) return json(res, 401, { error: "Sign in to publish." }), true;
    const body = await readJson(req, 4 * MAX_SCRIPT_BYTES);
    const done = await shop.publish(person, body);
    return json(res, done.ok ? 200 : 400, done), true;
  }
  if (p === "/api/workshop/packs" && req.method === "POST") {
    if (!people) return json(res, 503, { error: "Publishing needs an Account, and accounts aren't set up on this server." }), true;
    if (!person) return json(res, 401, { error: "Sign in to publish." }), true;
    const body = await readJson(req, 16 * 1024);
    const done = await shop.publishPack(person, body);
    return json(res, done.ok ? 200 : 400, done), true;
  }

  const pack = /^\/api\/workshop\/packs\/([^/]+)$/.exec(p);
  if (pack && listingId(pack[1])) {
    if (req.method === "GET") {
      const found = await shop.openPack(pack[1], person?.id);
      return json(res, found ? 200 : 404, found ?? { error: "That Pack isn't in the Workshop." }), true;
    }
    if (req.method === "DELETE") {
      if (!person) return json(res, 401, { error: "Sign in again." }), true;
      const done = await shop.unpublishPack(person.id, pack[1]);
      return json(res, done.ok ? 200 : 403, done), true;
    }
  }

  const one = /^\/api\/workshop\/([^/]+)(?:\/(report|upvote))?$/.exec(p);
  if (one && listingId(one[1])) {
    if (!one[2] && req.method === "GET") {
      const listing = await shop.open(one[1], person?.id);
      return json(res, listing ? 200 : 404, listing ?? { error: "That Clip isn't in the Workshop." }), true;
    }
    if (!one[2] && req.method === "DELETE") {
      if (!person) return json(res, 401, { error: "Sign in again." }), true;
      const done = await shop.unpublish(person.id, one[1]);
      return json(res, done.ok ? 200 : 403, done), true;
    }
    if (one[2] === "report" && req.method === "POST") {
      const body = await readJson(req);
      const reporter = person?.id || (typeof body.visitor === "string" ? body.visitor : visitor);
      const done = await shop.report(one[1], reporter, body.reason);
      return json(res, done.ok ? 200 : 400, done), true;
    }
    if (one[2] === "upvote" && req.method === "POST") {
      const body = await readJson(req);
      const who = person?.id || (typeof body.visitor === "string" ? body.visitor : voter);
      const done = await shop.upvote(one[1], who);
      return json(res, done.ok ? 200 : 400, done), true;
    }
  }
  return json(res, 404, { error: "Not found" }), true;
}

async function handleApi(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
  const p = url.pathname;
  if (p.startsWith("/api/") || p.startsWith("/media/")) {
    if (!originOk(req)) return json(res, 403, { error: "Origin is not allowed." }), true;
    if (p.startsWith("/api/") && rateLimited(req)) return json(res, 429, { error: "Too many requests." }), true;
  }

  try {
    if (await handleAccounts(req, res, url)) return true;
  } catch (err) {
    console.error("Accounts:", err instanceof Error ? err.message : err);
    return json(res, 502, { error: "Your account can't be reached right now. Try again in a moment." }), true;
  }

  try {
    if (await handleWorkshop(req, res, url)) return true;
  } catch (err) {
    console.error("Workshop:", err instanceof Error ? err.message : err);
    return json(res, 502, { error: "The Workshop can't be reached right now. Try again in a moment." }), true;
  }

  if (p === "/api/rooms" && req.method === "POST") {
    try {
      json(res, 200, service.create());
    } catch (err) {
      json(res, 503, { error: err instanceof Error ? err.message : "Could not create a Room." });
    }
    return true;
  }

  let m = /^\/api\/rooms\/([A-Z]{4})\/session$/.exec(p);
  if (m && req.method === "POST") {
    const code = m[1];
    if (!service.snapshot(code)) return json(res, 404, { error: "No Room with that code." }), true;
    try {
      const body = await readJson(req);
      const key = typeof body.key === "string" ? body.key : "";
      if (!service.canRead(code, key)) return json(res, 403, { error: "Not in this Room." }), true;
      json(res, 200, { ok: true }, { "set-cookie": `mp_${code}=${encodeURIComponent(key)}; Path=/; SameSite=Lax` });
    } catch {
      json(res, 400, { error: "Bad session." });
    }
    return true;
  }

  m = /^\/api\/rooms\/([A-Z]{4})\/takes$/.exec(p);
  if (m && req.method === "POST") {
    const code = m[1];
    const player = url.searchParams.get("player") ?? "";
    const line = url.searchParams.get("line") ?? "";
    if (!service.snapshot(code) || !safe(player) || !safe(line)) return json(res, 400, { error: "Bad upload" }), true;
    const denied = service.denyTakeUpload(code, player, header(req, "x-player-key"), line);
    if (denied) return json(res, 403, { error: denied }), true;
    const type = req.headers["content-type"] ?? "";
    if (type && !type.startsWith("audio/") && type !== "application/octet-stream") {
      return json(res, 400, { error: "Takes must be audio." }), true;
    }
    try {
      const bytes = await readBody(req, MAX_TAKE_BYTES);
      const uploaded = await service.uploadTake(code, player, header(req, "x-player-key"), line, bytes, type);
      if ("error" in uploaded) return json(res, 400, { error: uploaded.error }), true;
      json(res, 200, { url: uploaded.url });
    } catch (err) {
      json(res, 400, { error: err instanceof Error ? err.message : "Upload failed." });
    }
    return true;
  }

  m = /^\/api\/rooms\/([A-Z]{4})\/clips$/.exec(p);
  if (m && req.method === "POST") {
    const code = m[1];
    const player = url.searchParams.get("player") ?? "";
    const clipId = url.searchParams.get("clip") ?? "";
    const part = url.searchParams.get("part") === "stem" ? "stem" : "video";
    if (!service.snapshot(code) || !safe(player) || !safe(clipId)) return json(res, 400, { error: "Bad upload" }), true;
    const denied = service.denyClipUpload(code, player, header(req, "x-player-key"), clipId);
    if (denied) return json(res, 403, { error: denied }), true;
    const type = req.headers["content-type"] ?? "";
    if (part === "video" && type && !type.startsWith("video/") && type !== "application/octet-stream") {
      return json(res, 400, { error: "Clip video must be a video file." }), true;
    }
    if (part === "stem" && type && !type.startsWith("audio/") && type !== "application/octet-stream") {
      return json(res, 400, { error: "Clip music must be audio." }), true;
    }
    try {
      const uploaded = await service.uploadClipMedia(code, player, header(req, "x-player-key"), clipId, part, req, type);
      if ("error" in uploaded) return json(res, 400, { error: uploaded.error }), true;
      json(res, 200, { url: uploaded.url });
    } catch (err) {
      json(res, 400, { error: err instanceof Error ? err.message : "Upload failed." });
    }
    return true;
  }

  m = /^\/media\/takes\/([A-Z]{4})\/([^/]+)$/.exec(p);
  if (m && safe(m[2])) {
    if (!service.snapshot(m[1]) || !service.canRead(m[1], mediaKey(req, url, m[1]))) {
      return json(res, 403, { error: "Not in this Room." }), true;
    }
    const mime = m[2].endsWith(".webm") ? "audio/webm" : undefined;
    return serveFile(req, res, service.takeFile(m[1], m[2]), mime), true;
  }

  m = /^\/media\/rooms\/([A-Z]{4})\/([^/]+)\/([^/]+)$/.exec(p);
  if (m && safe(m[2]) && safe(m[3])) {
    if (!service.snapshot(m[1]) || !service.canRead(m[1], mediaKey(req, url, m[1]))) {
      return json(res, 403, { error: "Not in this Room." }), true;
    }
    return serveFile(req, res, service.clipFile(m[1], m[2], m[3])), true;
  }

  return false;
}

const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const upgradeNext = app.getUpgradeHandler();
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
      if (await handleApi(req, res, url)) return;
      handle(req, res, parse(req.url ?? "/", true));
    } catch (err) {
      if (!res.headersSent) json(res, 500, { error: err instanceof Error ? err.message : "Server error" });
    }
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024, perMessageDeflate: false });
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      const sock = ws as WebSocket & { alive?: boolean };
      if (sock.alive === false) {
        sock.terminate();
        continue;
      }
      sock.alive = false;
      sock.ping();
    }
  }, 15000);

  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
    if (url.pathname !== "/ws") {
      upgradeNext(req, socket, head);
      return;
    }
    if (!originOk(req)) {
      socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });

  wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
    let client: Client | null = null;
    let code: string | null = null;
    const ip = ipOf(req);
    const sock = ws as WebSocket & { alive?: boolean };
    sock.alive = true;
    ws.on("pong", () => {
      sock.alive = true;
    });

    ws.on("message", async (raw) => {
      let msg: { type: string; [k: string]: unknown };
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === "hostScreen") {
        const roomCode = String(msg.code ?? "").toUpperCase();
        const hostKey = String(msg.hostKey ?? "");
        if (guesses.blocked(ip)) return send(ws, { type: "error", error: "Too many tries. Wait a few minutes." });
        if (!service.snapshot(roomCode)) {
          guesses.miss(ip);
          return send(ws, { type: "error", error: "No Room with that code." });
        }
        const attached = service.attachScreen(roomCode, hostKey);
        if (!attached.ok) return send(ws, { type: "error", error: attached.error });
        for (const c of sockets(roomCode)) {
          if (c.isScreen) c.ws.close();
        }
        const snap = service.snapshot(roomCode);
        if (!snap) return send(ws, { type: "error", error: "No Room with that code." });
        code = roomCode;
        client = { ws, playerId: "", isScreen: true };
        sockets(code).add(client);
        send(ws, { type: "state", room: roomForViewer(snap.room), youId: null });
        return;
      }

      if (msg.type === "join") {
        const roomCode = String(msg.code ?? "").toUpperCase();
        if (guesses.blocked(ip)) return send(ws, { type: "error", error: "Too many tries. Wait a few minutes." });
        if (!service.snapshot(roomCode)) {
          guesses.miss(ip);
          return send(ws, { type: "error", error: "No Room with that code." });
        }
        const name = String(msg.name ?? "Player").slice(0, 20);
        const playerKey = typeof msg.playerKey === "string" ? msg.playerKey : "";

        if (playerKey) {
          const rejoined = service.reconnect(roomCode, playerKey);
          if (rejoined?.ok) {
            for (const c of sockets(roomCode)) {
              if (!c.isScreen && c.playerId === rejoined.playerId) c.ws.close();
            }
            code = roomCode;
            client = { ws, playerId: rejoined.playerId, isScreen: false };
            sockets(code).add(client);
            send(ws, { type: "welcome", playerId: rejoined.playerId, playerKey: rejoined.playerKey });
            send(ws, { type: "state", room: roomForViewer(service.snapshot(code)!.room), youId: rejoined.playerId });
            return;
          }
        }

        if (msg.hostKey !== undefined) {
          const claimed = service.claimHost(roomCode, String(msg.hostKey), name, playerKey || undefined, ip);
          if (!claimed.ok) return send(ws, { type: "error", error: claimed.error });
          code = roomCode;
          client = { ws, playerId: claimed.playerId, isScreen: false };
          sockets(code).add(client);
          send(ws, { type: "welcome", playerId: claimed.playerId, playerKey: claimed.playerKey });
          if (claimed.reconnected) {
            send(ws, { type: "state", room: roomForViewer(service.snapshot(code)!.room), youId: claimed.playerId });
          } else {
            broadcast(code);
          }
          return;
        }

        const joined = service.join(roomCode, name, playerKey || undefined, ip);
        if (!joined.ok) return send(ws, { type: "error", error: joined.error });
        code = roomCode;
        client = { ws, playerId: joined.playerId, isScreen: false };
        sockets(code).add(client);
        send(ws, { type: "welcome", playerId: joined.playerId, playerKey: joined.playerKey });
        send(ws, { type: "state", room: roomForViewer(service.snapshot(code)!.room), youId: joined.playerId });
        return;
      }

      if (msg.type === "signal" && client && code) {
        const to = typeof msg.to === "string" ? msg.to : "";
        if (!to || !msg.payload || typeof msg.payload !== "object") return;
        const from = client.isScreen ? "screen" : client.playerId;
        for (const c of sockets(code)) {
          const id = c.isScreen ? "screen" : c.playerId;
          if (id === to) send(c.ws, { type: "signal", from, payload: msg.payload });
        }
        return;
      }

      if (msg.type === "action" && client && code) {
        const snap = service.snapshot(code);
        if (!snap) return;
        const action = parseAction(msg.action);
        if (!action) return send(ws, { type: "error", error: "That action is invalid." });
        const host = snap.room.players.find((p) => p.isHost);
        const screenHostActions = new Set(["dubEnded", "beginClip", "pickClip", "startRecording", "cancelDub", "closeRoom"]);
        if (client.isScreen && (!host || !screenHostActions.has(action.type))) return;
        if (action.type === "leave") {
          if (client.isScreen) return;
          const error = service.dispatch(code, client.playerId, { type: "leave", playerId: client.playerId });
          if (error) send(ws, { type: "error", error });
          return;
        }
        const error = service.dispatch(code, client.isScreen ? host!.id : client.playerId, action);
        if (error) send(ws, { type: "error", error });
        else if (action.type === "removePlayer") {
          for (const other of sockets(code)) {
            if (other.isScreen || other.playerId !== action.playerId) continue;
            send(other.ws, { type: "error", error: "The Host removed you from the Room." });
            other.ws.close();
          }
        }
      }
    });

    ws.on("close", () => {
      if (!client || !code || !service.snapshot(code)) return;
      sockets(code).delete(client);
      service.drop(code, { playerId: client.playerId, isScreen: client.isScreen }, remainingClients(code, client));
    });
  });

  server.listen(port, () => console.log(`Mouthful ready on http://localhost:${port}`));
  server.on("close", () => clearInterval(beat));
  const stop = () => {
    service.save();
    server.close();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
});
