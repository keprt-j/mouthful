"use client";

import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconArrowLeft,
  IconAspectRatio,
  IconBrandYoutube,
  IconCamera,
  IconEar,
  IconFlag,
  IconKeyboard,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerSkipBack,
  IconPlayerSkipForward,
  IconPlus,
  IconScissors,
  IconTrash,
  IconUpload,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { contrastRoles, nextRoleColor, ROLE_COLORS } from "@/game/roleColors";
import { cuesToClipParts, parseSubtitles } from "@/game/subtitles";
import type { Clip, Line, Role } from "@/game/types";
import { change, redo, startHistory, undo, type History } from "@/lib/history";
import { downloadClip, unpackClip } from "@/lib/clipFile";
import { createIndexedDbClipLibrary, type StoredClip } from "@/lib/clipLibrary";
import { myClips } from "@/lib/myClips";
import { clockTime } from "@/lib/roomCode";
import { joined, linesInSequence, pieceAt, sequenceLength, splitAt, toSequence, toSource, trimPiece, type Piece } from "@/lib/cutMath";
import { cutMedia } from "@/lib/cutVideo";
import { readFootage, type Footage } from "@/lib/footage";
import { useMyClips } from "@/lib/useClips";
import { isYoutubeClipUrl, MAX_LINK_CLIP_MS, parseYoutubeInput } from "@/lib/youtubeClip";
import { isTyping, Timeline, type EditClock, type Selection } from "./Timeline";
import { ActionButton, Button, type Report } from "./ui/Button";
import { Check, Face, Fold } from "./ui/bits";
import { leaveFast, spring } from "./ui/motionPresets";
import { Sheet } from "./ui/Sheet";
import { IconButton } from "./ui/Tip";
import { useToasts } from "./ui/Toasts";
import { YouTubeClipPlayer, type YouTubeClipPlayerHandle } from "./YouTubeClipPlayer";

const MAX_FILE_MS = 5 * 60 * 1000;
const FIRST_ROLE: Role = { id: "r1", name: "Role 1", color: ROLE_COLORS[0] };

/** Everything Undo covers. Line and piece times are in the source video, so a cut never rewrites a line. */
interface Edit {
  roles: Role[];
  lines: Line[];
  pieces: Piece[];
}

interface Draft {
  /** The id it will be saved under. An edit gets a new one, so a Room holding the old version keeps it. */
  id: string;
  /** The saved Clip this is an edit of. */
  replaces: string | null;
  /** Carried through every edit: the Workshop listing it came from. */
  origin?: Pick<Clip, "workshopId">;
  kind: "pick" | "file" | "link";
  file: File | null;
  youtubeUrl: string | null;
  title: string;
  stem: File | null;
  history: History<Edit>;
}

const EMPTY: Edit = { roles: [FIRST_ROLE], lines: [], pieces: [] };
const SHORTCUTS: [string, string][] = [
  ["Space", "Play or pause"],
  ["← →", "Step one frame"],
  ["Shift ← →", "Step one second"],
  ["↑ ↓", "Jump to the previous or next cut"],
  ["C", "Cut at the playhead"],
  ["Q", "Trim the start to the playhead"],
  ["W", "Trim the end to the playhead"],
  ["Delete", "Remove the selected piece or line"],
  ["M", "Mark a line's start, then its end"],
  ["S", "Snap on or off"],
  ["+ −", "Zoom in or out"],
  ["\\", "Fit the whole Clip"],
  ["⌘ or Ctrl Z", "Undo. Add Shift to redo."],
];

/** Work put down with Back is still here when the editor opens again on this page. Edits are kept by Clip, new work under NEW. */
const kept = new Map<string, Draft>();
const NEW = "new";

