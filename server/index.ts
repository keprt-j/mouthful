/**
 * Mute Point server: Next.js plus a WebSocket Room service on one port.
 *
 * Rooms live in memory and Takes on local disk. A dropped socket has a short
 * grace period so a refresh or a brief network blip can reclaim the same seat.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import fs from "node:fs";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { parse } from "node:url";
import next from "next";
import { WebSocketServer, WebSocket } from "ws";
import { parseAction } from "../src/server/actions";
import { roomForViewer } from "../src/game/view";
import {
  armIdle,
  canReadMedia,
  canUploadTake,
  claimHost,
  createRoomService,
  joinPlayer,
  markSeatConnected,
  MAX_MEDIA_BYTES,
  MAX_TAKE_BYTES,
  onSocketGone,
  reconnectSeat,
  sweepOrphanMedia,
  takeFile,
  type LiveRoom,
} from "../src/server/live";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3000);
const DATA = path.resolve(".data");
const MEDIA_NAME = /\.(mp4|webm|mov|m4v|m4a|mp3|wav|ogg|aac)$/i;

interface Client {
  ws: WebSocket;
  playerId: string;
  isScreen: boolean;
}

const clients = new Map<LiveRoom, Set<Client>>();
const hits = new Map<string, number[]>();

function sockets(live: LiveRoom): Set<Client> {
  let set = clients.get(live);
  if (!set) {
    set = new Set();
    clients.set(live, set);
  }
  return set;
}

function send(ws: WebSocket, msg: unknown) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function viewOf(live: LiveRoom) {
  return roomForViewer(live.room);
}

function broadcast(live: LiveRoom) {
  const room = viewOf(live);
  for (const c of sockets(live)) send(c.ws, { type: "state", room, youId: c.isScreen ? null : c.playerId });
}

const service = createRoomService({
  takesDir: path.join(DATA, "takes"),
  mediaDir: path.join(DATA, "room-media"),
  onChange: broadcast,
  onClose: (live) => {
    const room = viewOf(live);
    for (const c of sockets(live)) send(c.ws, { type: "state", room, youId: c.isScreen ? null : c.playerId });
    clients.delete(live);
  },
});

sweepOrphanMedia(service.takesDir, service.mediaDir, new Set(service.rooms.keys()));

function json(res: ServerResponse, status: number, body: unknown, extra?: Record<string, string>) {
  res.writeHead(status, { "content-type": "application/json", ...extra });
  res.end(JSON.stringify(body));
}

function ipOf(req: IncomingMessage): string {
  return req.socket.remoteAddress ?? "unknown";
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

async function writeUpload(req: IncomingMessage, dest: string, limit: number): Promise<number> {
  const declared = Number(req.headers["content-length"]);
  if (Number.isFinite(declared) && declared > limit) throw new Error("Upload too large.");
  if (declared === 0) throw new Error("Upload was empty.");
  let size = 0;
  req.on("data", (chunk: Buffer) => {
    size += chunk.length;
    if (size > limit) req.destroy(new Error("Upload too large."));
  });
  try {
    await pipeline(req, fs.createWriteStream(dest));
  } catch (err) {
    await fs.promises.rm(dest, { force: true });
    throw err;
  }
  if (size === 0) {
    await fs.promises.rm(dest, { force: true });
    throw new Error("Upload was empty.");
  }
  return size;
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > 4096) throw new Error("Body too large.");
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

function remainingClients(live: LiveRoom, except: Client): { playerId: string; isScreen: boolean }[] {
  return [...sockets(live)].filter((c) => c !== except).map((c) => ({ playerId: c.playerId, isScreen: c.isScreen }));
}

async function handleApi(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
  const p = url.pathname;
  if (p.startsWith("/api/") || p.startsWith("/media/")) {
    if (!originOk(req)) return json(res, 403, { error: "Origin is not allowed." }), true;
    if (p.startsWith("/api/") && rateLimited(req)) return json(res, 429, { error: "Too many requests." }), true;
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
    const live = service.get(code);
    if (!live) return json(res, 404, { error: "No Room with that code." }), true;
    try {
      const body = await readJson(req);
      const key = typeof body.key === "string" ? body.key : "";
      if (!canReadMedia(live, key)) return json(res, 403, { error: "Not in this Room." }), true;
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
    const live = service.get(code);
    if (!live || !safe(player) || !safe(line)) return json(res, 400, { error: "Bad upload" }), true;
    const denied = canUploadTake(live, player, header(req, "x-player-key"), line);
    if (denied) return json(res, 403, { error: denied }), true;
    const type = req.headers["content-type"] ?? "";
    if (type && !type.startsWith("audio/") && type !== "application/octet-stream") {
      return json(res, 400, { error: "Takes must be audio." }), true;
    }
    const ext = type.includes("mp4") ? ".mp4" : type.includes("ogg") ? ".ogg" : type.includes("wav") ? ".wav" : ".webm";
    const dir = path.join(service.takesDir, code);
    await fs.promises.mkdir(dir, { recursive: true });
    const name = `${player}-${line}-${Date.now()}${ext}`;
    try {
      await writeUpload(req, path.join(dir, name), MAX_TAKE_BYTES);
    } catch (err) {
      json(res, 400, { error: err instanceof Error ? err.message : "Upload failed." });
      return true;
    }
    json(res, 200, { url: `/media/takes/${code}/${name}` });
    return true;
  }

  m = /^\/api\/rooms\/([A-Z]{4})\/media$/.exec(p);
  if (m && req.method === "POST") {
    const code = m[1];
    const name = url.searchParams.get("name") ?? "";
    const live = service.get(code);
    if (!live || !safe(name) || !MEDIA_NAME.test(name)) return json(res, 400, { error: "Bad upload" }), true;
    if (header(req, "x-host-key") !== live.hostKey) return json(res, 403, { error: "Only the Host can upload a Clip." }), true;
    const dir = path.join(service.mediaDir, code);
    await fs.promises.mkdir(dir, { recursive: true });
    try {
      await writeUpload(req, path.join(dir, name), MAX_MEDIA_BYTES);
    } catch (err) {
      json(res, 400, { error: err instanceof Error ? err.message : "Upload failed." });
      return true;
    }
    json(res, 200, { url: `/media/rooms/${code}/${name}` });
    return true;
  }

  m = /^\/media\/takes\/([A-Z]{4})\/([^/]+)$/.exec(p);
  if (m && safe(m[2])) {
    const live = service.get(m[1]);
    if (!live || !canReadMedia(live, mediaKey(req, url, m[1]))) return json(res, 403, { error: "Not in this Room." }), true;
    const mime = m[2].endsWith(".webm") ? "audio/webm" : undefined;
    return serveFile(req, res, path.join(service.takesDir, m[1], m[2]), mime), true;
  }

  m = /^\/media\/rooms\/([A-Z]{4})\/([^/]+)$/.exec(p);
  if (m && safe(m[2])) {
    const live = service.get(m[1]);
    if (!live || !canReadMedia(live, mediaKey(req, url, m[1]))) return json(res, 403, { error: "Not in this Room." }), true;
    return serveFile(req, res, path.join(service.mediaDir, m[1], m[2])), true;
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

  wss.on("connection", (ws: WebSocket) => {
    let client: Client | null = null;
    let live: LiveRoom | null = null;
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
        const found = service.get(String(msg.code ?? "").toUpperCase());
        if (!found) return send(ws, { type: "error", error: "No Room with that code." });
        if (msg.hostKey !== found.hostKey) return send(ws, { type: "error", error: "This Room's Host key is wrong." });
        if (found.screenConnected) {
          for (const c of sockets(found)) {
            if (c.isScreen) c.ws.close();
          }
        }
        live = found;
        live.screenConnected = true;
        clearTimeout(live.screenTimer);
        client = { ws, playerId: "", isScreen: true };
        sockets(live).add(client);
        send(ws, { type: "state", room: viewOf(live), youId: null });
        return;
      }

      if (msg.type === "join") {
        const found = service.get(String(msg.code ?? "").toUpperCase());
        if (!found) return send(ws, { type: "error", error: "No Room with that code." });
        live = found;
        const name = String(msg.name ?? "Player").slice(0, 20);
        const playerKey = typeof msg.playerKey === "string" ? msg.playerKey : "";

        if (playerKey) {
          const seat = reconnectSeat(found, playerKey);
          if (seat) {
            for (const c of sockets(found)) {
              if (!c.isScreen && c.playerId === seat.playerId) c.ws.close();
            }
            markSeatConnected(found, seat.playerId);
            client = { ws, playerId: seat.playerId, isScreen: false };
            sockets(found).add(client);
            send(ws, { type: "welcome", playerId: seat.playerId, playerKey: seat.playerKey });
            send(ws, { type: "state", room: viewOf(found), youId: seat.playerId });
            return;
          }
        }

        if (msg.hostKey !== undefined) {
          if (msg.hostKey !== found.hostKey) return send(ws, { type: "error", error: "This Room's Host key is wrong." });
          if (found.hostClaimed) {
            const host = found.room.players.find((p) => p.isHost);
            const seat = host ? found.seats.get(host.id) : undefined;
            if (seat && !seat.connected) {
              markSeatConnected(found, seat.playerId);
              client = { ws, playerId: seat.playerId, isScreen: false };
              sockets(found).add(client);
              send(ws, { type: "welcome", playerId: seat.playerId, playerKey: seat.playerKey });
              send(ws, { type: "state", room: viewOf(found), youId: seat.playerId });
              return;
            }
            return send(ws, { type: "error", error: "This Room's Host has already joined." });
          }
          const claimed = claimHost(found, name, playerKey || undefined);
          if ("error" in claimed) return send(ws, { type: "error", error: claimed.error });
          armIdle(service, found);
          client = { ws, playerId: claimed.playerId, isScreen: false };
          sockets(found).add(client);
          send(ws, { type: "welcome", playerId: claimed.playerId, playerKey: claimed.playerKey });
          broadcast(found);
          return;
        }

        const joined = joinPlayer(service, found, name, playerKey || undefined);
        if ("error" in joined) return send(ws, { type: "error", error: joined.error });
        client = { ws, playerId: joined.playerId, isScreen: false };
        sockets(found).add(client);
        send(ws, { type: "welcome", playerId: joined.playerId, playerKey: joined.playerKey });
        send(ws, { type: "state", room: viewOf(found), youId: joined.playerId });
        return;
      }

      if (msg.type === "action" && client && live) {
        const action = parseAction(msg.action);
        if (!action) return send(ws, { type: "error", error: "That action is invalid." });
        const host = live.room.players.find((p) => p.isHost);
        if (client.isScreen && (action.type !== "dubEnded" || !host)) return;
        if (action.type === "leave") {
          if (client.isScreen) return;
          const error = service.dispatch(live, client.playerId, { type: "leave", playerId: client.playerId });
          if (error) send(ws, { type: "error", error });
          return;
        }
        if (action.type === "submitTake") {
          const prefix = `/media/takes/${live.room.code}/`;
          const name = action.url.startsWith(prefix) ? action.url.slice(prefix.length) : "";
          if (!safe(name) || !name.startsWith(`${client.playerId}-`)) {
            return send(ws, { type: "error", error: "That Take was not uploaded." });
          }
          try {
            await fs.promises.access(takeFile(service, live.room.code, name));
          } catch {
            return send(ws, { type: "error", error: "That Take was not uploaded." });
          }
        }
        const error = service.dispatch(live, client.isScreen ? host!.id : client.playerId, action);
        if (error) send(ws, { type: "error", error });
      }
    });

    ws.on("close", () => {
      if (!client || !live || !service.rooms.has(live.room.code)) return;
      sockets(live).delete(client);
      onSocketGone(service, live, { playerId: client.playerId, isScreen: client.isScreen }, remainingClients(live, client));
    });
  });

  server.listen(port, () => console.log(`Mute Point ready on http://localhost:${port}`));
  server.on("close", () => clearInterval(beat));
});
