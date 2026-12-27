import type { Action, Clip, Line, Player, Result, Room, Take } from "./types";

export const MAX_PLAYERS = 8;
/** How long Cheers stay open after the Dub ends. */
export const CHEER_MS = 5_000;

export function createRoom(code: string, host: { id: string; name: string }): Room {
  return {
    code,
    phase: "lobby",
    players: [{ id: host.id, name: host.name, isHost: true, cheers: 0 }],
    recordingMode: "together",
    clip: null,
    submittedClips: [],
    suggestions: [],
    assignments: {},
    takes: {},
    lineCursor: {},
    done: {},
    turnCursor: 0,
    cheers: {},
    lastDubClipId: null,
    lastDub: null,
    closed: null,
  };
}

const byStory = (a: Line, b: Line) => a.startMs - b.startMs;

/** Lines of the Roles assigned to this Player, in story order. */
export function linesFor(room: Room, playerId: string): Line[] {
  if (!room.clip) return [];
  const roleIds = new Set(
    Object.entries(room.assignments)
      .filter(([, holder]) => holder === playerId)
      .map(([roleId]) => roleId),
  );
  return room.clip.lines.filter((l) => roleIds.has(l.roleId)).sort(byStory);
}

/** Lines whose Role is assigned to someone, in story order. */
export function assignedLines(room: Room): Line[] {
  if (!room.clip) return [];
  return room.clip.lines.filter((l) => room.assignments[l.roleId] != null).sort(byStory);
}

/** The line this Player may record right now, or null if it isn't their turn. */
export function currentLine(room: Room, playerId: string): Line | null {
  if (room.phase !== "record") return null;
  if (room.recordingMode === "inTurns") {
    const line = assignedLines(room)[room.turnCursor];
    return line && room.assignments[line.roleId] === playerId ? line : null;
  }
  if (room.done[playerId]) return null;
  return linesFor(room, playerId)[room.lineCursor[playerId] ?? 0] ?? null;
}

/** Every Take recorded this Round. */
export function allTakes(room: Room): Take[] {
  return Object.values(room.takes).flatMap((byLine) => Object.values(byLine));
}

/** Spread Roles across Players in order, one Player per Role, cycling. */
export function autoAssignments(clip: Clip, players: Player[]): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  clip.roles.forEach((role, i) => {
    out[role.id] = players.length ? players[i % players.length].id : null;
  });
  return out;
}

function host(room: Room): Player | undefined {
  return room.players.find((p) => p.isHost);
}

function fail(error: string): Result {
  return { ok: false, error };
}

function toLobby(room: Room): Room {
  return {
    ...room,
    phase: "lobby",
    clip: null,
    suggestions: [],
    assignments: {},
    takes: {},
    lineCursor: {},
    done: {},
    turnCursor: 0,
    cheers: {},
  };
}

function beginWithClip(room: Room, clip: Clip): Result {
  return {
    ok: true,
    room: {
      ...toLobby(room),
      phase: "assign",
      clip,
      assignments: autoAssignments(clip, room.players),
    },
  };
}

