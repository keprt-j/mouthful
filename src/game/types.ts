export type RecordingMode = "together" | "inTurns";

export type Phase =
  | "lobby"
  | "assign"
  | "record"
  | "watch"
  | "cheer"
  | "closed";

export interface Role {
  id: string;
  name: string;
  color: string;
  /** Small image grabbed from a video frame, as a data URL. */
  portrait?: string;
}

export interface Line {
  id: string;
  roleId: string;
  startMs: number;
  endMs: number;
  text: string;
}

export interface Clip {
  id: string;
  title: string;
  durationMs: number;
  videoUrl: string;
  backing: { kind: "duck" } | { kind: "stem"; url: string };
  roles: Role[];
  lines: Line[];
  roomOnly?: boolean;
  /** Player whose device holds a Room-only Clip or My Clip video. */
  sourcePlayerId?: string;
  /** For a YouTube Clip, milliseconds into the YouTube video where this Clip starts. */
  sourceStartMs?: number;
  credits?: string;
  license?: string;
  ageRating?: "all" | "16+" | "18+";
  /** The Workshop listing this is a copy of. */
  workshopId?: string;
}

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  cheers: number;
}

export interface Take {
  lineId: string;
  playerId: string;
  url: string;
  delayMs: number;
}

export interface Closed {
  reason: "playerLeft" | "hostClosed" | "screenClosed" | "disconnected";
  leftPlayerName?: string;
}

export interface Room {
  code: string;
  phase: Phase;
  players: Player[];
  recordingMode: RecordingMode;
  clip: Clip | null;
  submittedClips: { playerId: string; clip: Clip }[];
  suggestions: { playerId: string; clipId: string }[];
  /** roleId -> playerId, or null when the Role keeps its original audio */
  assignments: Record<string, string | null>;
  /** playerId -> lineId -> Take */
  takes: Record<string, Record<string, Take>>;
  /** playerId -> index into that Player's lines (Together mode) */
  lineCursor: Record<string, number>;
  done: Record<string, boolean>;
  /** index into the Clip's assigned lines (In Turns mode) */
  turnCursor: number;
  /** playerId -> playerId cheered this Round */
  cheers: Record<string, string>;
  lastDubClipId: string | null;
  /** The most recent finished Dub, kept so the Room can replay or download it. Its id is what accounts save it under. */
  lastDub: { id?: string; clip: Clip; assignments: Record<string, string | null>; takes: Take[] } | null;
  closed: Closed | null;
}

export type Action =
  | { type: "join"; playerId: string; name: string }
  | { type: "leave"; playerId: string }
  | { type: "removePlayer"; playerId: string }
  | { type: "pickClip"; clip: Clip }
  | { type: "submitClip"; clip: Clip }
  | { type: "beginClip"; clipId: string }
  | { type: "suggestClip"; clipId: string }
  | { type: "setRecordingMode"; mode: RecordingMode }
  | { type: "assignRole"; roleId: string; playerId: string | null }
  | { type: "autoAssign" }
  | { type: "startRecording" }
  | { type: "submitTake"; lineId: string; url: string; delayMs: number }
  | { type: "redoLine" }
  | { type: "nextLine" }
  | { type: "finishRecording" }
  | { type: "dubEnded" }
  | { type: "cheer"; targetId: string }
  | { type: "endCheer" }
  | { type: "cancelDub" }
  | { type: "closeRoom" };

export type Result = { ok: true; room: Room } | { ok: false; error: string };