const seconds = (ms: number) => (ms / 1000).toFixed(1);
const byStart = (a: Line, b: Line) => a.startMs - b.startMs;
const newId = (kind: string) => `${kind}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

const blankDraft = (): Draft => ({ id: newId("mine-"), replaces: null, kind: "pick", file: null, youtubeUrl: null, title: "", stem: null, history: startHistory(EMPTY) });

/** Open a finished Clip for more work. Its lines go back to the source video's time. */
function draftFrom({ clip, video, stem }: StoredClip, replaces: string | null): Draft {
  const link = isYoutubeClipUrl(clip.videoUrl);
  const from = link ? (clip.sourceStartMs ?? 0) : 0;
  return {
    ...blankDraft(),
    replaces,
    origin: { ...(clip.workshopId && { workshopId: clip.workshopId }) },
    kind: link ? "link" : "file",
    file: video ? new File([video], clip.title, { type: video.type }) : null,
    youtubeUrl: link ? clip.videoUrl : null,
    title: clip.title,
    stem: stem ? new File([stem], "saved with this Clip", { type: stem.type }) : null,
    history: startHistory({
      roles: contrastRoles(clip.roles),
      lines: clip.lines.map((l) => ({ ...l, startMs: l.startMs + from, endMs: l.endMs + from })),
      // A file's one piece is measured from the video itself once it loads.
      pieces: link ? [{ id: newId("p"), startMs: from, endMs: from + clip.durationMs }] : [],
    }),
  };
}

/** Clip editor: load a video file, a downloaded Clip or a YouTube link, cut it, mark lines, save to My Clips. */
export function ClipEditor({
  start,
  openDownloaded,
  onSubmit,
  onClose,
}: {
  /** A saved Clip to edit. */
  start?: StoredClip;
  /** Open straight onto adding a Clip that was downloaded earlier. */
  openDownloaded?: boolean;
  /** Inside a Room: send the Clip there. */
  onSubmit?: (entry: StoredClip, report: Report) => Promise<boolean>;
  onClose: () => void;
}) {
  const [draft] = useState(() => kept.get(start?.clip.id ?? NEW) ?? (start ? draftFrom(start, start.clip.id) : blankDraft()));
  const { toast } = useToasts();
  const { mine } = useMyClips();
  const [clipId, setClipId] = useState(draft.id);
  const [replaces, setReplaces] = useState(draft.replaces);
  const [origin, setOrigin] = useState(draft.origin);
  const [keepCopy, setKeepCopy] = useState(true);
  const [kind, setKind] = useState(draft.kind);
  const [file, setFile] = useState<File | null>(draft.file);
  const [youtubeUrl, setYoutubeUrl] = useState<string | null>(draft.youtubeUrl);
  const [paste, setPaste] = useState("");
  const [over, setOver] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [title, setTitle] = useState(draft.title);
  const [history, setHistory] = useState<History<Edit>>(draft.history);
  const { roles, lines, pieces } = history.now;
  const [active, setActive] = useState(roles[0].id);
  const [selected, setSelected] = useState<Selection>(null);
  /** In source time, so a cut made mid-line doesn't move it. */
  const [markStart, setMarkStart] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [testing, setTesting] = useState(false);
  const [footage, setFootage] = useState<Footage | null>(null);
  const [keysOpen, setKeysOpen] = useState(false);
  const [stem, setStem] = useState<File | null>(draft.stem);
  const [status, setStatus] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stemRef = useRef<HTMLAudioElement>(null);
  const ytRef = useRef<YouTubeClipPlayerHandle>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const edit = (update: (now: Edit) => Partial<Edit>, key?: string) => setHistory((h) => change(h, { ...h.now, ...update(h.now) }, key));
  const setLines = (update: (ls: Line[]) => Line[], key?: string) => edit((e) => ({ lines: update(e.lines) }), key);
  const setRoles = (update: (rs: Role[]) => Role[], key?: string) => edit((e) => ({ roles: update(e.roles) }), key);

  const stage = useRef<HTMLDivElement>(null);
  // On phones the video stays pinned, and the Lines title pins just under it.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new ResizeObserver(() => el.parentElement?.style.setProperty("--stage", `${el.offsetHeight}px`));
    observer.observe(el);
    return () => observer.disconnect();
  }, [kind]);

  const url = useObjectUrl(file);
  const stemUrl = useObjectUrl(stem);
  const activeRole = roles.find((r) => r.id === active) ?? roles[0];
  const total = sequenceLength(pieces);
  const shown = useMemo(() => linesInSequence(lines, pieces), [lines, pieces]);
  const isFile = kind === "file";
  const maxMs = kind === "link" ? MAX_LINK_CLIP_MS : MAX_FILE_MS;

  function setLength(ms: number) {
    setDurationMs(ms);
    if (ms > 0) setHistory((h) => (h.now.pieces.length ? h : { ...h, now: { ...h.now, pieces: [{ id: newId("p"), startMs: 0, endMs: ms }] } }));
  }

  useEffect(() => {
    if (!file || !durationMs) return;
    const stop = new AbortController();
    void readFootage(file, durationMs, setFootage, stop.signal).catch(() => {});
    return () => {
      stop.abort();
      setFootage(null);
    };
  }, [file, durationMs]);

  function youtubeClockMs(): number {
    try {
      const fromHandle = ytRef.current?.getCurrentMs() ?? 0;
      if (fromHandle > 0) return fromHandle;
    } catch {
      // Player instance may be destroyed.
    }
    for (const el of document.querySelectorAll<HTMLElement>(".yt-frame iframe, .yt-frame [id^='yt-']")) {
      try {
        const ms = Math.round((window.YT?.get?.(el.id)?.getCurrentTime() ?? 0) * 1000);
        if (ms > 0) return ms;
      } catch {
        // Iframe may be mid-replace.
      }
    }
    return 0;
  }

  // Playback reads these between renders.
  const live = useRef({ pieces, shown, kind, stem, testing });
  live.current = { pieces, shown, kind, stem, testing };
  /** Where a seek is heading, until the video gets there. */
  const aim = useRef<number | null>(null);
  /** The playhead stays here while an edge is being trimmed and the picture shows that edge. */
  const frozen = useRef<number | null>(null);

  function sourceNow(): number {
    if (live.current.kind === "link") return youtubeClockMs();
    return aim.current ?? (videoRef.current?.currentTime ?? 0) * 1000;
  }

  const playingRef = useRef(false);
  playingRef.current = playing;
  const [clock] = useState<EditClock>(() => ({
    now: () => frozen.current ?? toSequence(live.current.pieces, sourceNow()),
    playing: () => playingRef.current,
  }));

  function showSource(ms: number) {
    if (kind === "link") {
      void ytRef.current?.seekTo(ms);
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    // One seek at a time. The newest target wins, so scrubbing keeps up with the pointer.
    const busy = v.seeking;
    aim.current = ms;
    if (!busy) v.currentTime = ms / 1000;
    if (stemRef.current) stemRef.current.currentTime = ms / 1000;
  }

  function seeked() {
    const v = videoRef.current;
    if (!v || aim.current === null) return;
    if (Math.abs(v.currentTime * 1000 - aim.current) > 2) v.currentTime = aim.current / 1000;
    else aim.current = null;
  }

  /** Go to a point in the sequence. */
  function seekTo(ms: number) {
    showSource(toSource(pieces, Math.max(0, Math.min(total, ms))));
  }

  function pause() {
    if (kind === "link") ytRef.current?.pause();
    else videoRef.current?.pause();
    stemRef.current?.pause();
    setPlaying(false);
    setTesting(false);
  }

  async function play(test = false) {
    if (!total) return;
    setTesting(test);
    const at = clock.now();
    const from = toSource(pieces, test || at >= total - 40 ? 0 : at);
    try {
      if (kind === "link") {
        ytRef.current?.unMute();
        await ytRef.current?.playFrom(from);
      } else {
        const v = videoRef.current!;
        if (Math.abs(sourceNow() - from) > 2) showSource(from);
        await v.play();
      }
      setPlaying(true);
      if (test && stem && stemRef.current) {
        stemRef.current.currentTime = from / 1000;
        void stemRef.current.play().catch(() => {});
      }
    } catch {
      setTesting(false);
      setStatus(kind === "link" ? "Press play on the YouTube player once, then try again." : "Couldn't play this video. Try an MP4.");
    }
  }
  const pauseRef = useRef(pause);
  pauseRef.current = pause;

  // While playing: jump over what was cut out, mute under lines in a test, and stop at the end.
  useEffect(() => {
    if (!playing) return;
    let id = 0;
    let wasQuiet: boolean | null = null;
    const tick = () => {
      id = requestAnimationFrame(tick);
      const now = live.current;
      const v = videoRef.current;
      const source = sourceNow();
      const at = toSequence(now.pieces, source);
      const quiet = now.testing && (Boolean(now.stem) || now.shown.some((l) => at >= l.startMs && at <= l.endMs));
      if (quiet !== wasQuiet) {
        if (now.kind === "link") ytRef.current?.setVolume(quiet ? 0 : 1);
        else if (v) v.volume = quiet ? 0 : 1;
        wasQuiet = quiet;
      }
      const parts = joined(now.pieces);
      const next = parts.find((p) => source < p.endMs - 10);
      if (!next || v?.ended) {
        pauseRef.current();
        return;
      }
      if (now.kind === "file" && v && !v.seeking && source < next.startMs - 30) {
        aim.current = next.startMs;
        v.currentTime = next.startMs / 1000;
        if (now.testing && stemRef.current) stemRef.current.currentTime = next.startMs / 1000;
      }
    };
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      if (videoRef.current) videoRef.current.volume = 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  // YouTube's own controls can start and stop it too.
  useEffect(() => {
    if (kind !== "link") return;
    let last = 0;
    const id = window.setInterval(() => {
      const ms = youtubeClockMs();
      const step = ms - last;
      last = ms;
      setPlaying(step > 0 && step < 2000);
    }, 300);
    return () => window.clearInterval(id);
  }, [kind]);

  async function openFile(f: File, downloadedOnly = false) {
    const saved = await unpackClip(f).catch(() => null);
    if (saved) {
      load(draftFrom(saved, null));
      toast({ text: `Opened “${saved.clip.title}” with ${count(saved.clip.roles.length, "Role")} and ${count(saved.clip.lines.length, "line")}`, tone: "good" });
      return;
    }
    if (downloadedOnly) {
      setStatus("That file isn't a downloaded Clip. Use Make a Clip for an ordinary video.");
      return;
    }
    if (!f.type.startsWith("video/")) {
      setStatus("That file isn't a video or a downloaded Clip. Choose an MP4, MOV or WebM.");
      return;
    }
    setFile(f);
    aim.current = null;
    setTitle((t) => t || f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 120));
    setKind("file");
    setStatus(null);
  }

  const parsedLink = parseYoutubeInput(paste);
  const matches = parsedLink ? mine.filter((m) => m.clip.videoUrl === parsedLink) : [];

  async function importSubs(f: File) {
    const { roles: r, lines: l } = cuesToClipParts(parseSubtitles(await f.text()));
    if (!l.length) {
      setStatus("No lines found in that subtitle file. Choose an SRT or VTT file.");
      return;
    }
    const before = { roles, lines };
    const next = r.length ? contrastRoles(r) : roles;
    edit(() => ({ roles: next, lines: l }));
    setActive(next[0].id);
    toast({
      text: `Added ${l.length} ${l.length === 1 ? "line" : "lines"} from subtitles`,
      tone: "good",
      ms: 7000,
      action: {
        label: "Undo",
        run: () => {
          edit(() => before);
          setActive(before.roles[0].id);
        },
      },
    });
  }

  function mark() {
    const ms = Math.round(sourceNow());
    if (markStart === null) {
      setMarkStart(ms);
      return;
    }
    const startMs = Math.min(markStart, ms);
    const endMs = Math.max(markStart, ms);
    if (endMs - startMs < 80) return;
    const id = newId("l");
    setLines((ls) => [...ls, { id, roleId: activeRole.id, startMs, endMs, text: "" }].sort(byStart));
    setMarkStart(null);
    setSelected({ kind: "line", id });
  }

  const canCut = isFile && total > 0;

  function cut() {
    if (!canCut) return;
    const at = clock.now();
    const next = splitAt(pieces, at, newId("p"));
    if (!next) {
      toast({ text: "Too close to an edge to cut here" });
      return;
    }
    // The piece just finished is the likely one to remove, so it's ready for Delete.
    setSelected({ kind: "piece", id: pieceAt(pieces, at)!.id });
    edit(() => ({ pieces: next }));
  }

  /** Bring one edge of the piece under the playhead to the playhead. */
  function trimHere(edge: "start" | "end") {
    const at = clock.now();
    const piece = pieceAt(pieces, at);
    if (!piece) return;
    const source = toSource(pieces, at);
    const next = trimPiece(pieces, piece.id, edge, source - (edge === "start" ? piece.startMs : piece.endMs), durationMs);
    edit(() => ({ pieces: next }));
    if (kind === "file") showSource(edge === "start" ? source : Math.max(piece.startMs, source - 20));
  }

  function removeSelected() {
    if (!selected) return;
    if (selected.kind === "line") {
      const line = lines.find((l) => l.id === selected.id);
      if (line) removeLine(line);
      return;
    }
    if (pieces.length < 2) {
      toast({ text: isFile ? "That's the whole Clip. Cut it first, then remove a piece." : "That's the whole Clip. Trim its ends instead." });
      return;
    }
    const at = toSequence(pieces, pieces.find((p) => p.id === selected.id)?.startMs ?? 0);
    const next = pieces.filter((p) => p.id !== selected.id);
    edit(() => ({ pieces: next }));
    setSelected(null);
    showSource(toSource(next, at));
  }

  function travel(step: typeof undo) {
    setHistory(step);
    setSelected(null);
  }

  const stepMs = isFile ? (footage?.frameMs ?? 1000 / 30) : 1000;
  function step(ms: number) {
    if (playing) pause();
    // A hair past the frame's start, so rounding never shows the frame before.
    seekTo(Math.round(clock.now() / (isFile ? stepMs : 1)) * (isFile ? stepMs : 1) + ms + (isFile ? 1 : 0));
  }

  function jumpCut(direction: 1 | -1) {
    const now = clock.now();
    let at = 0;
    const cuts = [0, ...pieces.map((p) => (at += p.endMs - p.startMs))];
    const to = direction > 0 ? cuts.find((c) => c > now + 5) : cuts.findLast((c) => c < now - 5);
    if (to !== undefined) seekTo(to);
  }

  function fullScreen() {
    if (document.fullscreenElement) return void document.exitFullscreen();
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (frameRef.current?.requestFullscreen) void frameRef.current.requestFullscreen().catch(() => {});
    // iPhones only allow the video itself.
    else video?.webkitEnterFullscreen?.();
  }

  function onKey(e: KeyboardEvent) {
    if (keysOpen || isTyping(e.target)) return;
    const key = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && !e.altKey) {
      if (key === "z") travel(e.shiftKey ? redo : undo);
      else if (key === "y") travel(redo);
      else return;
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // Someone moving by keyboard still presses buttons with Space.
    const onControl = (e.target as HTMLElement).matches?.("button, a, summary, input, [role=button]");
    if (key === " " && !onControl) void (playing ? pause() : play());
    else if (key === "arrowleft" && !onControl) step(e.shiftKey ? -1000 : -stepMs);
    else if (key === "arrowright" && !onControl) step(e.shiftKey ? 1000 : stepMs);
    else if (key === "arrowup" && !onControl) jumpCut(-1);
    else if (key === "arrowdown" && !onControl) jumpCut(1);
    else if (key === "c") cut();
    else if (key === "q") trimHere("start");
    else if (key === "w") trimHere("end");
    else if (key === "m") mark();
    else if ((key === "delete" || key === "backspace") && selected) removeSelected();
    else return;
    e.preventDefault();
  }
  const onKeyRef = useRef(onKey);
  onKeyRef.current = onKey;
  useEffect(() => {
    if (kind === "pick") return;
    const listen = (e: KeyboardEvent) => onKeyRef.current(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, [kind]);

  function grabPortrait(roleId: string) {
    const v = videoRef.current;
    if (!v?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const side = Math.min(v.videoWidth, v.videoHeight);
    ctx.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, 96, 96);
    const portrait = canvas.toDataURL("image/jpeg", 0.72);
    setRoles((rs) => rs.map((r) => (r.id === roleId ? { ...r, portrait } : r)));
  }

  function addRole() {
    let n = roles.length + 1;
    while (roles.some((r) => r.id === `r${n}`)) n += 1;
    const role = { id: `r${n}`, name: `Role ${n}`, color: nextRoleColor(roles.map((r) => r.color)) };
    setRoles((rs) => [...rs, role]);
    setActive(role.id);
  }

  function removeRole(role: Role) {
    const before = { roles, lines };
    const rest = roles.filter((r) => r.id !== role.id);
    const lost = lines.filter((l) => l.roleId === role.id).length;
    edit((e) => ({ roles: rest, lines: e.lines.filter((l) => l.roleId !== role.id) }));
    setActive(rest[0].id);
    toast({
      text: lost ? `Removed ${role.name} and ${lost} ${lost === 1 ? "line" : "lines"}` : `Removed ${role.name}`,
      ms: 7000,
      action: {
        label: "Undo",
        run: () => {
          edit(() => before);
          setActive(role.id);
        },
      },
    });
  }

  function removeLine(line: Line) {
    setLines((ls) => ls.filter((l) => l.id !== line.id));
    toast({ text: "Line removed", ms: 7000, action: { label: "Undo", run: () => setLines((ls) => [...ls, line].sort(byStart)) } });
  }

  const patchLine = (id: string, patch: Partial<Line>, key?: string) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)).sort(byStart), key);

  /** A drag happens in sequence time. Only the edges that moved are written back, so a part hidden by a cut survives. */
  function moveLine(id: string, span: { startMs: number; endMs: number }, roleId: string, key: string) {
    const was = shown.find((l) => l.id === id);
    if (!was) return;
    patchLine(
      id,
      {
        roleId,
        ...(span.startMs !== was.startMs ? { startMs: Math.round(toSource(pieces, span.startMs, "start")) } : {}),
        ...(span.endMs !== was.endMs ? { endMs: Math.round(toSource(pieces, span.endMs, "end")) } : {}),
      },
      key,
    );
  }

  const worded = shown.filter((l) => l.text.trim()).length;
  const checks = [
    { label: "Video added", ok: true },
    { label: "At least one line marked", ok: shown.length > 0 },
    { label: shown.length > 1 ? `Words for every line (${worded} of ${shown.length})` : "Words for every line", ok: shown.length > 0 && worded === shown.length },
    { label: `${maxMs / 60000} minutes or less (${clockTime(total)})`, ok: total > 0 && total <= maxMs },
  ];
  const ready = checks.every((c) => c.ok);

  async function finish(report: Report): Promise<boolean> {
    if (!ready || (kind === "file" ? !file : !youtubeUrl)) return false;
    setStatus(null);
    try {
      const clip: Clip = {
        id: clipId,
        title: title.trim() || "My Clip",
        durationMs: Math.round(total),
        videoUrl: kind === "link" ? youtubeUrl! : "",
        backing: kind === "file" && stem ? { kind: "stem", url: "" } : { kind: "duck" },
        roles: (kind === "link" ? roles.map(({ portrait: _p, ...role }) => role) : roles).map((r, i) => ({ ...r, name: r.name.trim() || `Role ${i + 1}` })),
        lines: shown.map((l) => ({ ...l, text: l.text.trim() })),
        roomOnly: true,
        ...origin,
        ...(kind === "link" && pieces[0].startMs > 0 ? { sourceStartMs: pieces[0].startMs } : {}),
      };
      let entry: StoredClip = { clip };
      if (kind === "file") {
        pause();
        const whole = pieces[0].startMs === 0 && joined(pieces).length === 1 && total >= durationMs;
        entry = {
          clip,
          video: whole ? file! : await cutMedia(file!, pieces, (done) => report("Cutting", done)),
          // The music has to lose the same moments, or it drifts from the picture.
          stem: stem ? (whole ? stem : await cutMedia(stem, pieces, (done) => report("Cutting music", done))) : undefined,
        };
      }
      if (onSubmit && !(await onSubmit(entry, report))) return false;
      const keep = !onSubmit || kind === "link" || replaces !== null || keepCopy;
      try {
        if (keep) await (await myClips()).save(entry, replaces ?? undefined);
      } catch (err) {
        if (!onSubmit) throw err;
        // It's already in the Room, so playing goes on. Offer the one copy that can still be kept.
        toast({ text: `“${clip.title}” is in the Room, but this browser couldn't save it`, tone: "bad", ms: 12000, action: { label: "Download", run: () => void downloadClip(entry) } });
        done();
        return true;
      }
      const where = onSubmit ? (keep ? "is in the Room and saved to My Clips" : "is in the Room") : "is saved to My Clips";
      toast({
        text: `“${clip.title}” ${where}${kind === "link" ? ". The video stays on YouTube." : ""}`,
        tone: "good",
        ms: 8000,
        ...(kind === "file" ? { action: { label: "Download", run: () => void downloadClip(entry) } } : {}),
      });
      done();
      return true;
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't save this Clip. Try again.");
      return false;
    }
  }

  /** Leave once the check has been on screen long enough to be seen. */
  function done() {
    kept.delete(replaces ?? NEW);
    window.setTimeout(onClose, 700);
  }

  const now = (): Draft => ({ id: clipId, replaces, origin, kind, file, youtubeUrl, title, stem, history });

  function back() {
    if (kind === "pick") kept.delete(NEW);
    else kept.set(replaces ?? NEW, now());
    onClose();
  }

  function load(next: Draft) {
    setClipId(next.id);
    setReplaces(next.replaces);
    setOrigin(next.origin);
    setKind(next.kind);
    setFile(next.file);
    setYoutubeUrl(next.youtubeUrl);
    setPaste("");
    setTitle(next.title);
    setHistory(next.history);
    setActive(next.history.now.roles[0].id);
    setSelected(null);
    setStem(next.stem);
    setStatus(null);
    setPlaying(false);
    setTesting(false);
    aim.current = null;
    setMarkStart(null);
    setDurationMs(0);
  }

  const head = (
    <header className="editor-head">
      <IconButton label="Back" icon={IconArrowLeft} onClick={back} />
      <h1>{replaces ? "Edit Clip" : openDownloaded ? "Add a downloaded Clip" : "Make a Clip"}</h1>
      {kind !== "pick" && !replaces && (
        <Button
          look="plain"
          onClick={() => {
            const before = now();
            kept.delete(NEW);
            load(blankDraft());
            toast({ text: "Started over", ms: 7000, action: { label: "Undo", run: () => load(before) } });
          }}
        >
          Start over
        </Button>
      )}
    </header>
  );

  if (kind === "pick") {
    return (
      <section className="editor">
        {head}
        <motion.div className="doors" layout transition={spring}>
          {!openDownloaded && <motion.label
            layout
            transition={spring}
            className={`panel drop${over ? " is-over" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              if (e.dataTransfer.files[0]) void openFile(e.dataTransfer.files[0]);
            }}
          >
            <IconUpload className="icon-l" aria-hidden="true" />
            <b>{over ? "Drop it here" : "Choose a video"}</b>
            <span className="muted small">Or drag one in. You can cut it down to 5 minutes or less here.</span>
            <input className="sr-only" type="file" accept="video/*,.json" onChange={(e) => e.target.files?.[0] && void openFile(e.target.files[0])} />
          </motion.label>}
          <motion.label layout transition={spring} className={`panel drop${openDownloaded ? "" : " is-quiet"}`}>
            <IconUpload className="icon-l" aria-hidden="true" />
            <b>Add a downloaded Clip</b>
            <span className="muted small">Open a Clip you downloaded earlier. The video and its script come back together, ready to dub.</span>
            <input className="sr-only" type="file" accept="video/*,.json" onChange={(e) => e.target.files?.[0] && void openFile(e.target.files[0], true)} />
          </motion.label>
          {!openDownloaded && <motion.form
            layout
            transition={spring}
            className="panel door"
            onSubmit={(e) => {
              e.preventDefault();
              if (!parsedLink) return;
              setYoutubeUrl(parsedLink);
              setKind("link");
              setStatus(null);
            }}
          >
            <h2>Paste a YouTube link</h2>
            <label>
              Link
              <input value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="https://youtu.be/…" autoCapitalize="off" autoCorrect="off" inputMode="url" />
            </label>
            <Check ok={Boolean(parsedLink)}>{paste && !parsedLink ? "That isn't a YouTube video link yet" : "A YouTube video link"}</Check>
            {matches.length > 0 && (
              <div className="matches" role="status">
                <b>You've already made {matches.length === 1 ? "a Clip" : `${matches.length} Clips`} from this video</b>
                <ul>
                  {matches.map((m) => (
                    <li key={m.clip.id}>
                      <span className="grow">
                        {m.clip.title}
                        <small className="muted">
                          {clockTime(m.clip.durationMs)}, {count(m.clip.lines.length, "line")}
                        </small>
                      </span>
                      <Button look="plain" onClick={() => load(kept.get(m.clip.id) ?? draftFrom(m, m.clip.id))}>
                        Edit it
                      </Button>
                      {onSubmit && (
                        <ActionButton
                          busyLabel="Sending Clip"
                          onAction={async (report) => {
                            if (!(await onSubmit(m, report))) return false;
                            toast({ text: `“${m.clip.title}” is in the Room`, tone: "good" });
                            window.setTimeout(onClose, 700);
                            return true;
                          }}
                        >
                          Use it
                        </ActionButton>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Button type="submit" icon={IconBrandYoutube} disabled={!parsedLink} look={parsedLink && !matches.length ? "main" : "soft"} block>
              {matches.length ? "Start fresh" : "Use this link"}
            </Button>
            <p className="muted small">We save your script: the trim, Roles and lines. The video stays on YouTube.</p>
            <Fold summary="What a YouTube Clip can't do">
              <p className="muted small">If the video is taken down, the Clip stops working. It plays in YouTube's player, so you can trim the ends but not cut out the middle. There's no original waveform and the Dub can't be saved as a video. The video has to allow embedding.</p>
            </Fold>
          </motion.form>}
        </motion.div>
        {status && (
          <p role="alert" className="error">
            {status}
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="editor">
      {head}
      <div className="editor-grid">
        <div className="editor-stage" ref={stage}>
          <div className="picture-frame" ref={frameRef}>
            {isFile && url && (
              <video
                ref={videoRef}
                src={url}
                playsInline
                preload="auto"
                onClick={() => void (playing ? pause() : play())}
                onSeeked={seeked}
                onPause={(e) => !e.currentTarget.ended && setPlaying(false)}
                onLoadedMetadata={(e) => setLength(Math.round(e.currentTarget.duration * 1000))}
                onError={() => setStatus("This browser can't play that video. Try an MP4.")}
              />
            )}
            {kind === "link" && youtubeUrl && (
              <YouTubeClipPlayer
                ref={ytRef}
                videoId={youtubeUrl.slice("youtube:".length)}
                controls
                onReady={({ durationMs: d, title: ytTitle }) => {
                  setLength(d);
                  setTitle((t) => t || (ytTitle ?? "").slice(0, 120));
                }}
                onError={setStatus}
              />
            )}
          </div>
          {stemUrl && <audio ref={stemRef} src={stemUrl} preload="auto" />}
          <div className="transport" onMouseDown={(e) => (e.target as HTMLElement).closest("button") && e.preventDefault()}>
            <ClockText clock={clock} totalMs={total} />
            <span className="tool-group">
              <IconButton label={isFile ? "Back one frame" : "Back one second"} hint="←" icon={IconPlayerSkipBack} disabled={!total} onClick={() => step(-stepMs)} />
              <IconButton className="is-play" label={playing ? "Pause" : "Play"} hint="Space" icon={playing ? IconPlayerPause : IconPlayerPlay} disabled={!total} onClick={() => void (playing ? pause() : play())} />
              <IconButton label={isFile ? "Forward one frame" : "Forward one second"} hint="→" icon={IconPlayerSkipForward} disabled={!total} onClick={() => step(stepMs)} />
            </span>
            <span className="tool-group">
              <Button look="plain" icon={IconEar} aria-label={testing ? "Stop test" : "Test it"} onClick={() => void (testing ? pause() : play(true))} disabled={!total}>
                {testing ? "Stop test" : "Test it"}
              </Button>
              {isFile && <IconButton label="Full screen" icon={IconAspectRatio} onClick={fullScreen} />}
            </span>
          </div>
        </div>

        <Timeline
          pieces={pieces}
          sourceMs={durationMs}
          lines={shown}
          roles={roles}
          activeRole={activeRole.id}
          footage={footage}
          note={isFile ? undefined : "Plays from YouTube"}
          clock={clock}
          markStart={markStart === null ? null : toSequence(pieces, markStart)}
          selected={selected}
          onSeek={seekTo}
          onSelect={setSelected}
          onRole={setActive}
          onLine={moveLine}
          onPieces={(next, key) => edit(() => ({ pieces: next }), key)}
          onPeek={(ms) => {
            if (ms !== null) {
              if (playing) pause();
              frozen.current ??= clock.now();
              if (isFile) showSource(ms);
              return;
            }
            const at = frozen.current;
            frozen.current = null;
            if (at !== null) seekTo(at);
          }}
          tools={
            <>
              <span className="tool-group">
                <IconButton label="Undo" hint="⌘Z" icon={IconArrowBackUp} disabled={!history.past.length} onClick={() => travel(undo)} />
                <IconButton label="Redo" hint="⇧⌘Z" icon={IconArrowForwardUp} disabled={!history.future.length} onClick={() => travel(redo)} />
              </span>
              <span className="tool-group is-cutting">
                {isFile && <IconButton label="Cut here" hint="C" icon={IconScissors} disabled={!canCut} onClick={cut} />}
                <IconButton label="Trim start to here" hint="Q" icon={TrimStartIcon} disabled={!total} onClick={() => trimHere("start")} />
                <IconButton label="Trim end to here" hint="W" icon={TrimEndIcon} disabled={!total} onClick={() => trimHere("end")} />
                <IconButton label={selected?.kind === "line" ? "Remove this line" : "Remove this piece"} hint="Del" icon={IconTrash} disabled={!selected} onClick={removeSelected} />
              </span>
              <span className="tool-group">
                <button type="button" className={`mark${markStart !== null ? " is-marking" : ""}`} onClick={mark} disabled={!total}>
                  <IconFlag className="icon-s" aria-hidden="true" />
                  {markStart === null ? "Mark line start" : <MarkLength from={markStart} now={sourceNow} />}
                  <kbd>M</kbd>
                </button>
                {markStart !== null && <IconButton label="Never mind" icon={IconX} onClick={() => setMarkStart(null)} />}
              </span>
              <span className="tool-group keys-button">
                <IconButton label="Keyboard shortcuts" icon={IconKeyboard} onClick={() => setKeysOpen(true)} />
              </span>
            </>
          }
        />

        <div className="editor-side">
          <section className="panel stack">
            <label>
              Clip title
              <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="My Clip" />
            </label>
            <h2 className="with-icon">
              <IconUsers className="icon-m" aria-hidden="true" /> Who's speaking?
            </h2>
            <p className="muted small">New lines go to the Role you pick.</p>
            <ul className="role-edit">
              <AnimatePresence initial={false} mode="popLayout">
                {roles.map((r) => (
                  <motion.li key={r.id} layout transition={spring} exit={{ opacity: 0, transition: leaveFast }} className={r.id === active ? "is-active" : undefined}>
                    <button type="button" className="role-pick" aria-pressed={r.id === active} aria-label={`New lines go to ${r.name}`} onClick={() => setActive(r.id)}>
                      <Face name={r.name} src={r.portrait} color={r.color} />
                    </button>
                    <input
                      aria-label="Role name"
                      value={r.name}
                      onFocus={() => setActive(r.id)}
                      onChange={(e) => setRoles((rs) => rs.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)), `role-${r.id}`)}
                    />
                    {kind === "file" && <IconButton label="Use this frame as the portrait" icon={IconCamera} onClick={() => grabPortrait(r.id)} />}
                    {roles.length > 1 && <IconButton label={`Remove ${r.name}`} icon={IconTrash} onClick={() => removeRole(r)} />}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {roles.length < 8 && (
              <Button icon={IconPlus} onClick={addRole}>
                Add a Role
              </Button>
            )}
            <Fold summary="Subtitles and music">
              <label className="file-row">
                Import lines from an SRT or VTT file
                <input type="file" accept=".srt,.vtt" onChange={(e) => e.target.files?.[0] && void importSubs(e.target.files[0])} />
              </label>
              {kind === "file" && (
                <label className="file-row">
                  {stem ? `Music track: ${stem.name}` : "Music-only track, played under the Dub instead of the original sound"}
                  <input type="file" accept="audio/*" onChange={(e) => setStem(e.target.files?.[0] ?? null)} />
                </label>
              )}
            </Fold>
          </section>

          <section className="lines">
            <h2 className="sticky-title lines-title">
              Lines <span className="count">{shown.length}</span>
              <span className="count">{roles.length} {roles.length === 1 ? "Role" : "Roles"}</span>
            </h2>
            {shown.length === 0 && <p className="muted">Play the video and press Mark when someone starts talking, then again when they stop.</p>}
            {lines.length > shown.length && (
              <p className="muted small">
                {lines.length - shown.length} {lines.length - shown.length === 1 ? "line is" : "lines are"} in footage you cut out. Bring the footage back to see {lines.length - shown.length === 1 ? "it" : "them"} again.
              </p>
            )}
            <ul>
              <AnimatePresence initial={false} mode="popLayout">
                {shown.map((l) => {
                  const role = roles.find((r) => r.id === l.roleId);
                  return (
                    <motion.li
                      key={l.id}
                      layout
                      transition={spring}
                      initial={{ opacity: 0, y: -12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 40, transition: leaveFast }}
                      className={`panel line-card${selected?.id === l.id ? " is-selected" : ""}`}
                      style={{ borderLeftColor: role?.color }}
                      onFocusCapture={() => setSelected({ kind: "line", id: l.id })}
                    >
                      <div className="split">
                        <button type="button" className="time-btn" onClick={() => seekTo(l.startMs)} aria-label={`Go to ${seconds(l.startMs)} seconds`}>
                          <IconPlayerPlay className="icon-xs" aria-hidden="true" />
                          {seconds(l.startMs)} to {seconds(l.endMs)} s
                        </button>
                        <IconButton label="Remove line" icon={IconTrash} onClick={() => removeLine(lines.find((x) => x.id === l.id)!)} />
                      </div>
                      <input
                        aria-label="What the line says"
                        value={l.text}
                        placeholder="What do they say?"
                        autoFocus={selected?.id === l.id && !l.text}
                        onChange={(e) => patchLine(l.id, { text: e.target.value }, `text-${l.id}`)}
                      />
                      {roles.length > 1 && (
                        <div className="chips" role="group" aria-label="Role">
                          {roles.map((r) => (
                            <button key={r.id} type="button" className="chip" aria-pressed={r.id === l.roleId} onClick={() => patchLine(l.id, { roleId: r.id })}>
                              {r.id === l.roleId && <motion.span layoutId={`role-${l.id}`} className="chip-pill" transition={spring} />}
                              <span>
                                <i className="dot" style={{ background: r.color }} /> {r.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          </section>
        </div>
      </div>

      <Sheet open={keysOpen} onClose={() => setKeysOpen(false)} title="Keyboard shortcuts">
        <dl className="shortcuts">
          {SHORTCUTS.filter(([key]) => isFile || !["C", "Shift ← →", "↑ ↓"].includes(key)).map(([key, what]) => (
            <div key={key}>
              <dt>
                <kbd>{key}</kbd>
              </dt>
              <dd>{!isFile && key === "← →" ? "Step one second" : what}</dd>
            </div>
          ))}
        </dl>
      </Sheet>
      {status && (
        <p role="alert" className="error">
          {status}
        </p>
      )}
      <div className="dock editor-dock">
        <ul className="checks" aria-label="Before you can save">
          {checks.map((c) => (
            <li key={c.label.split(" (")[0]}>
              <Check ok={c.ok}>{c.label}</Check>
            </li>
          ))}
        </ul>
        <div className="editor-save">
          {onSubmit && isFile && !replaces ? (
            <label className="tick">
              <input type="checkbox" checked={keepCopy} onChange={(e) => setKeepCopy(e.target.checked)} />
              Keep a copy in My Clips
            </label>
          ) : (
            <p className="muted small">{isFile ? "Saves in this browser. Download it afterwards to keep it for good." : "Saves your script. The video stays on YouTube."}</p>
          )}
          <ActionButton disabled={!ready} onAction={finish} busyLabel="Saving Clip">
            {onSubmit ? "Submit to Room" : replaces ? "Save changes" : "Save to My Clips"}
          </ActionButton>
        </div>
      </div>
    </section>
  );
}

function useObjectUrl(blob: Blob | null): string | null {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => {
    if (!url) return;
    // Revoke late, so a quick remount of the same page keeps its video.
    return () => void window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, [url]);
  return url;
}

const tenths = (ms: number) => `${clockTime(Math.floor(ms / 1000) * 1000)}.${Math.floor((ms % 1000) / 100)}`;

/** The time, kept current without redrawing the editor. */
function ClockText({ clock, totalMs }: { clock: EditClock; totalMs: number }) {
  const out = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      if (out.current) out.current.textContent = tenths(clock.now());
      id = clock.playing() ? requestAnimationFrame(tick) : (window.setTimeout(tick, 120) as unknown as number);
    };
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      window.clearTimeout(id);
    };
  }, [clock]);
  return (
    <span className="clock">
      <b ref={out}>0:00.0</b> / {tenths(totalMs)}
    </span>
  );
}

function MarkLength({ from, now }: { from: number; now: () => number }) {
  const [ms, setMs] = useState(0);
  const read = useRef(now);
  read.current = now;
  useEffect(() => {
    const id = window.setInterval(() => setMs(Math.abs(read.current() - from)), 80);
    return () => window.clearInterval(id);
  }, [from]);
  return <>Mark line end ({seconds(ms)} s)</>;
}

/** Tabler has no trim icons, so these two follow its 24 px grid and stroke. */
function TrimStartIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 4v16M16 6h3a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-3M3 12h5M6 9l3 3l-3 3" />
    </svg>
  );
}

function TrimEndIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 4v16M8 6h-3a1 1 0 0 0 -1 1v10a1 1 0 0 0 1 1h3M21 12h-5M18 9l-3 3l3 3" />
    </svg>
  );
}
