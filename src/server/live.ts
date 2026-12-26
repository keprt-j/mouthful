/**
 * In-memory Room service: seats, reconnect grace, Take uploads, and actions.
 * The HTTP/WebSocket server is a thin wrapper around this.
 */
import fs from "node:fs";
import path from "node:path";
import { randomBytes, randomInt } from "node:crypto";
import { apply, createRoom, currentLine } from "../game/room";
import type { Action, Room } from "../game/types";

export const GRACE_MS = 20_000;
export const CHEER_MS = 5_000;
export const MAX_TAKE_BYTES = 20 * 1024 * 1024;
export const MAX_MEDIA_BYTES = 200 * 1024 * 1024;
export const UNCLAIMED_MS = 15 * 60 * 1000;
export const IDLE_MS = 45 * 60 * 1000;
export const MAX_ROOMS = 400;

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";

export interface Seat {
  playerId: string;
  playerKey: string;
  connected: boolean;
}

export interface LiveRoom {
  room: Room;
  hostKey: string;
  hostClaimed: boolean;
  seats: Map<string, Seat>;
  screenConnected: boolean;
  cheerTimer?: ReturnType<typeof setTimeout>;
  screenTimer?: ReturnType<typeof setTimeout>;
  leaveTimers: Map<string, ReturnType<typeof setTimeout>>;
  createdAt: number;
  lastActiveAt: number;
  unclaimedTimer?: ReturnType<typeof setTimeout>;
  idleTimer?: ReturnType<typeof setTimeout>;
}

export interface RoomService {
  rooms: Map<string, LiveRoom>;
  graceMs: number;
  takesDir: string;
  mediaDir: string;
  create(): { code: string; hostKey: string };
  get(code: string): LiveRoom | undefined;
  dispatch(live: LiveRoom, actorId: string, action: Action): string | null;
  close(live: LiveRoom): void;
}

