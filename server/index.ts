/**
 * Mute Point server: Next.js plus a WebSocket Room service on one port.
 *
 * The prototype keeps Rooms in memory and Takes on local disk. ADR 0003 picks
 * Supabase for a Vercel deployment; this server is the local stand-in with the
 * same message shapes.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import fs from "node:fs";
import path from "node:path";
import { parse } from "node:url";
import next from "next";
import { WebSocketServer, WebSocket } from "ws";
import { apply, createRoom } from "../src/game/room";
import type { Action, Room } from "../src/game/types";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3000);
const DATA = path.resolve(".data");
const TAKES = path.join(DATA, "takes");
const ROOM_MEDIA = path.join(DATA, "room-media");
fs.mkdirSync(TAKES, { recursive: true });
fs.mkdirSync(ROOM_MEDIA, { recursive: true });

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const CHEER_MS = 5000;
const MAX_UPLOAD = 200 * 1024 * 1024;

interface Client {
  ws: WebSocket;
  playerId: string;
  isScreen: boolean;
}

interface LiveRoom {
  room: Room;
  hostKey: string;
  hostClaimed: boolean;
  clients: Set<Client>;
  cheerTimer?: NodeJS.Timeout;
}

const rooms = new Map<string, LiveRoom>();

function newCode(): string {
  for (;;) {
    let code = "";
    for (let i = 0; i < 4; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    if (!rooms.has(code)) return code;
  }
}

function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function send(ws: WebSocket, msg: unknown) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function broadcast(live: LiveRoom) {
  for (const c of live.clients) send(c.ws, { type: "state", room: live.room, youId: c.playerId });
}

function deleteRoomMedia(code: string) {
  fs.rmSync(path.join(TAKES, code), { recursive: true, force: true });
  fs.rmSync(path.join(ROOM_MEDIA, code), { recursive: true, force: true });
}

function closeRoom(live: LiveRoom) {
  clearTimeout(live.cheerTimer);
  for (const c of live.clients) send(c.ws, { type: "state", room: live.room, youId: c.playerId });
  rooms.delete(live.room.code);
  deleteRoomMedia(live.room.code);
}

/** Apply an action, run phase side effects, and tell everyone. */
function dispatch(live: LiveRoom, actorId: string, action: Action): string | null {
  const before = live.room.phase;
  const result = apply(live.room, actorId, action);
  if (!result.ok) return result.error;
  live.room = result.room;

  if (live.room.phase === "closed") {
    closeRoom(live);
    return null;
  }
  if (live.room.phase === "cheer" && before !== "cheer") {
    clearTimeout(live.cheerTimer);
    live.cheerTimer = setTimeout(() => {
      const host = live.room.players.find((p) => p.isHost);
      if (host && live.room.phase === "cheer") dispatch(live, host.id, { type: "endCheer" });
    }, CHEER_MS);
  }
  if (live.room.phase !== "cheer") clearTimeout(live.cheerTimer);
  broadcast(live);
  return null;
}

// ---------- HTTP helpers ----------

function readBody(req: IncomingMessage, limit = MAX_UPLOAD): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        reject(new Error("Upload too large."));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const MIME: Record<string, string> = {
  ".webm": "audio/webm",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
};

function serveFile(req: IncomingMessage, res: ServerResponse, file: string) {
  if (!fs.existsSync(file)) return json(res, 404, { error: "Not found" });
  const stat = fs.statSync(file);
  const type = MIME[path.extname(file)] ?? "application/octet-stream";
  const range = req.headers.range;
  if (range) {
    const [s, e] = range.replace("bytes=", "").split("-");
    const start = Number(s);
    const end = e ? Number(e) : stat.size - 1;
    res.writeHead(206, {
      "content-type": type,
      "content-range": `bytes ${start}-${end}/${stat.size}`,
      "accept-ranges": "bytes",
      "content-length": end - start + 1,
    });
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { "content-type": type, "content-length": stat.size, "accept-ranges": "bytes" });
  fs.createReadStream(file).pipe(res);
}

/** Only allow simple names so a request can't escape the data folder. */
const safe = (s: string) => /^[A-Za-z0-9._-]+$/.test(s) && !s.includes("..");

