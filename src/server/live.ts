/**
 * Live Room module: session, seats, reconnect grace, Take files, and Round dispatch.
 * The HTTP/WebSocket adapter translates requests; it does not own Room session rules.
 */
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { CHEER_MS, apply, createRoom, currentLine, roomClipMedia } from "../game/room";
import type { Action, Room, Take } from "../game/types";
import { hashKey, type RoomDub, type Voice } from "./accounts";

export const GRACE_MS = 20_000;
export { CHEER_MS };
export const MAX_TAKE_BYTES = 20 * 1024 * 1024;
/** Railway Free's volume is 0.5 GB. These caps keep Room files inside it, with room left for Room state. */
export const FREE_VOLUME_BYTES = 512 * 1024 * 1024;
export const MAX_MEDIA_BYTES = 40 * 1024 * 1024;
/** One Room may hold this many uploaded Clip videos, and this much Clip video and music together. */
export const MAX_ROOM_CLIPS = 8;
export const MAX_ROOM_MEDIA_BYTES = 160 * 1024 * 1024;
export const MAX_ROOM_TAKE_BYTES = 80 * 1024 * 1024;
/** Takes and Room videos together, across every open Room. */
export const MAX_STORED_BYTES = 400 * 1024 * 1024;
export const UNCLAIMED_MS = 15 * 60 * 1000;
export const IDLE_MS = 45 * 60 * 1000;
export const MAX_ROOMS = 400;

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";

interface Seat {
  playerId: string;
  playerKey: string;
  connected: boolean;
  ip: string;
}

interface LiveRoom {
  room: Room;
  hostKey: string;
  hostClaimed: boolean;
  seats: Map<string, Seat>;
  screenConnected: boolean;
  cheerTimer?: ReturnType<typeof setTimeout>;
  screenTimer?: ReturnType<typeof setTimeout>;
  leaveTimers: Map<string, ReturnType<typeof setTimeout>>;
  removedKeys: Set<string>;
  removedIps: Set<string>;
  /** Who was in the last Dub, noted when it finished, because they may leave before anyone keeps it. */
  dubVoices: Voice[];
  createdAt: number;
  lastActiveAt: number;
  unclaimedTimer?: ReturnType<typeof setTimeout>;
  idleTimer?: ReturnType<typeof setTimeout>;
}

export interface RoomSnapshot {
  code: string;
  room: Room;
  hostKey: string;
  hostClaimed: boolean;
}

export type SeatResult =
  | { ok: true; playerId: string; playerKey: string; reconnected: boolean }
  | { ok: false; error: string };

export type ScreenResult = { ok: true } | { ok: false; error: string };

export type TakeUpload = { url: string } | { error: string };
export type ClipMediaUpload = { url: string } | { error: string };

export interface RoomService {
  takesDir: string;
  mediaDir: string;
  create(): { code: string; hostKey: string };
  snapshot(code: string): RoomSnapshot | undefined;
  codes(): string[];
  claimHost(code: string, hostKey: string, name: string, playerKey?: string, ip?: string): SeatResult;
  reconnect(code: string, playerKey: string): SeatResult | null;
  join(code: string, name: string, playerKey?: string, ip?: string): SeatResult;
  save(): void;
  denyTakeUpload(code: string, playerId: string, playerKey: string, lineId: string): string | null;
  denyClipUpload(code: string, playerId: string, playerKey: string, clipId: string): string | null;
  attachScreen(code: string, hostKey: string): ScreenResult;
  drop(
    code: string,
    gone: { playerId: string; isScreen: boolean },
    remaining: { playerId: string; isScreen: boolean }[],
  ): void;
  dispatch(code: string, actorId: string, action: Action): string | null;
  uploadTake(
    code: string,
    playerId: string,
    playerKey: string,
    lineId: string,
    bytes: Buffer,
    contentType: string,
  ): Promise<TakeUpload>;
  takeFile(code: string, name: string): string;
  uploadClipMedia(
    code: string,
    playerId: string,
    playerKey: string,
    clipId: string,
    part: "video" | "stem",
    body: Buffer | Readable,
    contentType: string,
  ): Promise<ClipMediaUpload>;
  clipFile(code: string, clipId: string, name: string): string;
  canRead(code: string, key: string): boolean;
  canUploadMedia(code: string, hostKey: string): boolean;
  /** The Room's last Dub, for a Player in the Room to keep in their account. */
  lastDub(code: string, playerKey: string): RoomDub | null;
}