function newCode(rooms: Map<string, LiveRoom>): string {
  for (;;) {
    let code = "";
    for (let i = 0; i < 4; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    if (!rooms.has(code)) return code;
  }
}

export function newId(): string {
  return randomBytes(9).toString("base64url");
}

export function createRoomService(opts: {
  takesDir: string;
  mediaDir: string;
  graceMs?: number;
  onChange?: (live: LiveRoom) => void;
  onClose?: (live: LiveRoom) => void;
}): RoomService {
  const rooms = new Map<string, LiveRoom>();
  const graceMs = opts.graceMs ?? GRACE_MS;
  fs.mkdirSync(opts.takesDir, { recursive: true });
  fs.mkdirSync(opts.mediaDir, { recursive: true });

  const service: RoomService = {
    rooms,
    graceMs,
    takesDir: opts.takesDir,
    mediaDir: opts.mediaDir,
    create() {
      if (rooms.size >= MAX_ROOMS) throw new Error("Too many Rooms are open.");
      const code = newCode(rooms);
      const hostKey = newId();
      const room = createRoom(code, { id: "", name: "" });
      room.players = [];
      rooms.set(code, {
        room,
        hostKey,
        hostClaimed: false,
        seats: new Map(),
        screenConnected: false,
        leaveTimers: new Map(),
        createdAt: Date.now(),
        lastActiveAt: Date.now(),
      });
      const live = rooms.get(code)!;
      live.unclaimedTimer = setTimeout(() => {
        if (rooms.has(code) && !live.hostClaimed) service.close(live);
      }, UNCLAIMED_MS);
      return { code, hostKey };
    },
    get(code) {
      return rooms.get(code);
    },
    dispatch(live, actorId, action) {
      if (action.type === "submitTake") {
        const bad = validateTake(live, actorId, action);
        if (bad) return bad;
      }
      const before = live.room.phase;
      const result = apply(live.room, actorId, action);
      if (!result.ok) return result.error;
      live.room = result.room;
      live.lastActiveAt = Date.now();
      if (live.room.phase === "closed") {
        service.close(live);
        return null;
      }
      if (live.room.phase === "cheer" && before !== "cheer") {
        clearTimeout(live.cheerTimer);
        live.cheerTimer = setTimeout(() => {
          const host = live.room.players.find((p) => p.isHost);
          if (host && live.room.phase === "cheer") service.dispatch(live, host.id, { type: "endCheer" });
        }, CHEER_MS);
      }
      if (live.room.phase !== "cheer") clearTimeout(live.cheerTimer);
      armIdle(service, live);
      opts.onChange?.(live);
      return null;
    },
    close(live) {
      clearTimeout(live.cheerTimer);
      clearTimeout(live.screenTimer);
      clearTimeout(live.unclaimedTimer);
      clearTimeout(live.idleTimer);
      for (const t of live.leaveTimers.values()) clearTimeout(t);
      live.leaveTimers.clear();
      rooms.delete(live.room.code);
      void fs.promises.rm(path.join(opts.takesDir, live.room.code), { recursive: true, force: true });
      void fs.promises.rm(path.join(opts.mediaDir, live.room.code), { recursive: true, force: true });
      opts.onClose?.(live);
    },
  };

  return service;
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

export function armIdle(service: RoomService, live: LiveRoom) {
  clearTimeout(live.idleTimer);
  live.idleTimer = setTimeout(() => {
    if (!service.rooms.has(live.room.code)) return;
    if (Date.now() - live.lastActiveAt >= IDLE_MS) service.close(live);
    else armIdle(service, live);
  }, IDLE_MS);
}

export function claimHost(live: LiveRoom, name: string, playerKey = newId()): { playerId: string; playerKey: string } | { error: string } {
  if (live.hostClaimed) return { error: "This Room's Host has already joined." };
  const playerId = newId();
  live.hostClaimed = true;
  live.room = createRoom(live.room.code, { id: playerId, name });
  live.seats.set(playerId, { playerId, playerKey, connected: true });
  live.lastActiveAt = Date.now();
  clearTimeout(live.unclaimedTimer);
  return { playerId, playerKey };
}

export function joinPlayer(
  service: RoomService,
  live: LiveRoom,
  name: string,
  playerKey = newId(),
): { playerId: string; playerKey: string } | { error: string } {
  if (!live.hostClaimed) return { error: "The Host hasn't joined yet." };
  if (reconnectSeat(live, playerKey)) return { error: "That seat is already taken." };
  const playerId = newId();
  const error = service.dispatch(live, playerId, { type: "join", playerId, name });
  if (error) return { error };
  live.seats.set(playerId, { playerId, playerKey, connected: true });
  return { playerId, playerKey };
}

export function reconnectSeat(live: LiveRoom, playerKey: string): Seat | null {
  for (const seat of live.seats.values()) {
    if (seat.playerKey === playerKey) return seat;
  }
  return null;
}

export function markSeatConnected(live: LiveRoom, playerId: string) {
  const seat = live.seats.get(playerId);
  if (seat) seat.connected = true;
  const timer = live.leaveTimers.get(playerId);
  if (timer) {
    clearTimeout(timer);
    live.leaveTimers.delete(playerId);
  }
}

export function scheduleLeave(service: RoomService, live: LiveRoom, playerId: string) {
  const seat = live.seats.get(playerId);
  if (seat) seat.connected = false;
  clearTimeout(live.leaveTimers.get(playerId));
  live.leaveTimers.set(
    playerId,
    setTimeout(() => {
      live.leaveTimers.delete(playerId);
      if (!service.rooms.has(live.room.code)) return;
      const current = live.seats.get(playerId);
      if (current?.connected) return;
      service.dispatch(live, playerId, { type: "leave", playerId });
    }, service.graceMs),
  );
}

export function scheduleScreenClose(service: RoomService, live: LiveRoom) {
  live.screenConnected = false;
  clearTimeout(live.screenTimer);
  live.screenTimer = setTimeout(() => {
    if (!service.rooms.has(live.room.code) || live.screenConnected) return;
    live.room = { ...live.room, phase: "closed", closed: { reason: "screenClosed" } };
    service.close(live);
  }, service.graceMs);
}

export function canUploadTake(live: LiveRoom, playerId: string, playerKey: string, lineId: string): string | null {
  const seat = live.seats.get(playerId);
  if (!seat || seat.playerKey !== playerKey) return "Not your seat.";
  if (live.room.phase !== "record") return "Takes can only be uploaded while recording.";
  const line = currentLine(live.room, playerId);
  if (!line || line.id !== lineId) return "You can only upload your Current Line.";
  return null;
}

export function takeFile(service: RoomService, code: string, name: string): string {
  return path.join(service.takesDir, code, name);
}

export function canReadMedia(live: LiveRoom, key: string): boolean {
  if (!key) return false;
  if (key === live.hostKey) return true;
  for (const seat of live.seats.values()) {
    if (seat.playerKey === key) return true;
  }
  return false;
}

export function onSocketGone(
  service: RoomService,
  live: LiveRoom,
  gone: { playerId: string; isScreen: boolean },
  remaining: { playerId: string; isScreen: boolean }[],
) {
  if (gone.isScreen) {
    if (!remaining.some((c) => c.isScreen)) scheduleScreenClose(service, live);
    return;
  }
  if (!remaining.some((c) => !c.isScreen && c.playerId === gone.playerId)) {
    scheduleLeave(service, live, gone.playerId);
  }
}

export function touchRoom(live: LiveRoom) {
  live.lastActiveAt = Date.now();
}

export function sweepOrphanMedia(takesDir: string, mediaDir: string, liveCodes: Set<string>) {
  for (const dir of [takesDir, mediaDir]) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      if (!liveCodes.has(name)) fs.rmSync(path.join(dir, name), { recursive: true, force: true });
    }
  }
}