/** The Host removes a Player and the Room stays open. Their Roles go back to the original audio. */
function withoutPlayer(room: Room, playerId: string): Room {
  const players = room.players.filter((p) => p.id !== playerId);
  const suggestions = room.suggestions.filter((s) => s.playerId !== playerId);
  const submittedClips = room.submittedClips.filter((s) => s.playerId !== playerId);
  // During the Dub, keep their Takes so the finished video can still play.
  if (room.phase === "watch" || room.phase === "cheer") {
    return { ...room, players, suggestions, submittedClips };
  }
  const assignments = Object.fromEntries(
    Object.entries(room.assignments).map(([roleId, holder]) => [roleId, holder === playerId ? null : holder]),
  );
  const takes = { ...room.takes };
  delete takes[playerId];
  const cheers = Object.fromEntries(Object.entries(room.cheers).filter(([from, to]) => from !== playerId && to !== playerId));
  let next: Room = { ...room, players, suggestions, submittedClips, assignments, takes, cheers };
  if (next.phase !== "record") return next;
  if (next.recordingMode === "inTurns") {
    const lines = assignedLines(next);
    let turn = 0;
    while (turn < lines.length) {
      const line = lines[turn];
      const holder = next.assignments[line.roleId];
      if (holder && next.takes[holder]?.[line.id]) turn += 1;
      else break;
    }
    next = { ...next, turnCursor: turn };
  } else {
    const lineCursor = { ...next.lineCursor };
    const done = { ...next.done };
    delete lineCursor[playerId];
    delete done[playerId];
    for (const player of next.players) {
      const mine = linesFor(next, player.id);
      let cursor = 0;
      while (cursor < mine.length && next.takes[player.id]?.[mine[cursor].id]) cursor += 1;
      lineCursor[player.id] = cursor;
      done[player.id] = mine.every((line) => next.takes[player.id]?.[line.id]);
    }
    next = { ...next, lineCursor, done };
  }
  return beginWatchIfReady(next);
}

function beginWatchIfReady(room: Room): Room {
  if (room.recordingMode === "inTurns") {
    return room.turnCursor >= assignedLines(room).length ? { ...room, phase: "watch" } : room;
  }
  const recorders = room.players.filter((p) => linesFor(room, p.id).length > 0);
  return recorders.every((p) => room.done[p.id]) ? { ...room, phase: "watch" } : room;
}