function newCode(rooms: Map<string, LiveRoom>): string {
  for (;;) {
    let code = "";
    for (let i = 0; i < 4; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    if (!rooms.has(code)) return code;
  }
}

function newId(): string {
  return randomBytes(9).toString("base64url");
}

function takeExt(contentType: string): string {
  if (contentType.includes("mp4")) return ".mp4";
  if (contentType.includes("ogg")) return ".ogg";
  if (contentType.includes("wav")) return ".wav";
  return ".webm";
}

export function createRoomService(opts: {
  takesDir: string;
  mediaDir: string;
  graceMs?: number;
  onChange?: (code: string) => void;
  onClose?: (code: string, room: Room) => void;
}): RoomService {
  const rooms = new Map<string, LiveRoom>();
  const graceMs = opts.graceMs ?? GRACE_MS;
  fs.mkdirSync(opts.takesDir, { recursive: true });
  fs.mkdirSync(opts.mediaDir, { recursive: true });

  function liveOf(code: string): LiveRoom | undefined {
    return rooms.get(code);
  }

  function snapshotOf(live: LiveRoom): RoomSnapshot {
    return {
      code: live.room.code,
      room: live.room,
      hostKey: live.hostKey,
      hostClaimed: live.hostClaimed,
    };
  }

  function armIdle(live: LiveRoom) {
    clearTimeout(live.idleTimer);
    live.idleTimer = setTimeout(() => {
      if (!rooms.has(live.room.code)) return;
      if (Date.now() - live.lastActiveAt >= IDLE_MS) close(live);
      else armIdle(live);
    }, IDLE_MS);
  }

  function close(live: LiveRoom) {
    clearTimeout(live.cheerTimer);
    clearTimeout(live.screenTimer);
    clearTimeout(live.unclaimedTimer);
    clearTimeout(live.idleTimer);
    for (const t of live.leaveTimers.values()) clearTimeout(t);
    live.leaveTimers.clear();
    rooms.delete(live.room.code);
    void fs.promises.rm(path.join(opts.takesDir, live.room.code), { recursive: true, force: true });
    void fs.promises.rm(path.join(opts.mediaDir, live.room.code), { recursive: true, force: true });
    saveRooms();
    opts.onClose?.(live.room.code, live.room);
  }

  function roomsFile() {
    return path.join(path.dirname(opts.takesDir), "rooms.json");
  }

  function saveRooms() {
    const saved = [...rooms.values()].map((live) => ({
      room: live.room,
      hostKey: live.hostKey,
      hostClaimed: live.hostClaimed,
      seats: [...live.seats.values()].map(({ playerId, playerKey, ip }) => ({ playerId, playerKey, ip })),
      removedKeys: [...live.removedKeys],
      removedIps: [...live.removedIps],
      dubVoices: live.dubVoices,
      createdAt: live.createdAt,
      lastActiveAt: live.lastActiveAt,
    }));
    fs.mkdirSync(path.dirname(roomsFile()), { recursive: true });
    fs.writeFileSync(roomsFile(), JSON.stringify(saved));
  }

  function dispatchLive(live: LiveRoom, actorId: string, action: Action): string | null {
    if (action.type === "submitTake") {
      const prefix = `/media/takes/${live.room.code}/`;
      const name = action.url.startsWith(prefix) ? action.url.slice(prefix.length) : "";
      if (!/^[A-Za-z0-9._-]+$/.test(name) || !name.startsWith(`${actorId}-`)) return "That Take was not uploaded.";
      if (!fs.existsSync(path.join(opts.takesDir, live.room.code, name))) return "That Take was not uploaded.";
      const bad = validateTake(live, actorId, action);
      if (bad) return bad;
    }
    if (action.type === "submitClip") {
      const stored = roomClipMedia(action.clip.videoUrl);
      if (stored) {
        if (stored.code !== live.room.code || stored.clipId !== action.clip.id) return "That Clip file is not in this Room.";
        if (!fs.existsSync(path.join(opts.mediaDir, live.room.code, stored.clipId, stored.name))) {
          return "Upload the Clip file first.";
        }
      }
      if (action.clip.backing?.kind === "stem") {
        const stem = roomClipMedia(action.clip.backing.url);
        if (stem && !fs.existsSync(path.join(opts.mediaDir, live.room.code, stem.clipId, stem.name))) {
          return "Upload the Clip file first.";
        }
      }
    }
    const before = live.room.phase;
    const lastDub = live.room.lastDub;
    const result = apply(live.room, actorId, action);
    if (!result.ok) return result.error;
    live.room = result.room;
    if (live.room.lastDub && live.room.lastDub !== lastDub) {
      const dub = { ...live.room.lastDub, id: randomUUID() };
      live.room = { ...live.room, lastDub: dub };
      live.dubVoices = live.room.players
        .filter((p) => dub.takes.some((t) => t.playerId === p.id))
        .map((p) => ({ playerId: p.id, name: p.name, keyHash: hashKey(live.seats.get(p.id)?.playerKey ?? randomUUID()) }));
    }
    if (action.type === "removePlayer" || action.type === "leave") {
      const goneId = action.playerId;
      const seat = live.seats.get(goneId);
      if (action.type === "removePlayer" && seat) {
        live.removedKeys.add(seat.playerKey);
        const shared = [...live.seats.values()].some((other) => other.playerId !== goneId && other.ip && other.ip === seat.ip);
        if (seat.ip && !shared) live.removedIps.add(seat.ip);
      }
      live.seats.delete(goneId);
      const timer = live.leaveTimers.get(goneId);
      if (timer) clearTimeout(timer);
      live.leaveTimers.delete(goneId);
    }
    live.lastActiveAt = Date.now();
    if (live.room.phase === "closed") {
      close(live);
      return null;
    }
    if (live.room.phase === "cheer" && before !== "cheer") {
      clearTimeout(live.cheerTimer);
      live.cheerTimer = setTimeout(() => {
        const host = live.room.players.find((p) => p.isHost);
        if (host && live.room.phase === "cheer") dispatchLive(live, host.id, { type: "endCheer" });
      }, CHEER_MS);
    }
    if (live.room.phase !== "cheer") clearTimeout(live.cheerTimer);
    armIdle(live);
    opts.onChange?.(live.room.code);
    saveRooms();
    return null;
  }

  function markConnected(live: LiveRoom, playerId: string) {
    const seat = live.seats.get(playerId);
    if (seat) seat.connected = true;
    const timer = live.leaveTimers.get(playerId);
    if (timer) {
      clearTimeout(timer);
      live.leaveTimers.delete(playerId);
    }
  }

  function reconnect(live: LiveRoom, playerKey: string): Seat | undefined {
    for (const seat of live.seats.values()) {
      if (seat.playerKey === playerKey) return seat;
    }
    return undefined;
  }

  const service: RoomService = {
    takesDir: opts.takesDir,
    mediaDir: opts.mediaDir,
    create() {
      if (rooms.size >= MAX_ROOMS) throw new Error("Too many Rooms are open.");
      const code = newCode(rooms);
      const hostKey = newId();
      const room = createRoom(code, { id: "", name: "" });
      room.players = [];
      const live: LiveRoom = {
        room,
        hostKey,
        hostClaimed: false,
        seats: new Map(),
        screenConnected: false,
        leaveTimers: new Map(),
        removedKeys: new Set(),
        removedIps: new Set(),
        dubVoices: [],
        createdAt: Date.now(),
        lastActiveAt: Date.now(),
      };
      rooms.set(code, live);
      live.unclaimedTimer = setTimeout(() => {
        if (rooms.has(code) && !live.hostClaimed) close(live);
      }, UNCLAIMED_MS);
      saveRooms();
      return { code, hostKey };
    },
    snapshot(code) {
      const live = liveOf(code);
      return live ? snapshotOf(live) : undefined;
    },
    codes() {
      return [...rooms.keys()];
    },
    claimHost(code, hostKey, name, playerKey, ip = "") {
      const live = liveOf(code);
      if (!live) return { ok: false, error: "No Room with that code." };
      if (hostKey !== live.hostKey) return { ok: false, error: "This Room's Host key is wrong." };
      if (live.hostClaimed) {
        const host = live.room.players.find((p) => p.isHost);
        const seat = host ? live.seats.get(host.id) : undefined;
        if (seat && !seat.connected) {
          markConnected(live, seat.playerId);
          return { ok: true, playerId: seat.playerId, playerKey: seat.playerKey, reconnected: true };
        }
        return { ok: false, error: "This Room's Host has already joined." };
      }
      const playerId = newId();
      const key = playerKey || newId();
      live.hostClaimed = true;
      live.room = createRoom(live.room.code, { id: playerId, name });
      live.seats.set(playerId, { playerId, playerKey: key, connected: true, ip });
      live.lastActiveAt = Date.now();
      clearTimeout(live.unclaimedTimer);
      armIdle(live);
      opts.onChange?.(code);
      saveRooms();
      return { ok: true, playerId, playerKey: key, reconnected: false };
    },
    reconnect(code, playerKey) {
      const live = liveOf(code);
      if (!live || !playerKey) return null;
      const seat = reconnect(live, playerKey);
      if (!seat) return null;
      markConnected(live, seat.playerId);
      return { ok: true, playerId: seat.playerId, playerKey: seat.playerKey, reconnected: true };
    },
    join(code, name, playerKey, ip = "") {
      const live = liveOf(code);
      if (!live) return { ok: false, error: "No Room with that code." };
      if (playerKey && live.removedKeys.has(playerKey)) return { ok: false, error: "The Host removed you from this Room." };
      if (ip && live.removedIps.has(ip)) return { ok: false, error: "The Host removed you from this Room." };
      if (playerKey && reconnect(live, playerKey)) return { ok: false, error: "That seat is already taken." };
      if (!live.hostClaimed) return { ok: false, error: "The Host hasn't joined yet." };
      const playerId = newId();
      const error = dispatchLive(live, playerId, { type: "join", playerId, name });
      if (error) return { ok: false, error };
      const key = playerKey || newId();
      live.seats.set(playerId, { playerId, playerKey: key, connected: true, ip });
      saveRooms();
      return { ok: true, playerId, playerKey: key, reconnected: false };
    },
    save() {
      saveRooms();
    },
    attachScreen(code, hostKey) {
      const live = liveOf(code);
      if (!live) return { ok: false, error: "No Room with that code." };
      if (hostKey !== live.hostKey) return { ok: false, error: "This Room's Host key is wrong." };
      live.screenConnected = true;
      clearTimeout(live.screenTimer);
      return { ok: true };
    },
    drop(code, gone, remaining) {
      const live = liveOf(code);
      if (!live) return;
      if (gone.isScreen) {
        if (remaining.some((c) => c.isScreen)) return;
        live.screenConnected = false;
        clearTimeout(live.screenTimer);
        live.screenTimer = setTimeout(() => {
          if (!rooms.has(code) || live.screenConnected) return;
          live.room = { ...live.room, phase: "closed", closed: { reason: "screenClosed" } };
          close(live);
        }, graceMs);
        return;
      }
      if (remaining.some((c) => !c.isScreen && c.playerId === gone.playerId)) return;
      const seat = live.seats.get(gone.playerId);
      if (!seat) return;
      seat.connected = false;
      clearTimeout(live.leaveTimers.get(gone.playerId));
      live.leaveTimers.set(
        gone.playerId,
        setTimeout(() => {
          live.leaveTimers.delete(gone.playerId);
          if (!rooms.has(code)) return;
          const current = live.seats.get(gone.playerId);
          if (current?.connected) return;
          dispatchLive(live, gone.playerId, { type: "leave", playerId: gone.playerId });
        }, graceMs),
      );
    },
    dispatch(code, actorId, action) {
      const live = liveOf(code);
      if (!live) return "No Room with that code.";
      return dispatchLive(live, actorId, action);
    },
    denyTakeUpload(code, playerId, playerKey, lineId) {
      const live = liveOf(code);
      if (!live) return "No Room with that code.";
      return canUploadTake(live, playerId, playerKey, lineId);
    },
    denyClipUpload(code, playerId, playerKey, clipId) {
      const live = liveOf(code);
      if (!live) return "No Room with that code.";
      const denied = canUploadClip(live, playerId, playerKey, clipId);
      if (denied) return denied;
      return clipRoomFull(opts.mediaDir, opts.takesDir, code, clipId);
    },
    async uploadTake(code, playerId, playerKey, lineId, bytes, contentType) {
      const live = liveOf(code);
      if (!live) return { error: "No Room with that code." };
      const denied = canUploadTake(live, playerId, playerKey, lineId);
      if (denied) return { error: denied };
      if (!bytes.length) return { error: "Upload was empty." };
      if (bytes.length > MAX_TAKE_BYTES) return { error: "Upload too large." };
      const roomTakes = path.join(opts.takesDir, code);
      const kept = takeBytes(roomTakes, playerId, lineId);
      if (kept + bytes.length > MAX_ROOM_TAKE_BYTES) return { error: "This Room has no room left for Takes." };
      if (storedBytes(opts.takesDir, opts.mediaDir) - replacedTakeBytes(roomTakes, playerId, lineId) + bytes.length > MAX_STORED_BYTES) {
        return { error: "The server has no room left for Takes." };
      }
      await fs.promises.mkdir(roomTakes, { recursive: true });
      const name = `${playerId}-${lineId}-${Date.now()}${takeExt(contentType)}`;
      await fs.promises.writeFile(path.join(roomTakes, name), bytes);
      await dropOldTakes(roomTakes, playerId, lineId, name);
      return { url: `/media/takes/${code}/${name}` };
    },
    takeFile(code, name) {
      return path.join(opts.takesDir, code, name);
    },
    async uploadClipMedia(code, playerId, playerKey, clipId, part, body, contentType) {
      const live = liveOf(code);
      if (!live) return { error: "No Room with that code." };
      const denied = canUploadClip(live, playerId, playerKey, clipId);
      if (denied) return { error: denied };
      const roomDir = path.join(opts.mediaDir, code);
      const clipDir = path.join(roomDir, clipId);
      const replacing = partBytes(clipDir, part);
      const roomUsed = dirBytes(roomDir) - replacing;
      if (!fs.existsSync(clipDir) && clipFolders(roomDir) >= MAX_ROOM_CLIPS) {
        return { error: "This Room already has as many videos as it can hold." };
      }
      const roomLeft = MAX_ROOM_MEDIA_BYTES - roomUsed;
      const storedLeft = MAX_STORED_BYTES - (storedBytes(opts.takesDir, opts.mediaDir) - replacing);
      const limit = Math.min(MAX_MEDIA_BYTES, roomLeft, storedLeft);
      if (limit <= 0) return { error: "This Room has no room left for videos." };
      const ext = clipExt(part, contentType);
      await fs.promises.mkdir(clipDir, { recursive: true });
      const name = `${part}${ext}`;
      const failed = await writeUpload(body, path.join(clipDir, name), limit);
      if (failed === "Upload too large." && limit < MAX_MEDIA_BYTES) return { error: "This Room has no room left for videos." };
      if (failed) return { error: failed };
      return { url: `/media/rooms/${code}/${clipId}/${name}` };
    },
    clipFile(code, clipId, name) {
      return path.join(opts.mediaDir, code, clipId, name);
    },
    canRead(code, key) {
      const live = liveOf(code);
      if (!live || !key) return false;
      if (key === live.hostKey) return true;
      for (const seat of live.seats.values()) {
        if (seat.playerKey === key) return true;
      }
      return false;
    },
    canUploadMedia(code, hostKey) {
      const live = liveOf(code);
      return Boolean(live && hostKey && hostKey === live.hostKey);
    },
    lastDub(code, playerKey) {
      const live = liveOf(code);
      const dub = live?.room.lastDub;
      if (!live || !dub?.id || !playerKey || !reconnect(live, playerKey)) return null;
      return {
        id: dub.id,
        clip: dub.clip,
        assignments: dub.assignments,
        takes: dub.takes,
        voices: live.dubVoices,
        async read(take: Take) {
          const name = path.basename(take.url);
          const ext = path.extname(name);
          const type = { ".mp4": "audio/mp4", ".ogg": "audio/ogg", ".wav": "audio/wav" }[ext] ?? "audio/webm";
          return { bytes: await fs.promises.readFile(path.join(opts.takesDir, code, name)), ext, type };
        },
      };
    },
  };

  restoreRooms();
  return service;

  function restoreRooms() {
    const file = roomsFile();
    if (!fs.existsSync(file)) return;
    let saved: Array<{
      room: Room;
      hostKey: string;
      hostClaimed: boolean;
      seats: { playerId: string; playerKey: string; ip: string }[];
      removedKeys: string[];
      removedIps: string[];
      dubVoices?: Voice[];
      createdAt: number;
      lastActiveAt: number;
    }>;
    try {
      saved = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      return;
    }
    for (const item of saved) {
      if (!item?.room?.code || item.room.phase === "closed") continue;
      const live: LiveRoom = {
        room: item.room,
        hostKey: item.hostKey,
        hostClaimed: item.hostClaimed,
        seats: new Map(item.seats.map((seat) => [seat.playerId, { ...seat, connected: false }])),
        screenConnected: false,
        leaveTimers: new Map(),
        removedKeys: new Set(item.removedKeys ?? []),
        removedIps: new Set(item.removedIps ?? []),
        dubVoices: item.dubVoices ?? [],
        createdAt: item.createdAt,
        lastActiveAt: item.lastActiveAt,
      };
      rooms.set(live.room.code, live);
      if (!live.hostClaimed) {
        live.unclaimedTimer = setTimeout(() => {
          if (rooms.has(live.room.code) && !live.hostClaimed) close(live);
        }, UNCLAIMED_MS);
      } else {
        armIdle(live);
        live.screenTimer = setTimeout(() => {
          if (!rooms.has(live.room.code) || live.screenConnected) return;
          live.room = { ...live.room, phase: "closed", closed: { reason: "screenClosed" } };
          close(live);
        }, graceMs);
        for (const seat of live.seats.values()) {
          live.leaveTimers.set(
            seat.playerId,
            setTimeout(() => {
              live.leaveTimers.delete(seat.playerId);
              if (!rooms.has(live.room.code)) return;
              const current = live.seats.get(seat.playerId);
              if (current?.connected) return;
              dispatchLive(live, seat.playerId, { type: "leave", playerId: seat.playerId });
            }, graceMs),
          );
        }
        if (live.room.phase === "cheer") {
          live.cheerTimer = setTimeout(() => {
            const host = live.room.players.find((p) => p.isHost);
            if (host && live.room.phase === "cheer") dispatchLive(live, host.id, { type: "endCheer" });
          }, CHEER_MS);
        }
      }
    }
  }
}

function validateTake(live: LiveRoom, actorId: string, action: Extract<Action, { type: "submitTake" }>): string | null {
  if (!Number.isFinite(action.delayMs) || action.delayMs < -200 || action.delayMs > 600) return "Take delay is invalid.";
  const prefix = `/media/takes/${live.room.code}/`;
  if (!action.url.startsWith(prefix) || action.url.includes("..")) return "Take URL is invalid.";
  const name = action.url.slice(prefix.length);
  if (!/^[A-Za-z0-9._-]+$/.test(name)) return "Take URL is invalid.";
  if (!name.startsWith(`${actorId}-`)) return "Take URL is invalid.";
  return null;
}

/** Straight to disk, because a few videos held in memory at once would sink a small server. The file only takes its name once it is whole. */
export async function writeUpload(body: Buffer | Readable, file: string, limit: number): Promise<string | null> {
  const part = `${file}.${randomUUID()}.part`;
  let size = 0;
  const count = async function* (source: AsyncIterable<Buffer>) {
    for await (const chunk of source) {
      size += chunk.length;
      if (size > limit) throw new Error("Upload too large.");
      yield chunk;
    }
  };
  try {
    await pipeline(Buffer.isBuffer(body) ? Readable.from([body]) : body, count, fs.createWriteStream(part));
    if (!size) throw new Error("Upload was empty.");
    await fs.promises.rename(part, file);
    return null;
  } catch (err) {
    await fs.promises.rm(part, { force: true });
    const message = err instanceof Error ? err.message : "";
    return message.startsWith("Upload ") ? message : "Upload failed.";
  }
}

function clipExt(part: "video" | "stem", contentType: string): string {
  if (contentType.includes("mp4") && part === "stem") return ".m4a";
  if (contentType.includes("mp4")) return ".mp4";
  if (contentType.includes("quicktime") || contentType.includes("mov")) return ".mov";
  if (contentType.includes("ogg")) return ".ogg";
  if (contentType.includes("wav")) return ".wav";
  if (contentType.includes("mpeg") || contentType.includes("mp3")) return ".mp3";
  if (contentType.includes("aac")) return ".aac";
  return ".webm";
}

function clipRoomFull(mediaDir: string, takesDir: string, code: string, clipId: string): string | null {
  const roomDir = path.join(mediaDir, code);
  const clipDir = path.join(roomDir, clipId);
  if (!fs.existsSync(clipDir) && clipFolders(roomDir) >= MAX_ROOM_CLIPS) {
    return "This Room already has as many videos as it can hold.";
  }
  if (dirBytes(roomDir) >= MAX_ROOM_MEDIA_BYTES) return "This Room has no room left for videos.";
  if (storedBytes(takesDir, mediaDir) >= MAX_STORED_BYTES) return "The server has no room left for videos.";
  return null;
}

function clipFolders(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir).filter((name) => fs.statSync(path.join(dir, name)).isDirectory()).length;
}