async function handleApi(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
  const p = url.pathname;

  if (p === "/api/rooms" && req.method === "POST") {
    const code = newCode();
    const hostKey = newId();
    const room = createRoom(code, { id: "", name: "" });
    room.players = [];
    rooms.set(code, { room, hostKey, hostClaimed: false, clients: new Set() });
    json(res, 200, { code, hostKey });
    return true;
  }

  // Upload a Take: /api/rooms/CODE/takes?player=ID&line=ID
  let m = /^\/api\/rooms\/([A-Z]{4})\/takes$/.exec(p);
  if (m && req.method === "POST") {
    const code = m[1];
    const player = url.searchParams.get("player") ?? "";
    const line = url.searchParams.get("line") ?? "";
    if (!rooms.has(code) || !safe(player) || !safe(line)) return json(res, 400, { error: "Bad upload" }), true;
    const ext = (req.headers["content-type"] ?? "").includes("mp4") ? ".mp4" : ".webm";
    const dir = path.join(TAKES, code);
    fs.mkdirSync(dir, { recursive: true });
    const name = `${player}-${line}-${Date.now()}${ext}`;
    fs.writeFileSync(path.join(dir, name), await readBody(req, 20 * 1024 * 1024));
    json(res, 200, { url: `/media/takes/${code}/${name}` });
    return true;
  }

  // Upload Room-only Clip media: /api/rooms/CODE/media?name=video.mp4
  m = /^\/api\/rooms\/([A-Z]{4})\/media$/.exec(p);
  if (m && req.method === "POST") {
    const code = m[1];
    const name = url.searchParams.get("name") ?? "";
    if (!rooms.has(code) || !safe(name)) return json(res, 400, { error: "Bad upload" }), true;
    const dir = path.join(ROOM_MEDIA, code);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name), await readBody(req));
    json(res, 200, { url: `/media/rooms/${code}/${name}` });
    return true;
  }

  m = /^\/media\/takes\/([A-Z]{4})\/([^/]+)$/.exec(p);
  if (m && safe(m[2])) return serveFile(req, res, path.join(TAKES, m[1], m[2])), true;

  m = /^\/media\/rooms\/([A-Z]{4})\/([^/]+)$/.exec(p);
  if (m && safe(m[2])) return serveFile(req, res, path.join(ROOM_MEDIA, m[1], m[2])), true;

  return false;
}

// ---------- boot ----------

const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
      if (await handleApi(req, res, url)) return;
      handle(req, res, parse(req.url ?? "/", true));
    } catch (err) {
      json(res, 500, { error: err instanceof Error ? err.message : "Server error" });
    }
  });

  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
    if (url.pathname !== "/ws") return; // leave Next's HMR socket alone
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });

  wss.on("connection", (ws: WebSocket) => {
    let client: Client | null = null;
    let live: LiveRoom | null = null;

    ws.on("message", (raw) => {
      let msg: { type: string; [k: string]: unknown };
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === "hostScreen") {
        const code = String(msg.code ?? "");
        const found = rooms.get(code);
        if (!found) return send(ws, { type: "error", error: "No Room with that code." });
        if ([...found.clients].some((c) => c.isScreen)) return send(ws, { type: "error", error: "This Room already has a Host Screen." });
        live = found;
        client = { ws, playerId: "", isScreen: true };
        live.clients.add(client);
        send(ws, { type: "state", room: live.room, youId: null });
        return;
      }

      if (msg.type === "join") {
        const found = rooms.get(String(msg.code ?? "").toUpperCase());
        if (!found) return send(ws, { type: "error", error: "No Room with that code." });
        live = found;
        const playerId = newId();
        const name = String(msg.name ?? "Player").slice(0, 20);
        if (msg.hostKey !== undefined) {
          if (msg.hostKey !== found.hostKey || found.hostClaimed) return send(ws, { type: "error", error: "This Room's Host has already joined." });
          found.hostClaimed = true;
          found.room = createRoom(found.room.code, { id: playerId, name });
          client = { ws, playerId, isScreen: false };
          found.clients.add(client);
          broadcast(found);
          return;
        }
        if (!found.hostClaimed) return send(ws, { type: "error", error: "The Host hasn't joined yet." });
        const error = dispatch(live, playerId, { type: "join", playerId, name: String(msg.name ?? "Player").slice(0, 20) });
        if (error) return send(ws, { type: "error", error });
        client = { ws, playerId, isScreen: false };
        live.clients.add(client);
        send(ws, { type: "state", room: live.room, youId: playerId });
        return;
      }

      if (msg.type === "action" && client && live) {
        // The Host Screen may only report that the Dub finished, acting as the Host.
        const action = msg.action as Action;
        const host = live.room.players.find((p) => p.isHost);
        if (client.isScreen && (action.type !== "dubEnded" || !host)) return;
        const error = dispatch(live, client.isScreen ? host!.id : client.playerId, action);
        if (error) send(ws, { type: "error", error });
      }
    });

    ws.on("close", () => {
      if (!client || !live || !rooms.has(live.room.code)) return;
      live.clients.delete(client);
      // The prototype treats any disconnect as leaving; the Room closes.
      if (client.isScreen) {
        live.room = { ...live.room, phase: "closed", closed: { reason: "screenClosed" } };
        closeRoom(live);
      } else {
        dispatch(live, client.playerId, { type: "leave", playerId: client.playerId });
      }
    });
  });

  server.listen(port, () => console.log(`Mute Point ready on http://localhost:${port}`));
});