export function apply(room: Room, actorId: string, action: Action): Result {
  if (room.phase === "closed") return fail("This Room is closed.");
  const actor = room.players.find((p) => p.id === actorId);
  const isHost = actor?.isHost ?? false;
  const hostOnly = () => (isHost ? null : fail("Only the Host can do that."));

  switch (action.type) {
    case "join": {
      if (room.players.some((p) => p.id === action.playerId)) return { ok: true, room };
      if (room.phase !== "lobby") return fail("This Room is in the middle of a Round.");
      if (room.players.length >= MAX_PLAYERS) return fail("This Room is full.");
      const player: Player = { id: action.playerId, name: action.name, isHost: false, cheers: 0 };
      return { ok: true, room: { ...room, players: [...room.players, player] } };
    }

    case "leave": {
      const leaver = room.players.find((p) => p.id === action.playerId);
      if (!leaver) return { ok: true, room };
      let next = withoutPlayer(room, leaver.id);
      if (next.players.length === 0) {
        return { ok: true, room: { ...next, phase: "closed", closed: { reason: "playerLeft", leftPlayerName: leaver.name } } };
      }
      if (leaver.isHost) {
        next = { ...next, players: next.players.map((p, i) => ({ ...p, isHost: i === 0 })) };
      }
      return { ok: true, room: next };
    }

    case "closeRoom":
      return hostOnly() ?? { ok: true, room: { ...room, phase: "closed", closed: { reason: "hostClosed" } } };

    case "removePlayer": {
      const denied = hostOnly();
      if (denied) return denied;
      if (action.playerId === actorId) return fail("Close the Room instead of removing yourself.");
      if (!room.players.some((p) => p.id === action.playerId)) return fail("No such Player.");
      return { ok: true, room: withoutPlayer(room, action.playerId) };
    }

    case "suggestClip": {
      if (!actor) return fail("Join the Room first.");
      if (room.phase !== "lobby") return fail("Clips can only be suggested in the lobby.");
      if (typeof action.clipId !== "string" || !action.clipId) return fail("Pick a Clip to suggest.");
      const suggestions = room.suggestions.filter((s) => s.playerId !== actorId);
      return { ok: true, room: { ...room, suggestions: [...suggestions, { playerId: actorId, clipId: action.clipId }] } };
    }

    case "pickClip": {
      const denied = hostOnly();
      if (denied) return denied;
      if (room.phase !== "lobby") return fail("Finish the current Round first.");
      if (!isValidClip(action.clip, room.code)) return fail("That Clip is missing Roles or lines.");
      if (action.clip.roomOnly) return fail("Submit a Room-only Clip first, then the Host can begin it.");
      return beginWithClip(room, action.clip);
    }

    case "submitClip": {
      if (!actor) return fail("Join the Room first.");
      if (room.phase !== "lobby") return fail("Clips can only be submitted before a Round.");
      const clip = { ...action.clip, roomOnly: true, sourcePlayerId: actorId };
      if (!isValidClip(clip, room.code)) return fail("That Clip is missing Roles or lines.");
      const submittedClips = room.submittedClips.filter((s) => s.clip.id !== clip.id);
      return { ok: true, room: { ...room, submittedClips: [...submittedClips, { playerId: actorId, clip }] } };
    }

    case "beginClip": {
      const denied = hostOnly();
      if (denied) return denied;
      if (room.phase !== "lobby") return fail("Finish the current Round first.");
      const submitted = room.submittedClips.find((s) => s.clip.id === action.clipId);
      if (!submitted) return fail("No submitted Clip with that id.");
      return beginWithClip(room, submitted.clip);
    }

    case "setRecordingMode": {
      if (!actor) return fail("Join the Room first.");
      if (room.phase !== "lobby" && room.phase !== "assign") return fail("Recording Mode can only change before recording.");
      if (action.mode !== "together" && action.mode !== "inTurns") return fail("Unknown Recording Mode.");
      return { ok: true, room: { ...room, recordingMode: action.mode } };
    }

    case "assignRole": {
      if (!actor) return fail("Join the Room first.");
      if (room.phase !== "assign" || !room.clip) return fail("Roles can only change before recording.");
      if (!room.clip.roles.some((r) => r.id === action.roleId)) return fail("No such Role.");
      if (action.playerId && !room.players.some((p) => p.id === action.playerId)) return fail("No such Player.");
      return { ok: true, room: { ...room, assignments: { ...room.assignments, [action.roleId]: action.playerId } } };
    }

    case "autoAssign": {
      if (!actor) return fail("Join the Room first.");
      if (room.phase !== "assign" || !room.clip) return fail("Roles can only change before recording.");
      return { ok: true, room: { ...room, assignments: autoAssignments(room.clip, room.players) } };
    }

    case "startRecording": {
      const denied = hostOnly();
      if (denied) return denied;
      if (room.phase !== "assign") return fail("Pick a Clip first.");
      if (assignedLines(room).length === 0) return fail("Assign at least one Role.");
      const takes: Room["takes"] = {};
      const lineCursor: Room["lineCursor"] = {};
      const done: Room["done"] = {};
      for (const p of room.players) {
        takes[p.id] = {};
        lineCursor[p.id] = 0;
        done[p.id] = linesFor(room, p.id).length === 0;
      }
      return { ok: true, room: { ...room, phase: "record", takes, lineCursor, done, turnCursor: 0, cheers: {} } };
    }

    case "submitTake": {
      const line = currentLine(room, actorId);
      if (!line || line.id !== action.lineId) return fail("You can only record your Current Line.");
      if (typeof action.url !== "string" || !action.url.startsWith("/media/takes/") || action.url.includes("..")) {
        return fail("Take URL is invalid.");
      }
      if (!Number.isFinite(action.delayMs) || action.delayMs < -200 || action.delayMs > 600) {
        return fail("Take delay is invalid.");
      }
      const take: Take = { lineId: line.id, playerId: actorId, url: action.url, delayMs: action.delayMs };
      const mine = { ...(room.takes[actorId] ?? {}), [line.id]: take };
      return { ok: true, room: { ...room, takes: { ...room.takes, [actorId]: mine } } };
    }

    case "redoLine": {
      const line = currentLine(room, actorId);
      if (!line) return fail("No Current Line.");
      const mine = { ...(room.takes[actorId] ?? {}) };
      delete mine[line.id];
      return { ok: true, room: { ...room, takes: { ...room.takes, [actorId]: mine } } };
    }

    case "nextLine": {
      const line = currentLine(room, actorId);
      if (!line) return fail("No Current Line.");
      if (!room.takes[actorId]?.[line.id]) return fail("Record this line first.");
      if (room.recordingMode === "inTurns") {
        return { ok: true, room: beginWatchIfReady({ ...room, turnCursor: room.turnCursor + 1 }) };
      }
      const cursor = (room.lineCursor[actorId] ?? 0) + 1;
      const advanced = { ...room, lineCursor: { ...room.lineCursor, [actorId]: cursor } };
      // Moving past the last line finishes this Player's recording.
      if (cursor >= linesFor(room, actorId).length) {
        return { ok: true, room: beginWatchIfReady({ ...advanced, done: { ...room.done, [actorId]: true } }) };
      }
      return { ok: true, room: advanced };
    }

    case "finishRecording": {
      if (room.phase !== "record" || room.recordingMode !== "together") return fail("Nothing to finish.");
      const mine = linesFor(room, actorId);
      if (!mine.every((l) => room.takes[actorId]?.[l.id])) return fail("Record every line before pressing Done.");
      return { ok: true, room: beginWatchIfReady({ ...room, done: { ...room.done, [actorId]: true } }) };
    }

    case "dubEnded": {
      const denied = hostOnly();
      if (denied) return denied;
      if (room.phase !== "watch") return fail("No Dub is playing.");
      return { ok: true, room: { ...room, phase: "cheer" } };
    }

    case "cheer": {
      if (!actor) return fail("Join the Room first.");
      if (room.phase !== "watch" && room.phase !== "cheer") return fail("Cheers happen during the Dub.");
      if (action.targetId === actorId) return fail("You can't Cheer yourself.");
      if (!room.players.some((p) => p.id === action.targetId)) return fail("No such Player.");
      if (room.cheers[actorId]) return fail("You already Cheered this Round.");
      return {
        ok: true,
        room: {
          ...room,
          cheers: { ...room.cheers, [actorId]: action.targetId },
          players: room.players.map((p) => (p.id === action.targetId ? { ...p, cheers: p.cheers + 1 } : p)),
        },
      };
    }

    case "endCheer": {
      const denied = hostOnly();
      if (denied) return denied;
      if (room.phase !== "cheer") return fail("The cheer phase hasn't started.");
      return {
        ok: true,
        room: {
          ...toLobby(room),
          lastDubClipId: room.clip?.id ?? null,
          lastDub: room.clip ? { clip: room.clip, assignments: room.assignments, takes: allTakes(room) } : room.lastDub,
        },
      };
    }

    case "cancelDub": {
      if (!actor) return fail("Join the Room first.");
      if (room.phase === "lobby") return fail("Nothing to cancel.");
      return { ok: true, room: toLobby(room) };
    }
  }
}