function partBytes(dir: string, part: "video" | "stem"): number {
  if (!fs.existsSync(dir)) return 0;
  return fs
    .readdirSync(dir)
    .filter((name) => name.startsWith(`${part}.`))
    .reduce((sum, name) => sum + fs.statSync(path.join(dir, name)).size, 0);
}

function dirBytes(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    const stat = fs.statSync(file);
    total += stat.isDirectory() ? dirBytes(file) : stat.size;
  }
  return total;
}

function storedBytes(takesDir: string, mediaDir: string): number {
  return dirBytes(takesDir) + dirBytes(mediaDir);
}

function takePrefix(playerId: string, lineId: string): string {
  return `${playerId}-${lineId}-`;
}

function replacedTakeBytes(dir: string, playerId: string, lineId: string): number {
  if (!fs.existsSync(dir)) return 0;
  const prefix = takePrefix(playerId, lineId);
  return fs
    .readdirSync(dir)
    .filter((name) => name.startsWith(prefix))
    .reduce((sum, name) => sum + fs.statSync(path.join(dir, name)).size, 0);
}

function takeBytes(dir: string, playerId: string, lineId: string): number {
  return dirBytes(dir) - replacedTakeBytes(dir, playerId, lineId);
}

async function dropOldTakes(dir: string, playerId: string, lineId: string, keep: string) {
  const prefix = takePrefix(playerId, lineId);
  for (const name of await fs.promises.readdir(dir)) {
    if (name.startsWith(prefix) && name !== keep) await fs.promises.rm(path.join(dir, name), { force: true });
  }
}

function canUploadClip(live: LiveRoom, playerId: string, playerKey: string, clipId: string): string | null {
  const seat = live.seats.get(playerId);
  if (!seat || seat.playerKey !== playerKey) return "Not your seat.";
  if (live.room.phase !== "lobby") return "Clips can only be submitted before a Round.";
  if (!/^[A-Za-z0-9._-]+$/.test(clipId) || clipId.includes("..")) return "That Clip id is invalid.";
  return null;
}

function canUploadTake(live: LiveRoom, playerId: string, playerKey: string, lineId: string): string | null {
  const seat = live.seats.get(playerId);
  if (!seat || seat.playerKey !== playerKey) return "Not your seat.";
  if (live.room.phase !== "record") return "Takes can only be uploaded while recording.";
  const line = currentLine(live.room, playerId);
  if (!line || line.id !== lineId) return "You can only upload your Current Line.";
  return null;
}

export function sweepOrphanMedia(takesDir: string, mediaDir: string, liveCodes: Set<string>) {
  for (const dir of [takesDir, mediaDir]) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      if (!liveCodes.has(name)) fs.rmSync(path.join(dir, name), { recursive: true, force: true });
    }
  }
}
