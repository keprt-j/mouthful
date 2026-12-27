import type { Action, Clip, RecordingMode } from "../game/types";

const TYPES = new Set([
  "pickClip",
  "submitClip",
  "beginClip",
  "suggestClip",
  "setRecordingMode",
  "assignRole",
  "autoAssign",
  "startRecording",
  "submitTake",
  "redoLine",
  "nextLine",
  "finishRecording",
  "dubEnded",
  "cheer",
  "endCheer",
  "cancelDub",
  "closeRoom",
  "leave",
  "removePlayer",
]);

function str(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length < 500;
}

/** Accept only well-formed Room actions from the socket. */
export function parseAction(raw: unknown): Action | null {
  if (!raw || typeof raw !== "object") return null;
  const action = raw as Record<string, unknown>;
  if (typeof action.type !== "string" || !TYPES.has(action.type)) return null;
  switch (action.type) {
    case "pickClip":
    case "submitClip": {
      const clip = action.clip as Clip | undefined;
      return clip && typeof clip === "object" && typeof clip.id === "string" && Array.isArray(clip.lines)
        ? { type: action.type, clip }
        : null;
    }
    case "beginClip":
      return str(action.clipId) ? { type: "beginClip", clipId: action.clipId } : null;
    case "suggestClip":
      return str(action.clipId) ? { type: "suggestClip", clipId: action.clipId } : null;
    case "setRecordingMode":
      return action.mode === "together" || action.mode === "inTurns"
        ? { type: "setRecordingMode", mode: action.mode as RecordingMode }
        : null;
    case "assignRole":
      return str(action.roleId) && (action.playerId === null || str(action.playerId))
        ? { type: "assignRole", roleId: action.roleId, playerId: action.playerId as string | null }
        : null;
    case "submitTake":
      return str(action.lineId) && str(action.url) && typeof action.delayMs === "number"
        ? { type: "submitTake", lineId: action.lineId, url: action.url, delayMs: action.delayMs }
        : null;
    case "cheer":
      return str(action.targetId) ? { type: "cheer", targetId: action.targetId } : null;
    case "removePlayer":
      return str(action.playerId) ? { type: "removePlayer", playerId: action.playerId } : null;
    case "leave":
      return { type: "leave", playerId: "" };
    default:
      return { type: action.type } as Action;
  }
}