const STARTER_VIDEO = /^\/clips\/([A-Za-z0-9._-]+)\/video\.mp4$/;
const STARTER_MEDIA = /^\/clips\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const PEER_VIDEO = /^peer:([A-Za-z0-9._-]+)$/;
const PEER_STEM = /^peer:([A-Za-z0-9._-]+):stem$/;
const ROOM_MEDIA = /^\/media\/rooms\/([A-Z]{4})\/([A-Za-z0-9._-]+)\/(video|stem)\.(mp4|webm|mov|m4a|ogg|wav|mp3|aac)$/;
const YOUTUBE_VIDEO = /^youtube:([A-Za-z0-9_-]{11})$/;
const MAX_FILE_CLIP_MS = 5 * 60 * 1000;
const MAX_LINK_CLIP_MS = 10 * 60 * 1000;

/** Parse a Room-stored Clip file URL, or null if it is not one. */
export function roomClipMedia(url: string): { code: string; clipId: string; part: "video" | "stem"; name: string } | null {
  const match = ROOM_MEDIA.exec(url);
  if (!match) return null;
  return { code: match[1], clipId: match[2], part: match[3] as "video" | "stem", name: `${match[3]}.${match[4]}` };
}

function allowedMedia(url: string, roomCode?: string, starterVideo = false): boolean {
  if (YOUTUBE_VIDEO.test(url)) return true;
  if (starterVideo ? STARTER_VIDEO.test(url) : STARTER_MEDIA.test(url)) return true;
  if (PEER_VIDEO.test(url) || PEER_STEM.test(url)) return true;
  const room = roomClipMedia(url);
  return Boolean(room && (!roomCode || room.code === roomCode));
}

/** A Clip needs Roles, timed lines, and a video the Room is allowed to play. */
export function isValidClip(clip: Clip | null | undefined, roomCode?: string): clip is Clip {
  if (!clip || !Array.isArray(clip.roles) || !Array.isArray(clip.lines)) return false;
  if (typeof clip.id !== "string" || !/^[A-Za-z0-9._-]+$/.test(clip.id)) return false;
  if (typeof clip.title !== "string" || !clip.title.trim() || clip.title.length > 120) return false;
  if (clip.roles.length === 0 || clip.roles.length > 8 || clip.lines.length === 0 || clip.lines.length > 80) return false;
  if (typeof clip.videoUrl !== "string" || typeof clip.durationMs !== "number") return false;
  const link = YOUTUBE_VIDEO.test(clip.videoUrl);
  const maxMs = link ? MAX_LINK_CLIP_MS : MAX_FILE_CLIP_MS;
  if (!Number.isFinite(clip.durationMs) || clip.durationMs <= 0 || clip.durationMs > maxMs) return false;
  if (clip.sourceStartMs != null && (!Number.isFinite(clip.sourceStartMs) || clip.sourceStartMs < 0)) return false;
  if (!allowedMedia(clip.videoUrl, roomCode, true)) return false;
  const starter = STARTER_VIDEO.exec(clip.videoUrl);
  if (starter && starter[1] !== clip.id) return false;
  const peer = PEER_VIDEO.exec(clip.videoUrl);
  if (peer && (peer[1] !== clip.id || !clip.roomOnly || !clip.sourcePlayerId)) return false;
  const stored = roomClipMedia(clip.videoUrl);
  if (stored && (stored.clipId !== clip.id || stored.part !== "video" || !clip.roomOnly)) return false;
  if (stored && roomCode && stored.code !== roomCode) return false;
  if (link && clip.backing?.kind === "stem") return false;
  if (clip.backing?.kind === "stem") {
    if (typeof clip.backing.url !== "string" || !allowedMedia(clip.backing.url, roomCode)) return false;
    const stem = PEER_STEM.exec(clip.backing.url);
    if (stem && stem[1] !== clip.id) return false;
    const storedStem = roomClipMedia(clip.backing.url);
    if (storedStem && (storedStem.clipId !== clip.id || storedStem.part !== "stem")) return false;
    if (storedStem && roomCode && storedStem.code !== roomCode) return false;
  } else if (clip.backing?.kind !== "duck") {
    return false;
  }
  const roleIds = new Set<string>();
  for (const role of clip.roles) {
    if (typeof role.id !== "string" || typeof role.name !== "string" || !role.name.trim()) return false;
    if (roleIds.has(role.id)) return false;
    roleIds.add(role.id);
  }
  const lineIds = new Set<string>();
  return clip.lines.every((l) => {
    if (typeof l.id !== "string" || lineIds.has(l.id) || typeof l.text !== "string" || !l.text.trim()) return false;
    lineIds.add(l.id);
    return (
      roleIds.has(l.roleId) &&
      Number.isFinite(l.startMs) &&
      Number.isFinite(l.endMs) &&
      l.startMs >= 0 &&
      l.endMs > l.startMs &&
      l.endMs <= clip.durationMs + 250
    );
  });
}
