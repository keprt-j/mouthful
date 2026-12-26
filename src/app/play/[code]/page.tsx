"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import { useRoom } from "@/lib/useRoom";
import { currentLine, linesFor } from "@/game/room";
import { measureMicDelay, openMic, startRecording, uploadTake, type Recorder } from "@/lib/audio";
import { cuesToClipParts, parseSubtitles } from "@/game/subtitles";
import type { Clip, Room } from "@/game/types";

export default function PlayerPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const upper = code.toUpperCase();
  const [hello, setHello] = useState<{ type: "join"; code: string; name: string; hostKey?: string } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const hostKey = q.get("hostKey");
    setHello({ type: "join", code: upper, name: q.get("name") || "Player", ...(hostKey ? { hostKey } : {}) });
  }, [upper]);
  const { room, youId, error, send, clearError } = useRoom(hello);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [delayMs, setDelayMs] = useState<number | null>(null);

  if (error && !room) return <Centered>{error}</Centered>;
  if (!room || !youId) return <Centered>Joining Room {upper}…</Centered>;
  if (room.phase === "closed") {
    return (
      <Centered>
        <p className="text-2xl font-bold">
          {room.closed?.leftPlayerName ? `${room.closed.leftPlayerName} left. Room closed.` : "Room closed."}
        </p>
        <a className="btn btn-primary mt-6" href="/">
          Back to start
        </a>
      </Centered>
    );
  }

  const me = room.players.find((p) => p.id === youId)!;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-4 p-4">
      <header className="flex items-center justify-between">
        <span className="font-black">
          Mute <span className="text-[var(--accent)]">Point</span>
        </span>
        <span className="text-sm text-[var(--muted)]">
          {me.name} {me.isHost && "★ Host"} · {upper}
        </span>
      </header>

      {error && (
        <button className="panel px-4 py-2 text-left text-red-300" onClick={clearError}>
          {error} (tap to dismiss)
        </button>
      )}

      {delayMs === null ? (
        <MicCheck stream={stream} setStream={setStream} onDone={setDelayMs} />
      ) : (
        <>
          {room.phase === "lobby" && <LobbyView room={room} youId={youId} send={send} />}
          {room.phase === "assign" && <AssignView room={room} youId={youId} send={send} />}
          {room.phase === "record" && (
            <RecordView room={room} youId={youId} send={send} stream={stream!} delayMs={delayMs} setDelayMs={setDelayMs} />
          )}
          {(room.phase === "watch" || room.phase === "cheer") && <CheerView room={room} youId={youId} send={send} />}
          {me.isHost && room.phase !== "lobby" && (
            <button className="btn btn-danger" onClick={() => send({ type: "cancelDub" })}>
              Cancel this Dub
            </button>
          )}
        </>
      )}
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">{children}</main>;
}

type Send = (a: Parameters<ReturnType<typeof useRoom>["send"]>[0]) => void;

function MicCheck({
  stream,
  setStream,
  onDone,
}: {
  stream: MediaStream | null;
  setStream: (s: MediaStream) => void;
  onDone: (ms: number) => void;
}) {
  const [status, setStatus] = useState("Turn your volume up. Three beeps will play so we can measure your microphone delay.");
  const [measured, setMeasured] = useState<number | null>(null);
  const ran = useRef(false);

  // The beep test runs automatically once the Player view opens.
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    (async () => {
      try {
        const mic = stream ?? (await openMic());
        setStream(mic);
        const ms = await measureMicDelay(mic);
        setMeasured(ms);
        setStatus(`Your microphone delay is about ${ms} ms. Adjust it if lines land late or early.`);
      } catch {
        setStatus("Couldn't use the microphone. Allow mic access, then reload this page.");
      }
    })();
  }, [stream, setStream]);

  return (
    <section className="panel flex flex-col gap-4 p-6 text-center">
      <h2 className="text-xl font-bold">Microphone check</h2>
      <p className="text-[var(--muted)]">{status}</p>
      {measured !== null && (
        <>
          <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
            {measured} ms
            <input type="range" min={0} max={600} value={measured} onChange={(e) => setMeasured(Number(e.target.value))} className="flex-1" />
          </label>
          <button className="btn btn-primary" onClick={() => onDone(measured)}>
            Continue
          </button>
        </>
      )}
    </section>
  );
}

function LobbyView({ room, youId, send }: { room: Room; youId: string; send: Send }) {
  const me = room.players.find((p) => p.id === youId)!;
  const [clips, setClips] = useState<Clip[]>([]);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    fetch("/clips/index.json")
      .then((r) => r.json())
      .then((ids: string[]) => Promise.all(ids.map((id) => fetch(`/clips/${id}/clip.json`).then((r) => r.json()))))
      .then(setClips);
  }, []);

  if (!me.isHost) {
    return (
      <section className="panel flex flex-col gap-3 p-5">
        <h2 className="text-lg font-bold">Waiting for the Host to pick a Clip</h2>
        {room.lastDubClipId && <p className="text-sm text-[var(--muted)]">Last Round&apos;s Cheers are on the Host Screen.</p>}
        <p className="text-sm text-[var(--muted)]">Suggest a Clip:</p>
        {clips.map((c) => (
          <button key={c.id} className="btn justify-between" onClick={() => send({ type: "suggestClip", clipId: c.id })}>
            {c.title}
            {room.suggestions.some((s) => s.playerId === youId && s.clipId === c.id) && <span>✓</span>}
          </button>
        ))}
      </section>
    );
  }

  if (editing) return <ClipEditor code={room.code} onCancel={() => setEditing(false)} onReady={(clip) => send({ type: "pickClip", clip })} />;

  return (
    <section className="panel flex flex-col gap-3 p-5">
      <h2 className="text-lg font-bold">Pick a Clip</h2>
      <div className="flex gap-2">
        <button
          className={`btn flex-1 ${room.recordingMode === "together" ? "btn-primary" : ""}`}
          onClick={() => send({ type: "setRecordingMode", mode: "together" })}
        >
          Together
        </button>
        <button
          className={`btn flex-1 ${room.recordingMode === "inTurns" ? "btn-primary" : ""}`}
          onClick={() => send({ type: "setRecordingMode", mode: "inTurns" })}
        >
          In Turns
        </button>
      </div>
      {clips.map((c) => {
        const suggestions = room.suggestions.filter((s) => s.clipId === c.id).length;
        return (
          <button key={c.id} className="btn justify-between" onClick={() => send({ type: "pickClip", clip: c })}>
            <span>{c.title}</span>
            <span className="text-sm text-[var(--muted)]">
              {suggestions > 0 && `${suggestions} suggested · `}
              {c.roles.length} Roles
            </span>
          </button>
        );
      })}
      <button className="btn" onClick={() => clips.length && send({ type: "pickClip", clip: clips[Math.floor(Math.random() * clips.length)] })}>
        🎲 Random Clip
      </button>
      <button className="btn" onClick={() => setEditing(true)}>
        Use my own video…
      </button>
    </section>
  );
}

function AssignView({ room, youId, send }: { room: Room; youId: string; send: Send }) {
  const me = room.players.find((p) => p.id === youId)!;
  const clip = room.clip!;
  if (!me.isHost) {
    const mine = clip.roles.filter((r) => room.assignments[r.id] === youId);
    return (
      <section className="panel p-5">
        <h2 className="text-lg font-bold">{clip.title}</h2>
        <p className="text-[var(--muted)]">The Host is assigning Roles.</p>
        <p className="mt-3">
          Your Roles: {mine.length ? mine.map((r) => r.name).join(", ") : "none yet, you're watching this Round"}
        </p>
      </section>
    );
  }
  return (
    <section className="panel flex flex-col gap-3 p-5">
      <h2 className="text-lg font-bold">Assign Roles for {clip.title}</h2>
      {clip.roles.map((role) => (
        <label key={role.id} className="flex items-center justify-between gap-3">
          <span className="font-bold" style={{ color: role.color }}>
            {role.name}
          </span>
          <select
            value={room.assignments[role.id] ?? ""}
            onChange={(e) => send({ type: "assignRole", roleId: role.id, playerId: e.target.value || null })}
          >
            <option value="">Original audio</option>
            {room.players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      ))}
      <div className="mt-2 flex gap-2">
        <button className="btn" onClick={() => send({ type: "autoAssign" })}>
          Auto-assign
        </button>
        <button className="btn btn-primary flex-1" onClick={() => send({ type: "startRecording" })}>
          Start recording
        </button>
      </div>
    </section>
  );
}

function RecordView({
  room,
  youId,
  send,
  stream,
  delayMs,
  setDelayMs,
}: {
  room: Room;
  youId: string;
  send: Send;
  stream: MediaStream;
  delayMs: number;
  setDelayMs: (n: number) => void;
}) {
  const clip = room.clip!;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [guide, setGuide] = useState(false);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [recordError, setRecordError] = useState<string | null>(null);
  const recorder = useRef<Recorder | null>(null);

  const mine = linesFor(room, youId);
  const line = currentLine(room, youId);
  const hasTake = line ? Boolean(room.takes[youId]?.[line.id]) : false;
  const recordedCount = mine.filter((l) => room.takes[youId]?.[l.id]).length;
  const role = line ? clip.roles.find((r) => r.id === line.roleId) : undefined;

  // Keep the video's sound muted under any assigned line unless the guide is on.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const id = setInterval(() => {
      const ms = v.currentTime * 1000;
      setNowMs(ms);
      // Mute only this Player's own lines; other Roles keep playing so they can react to them.
      const myIds = new Set(mine.map((l) => l.id));
      const inOwnLine = clip.lines.some((l) => myIds.has(l.id) && ms >= l.startMs && ms <= l.endMs);
      v.volume = inOwnLine && !guide ? 0 : guide ? 0.25 : 1;
    }, 50);
    return () => clearInterval(id);
  }, [clip, mine, guide]);

  function seekToLine() {
    const v = videoRef.current;
    if (v && line) {
      v.currentTime = Math.max(0, line.startMs - 1000) / 1000;
      v.play().catch(() => {});
    }
  }

  async function toggleRecord() {
    if (!line) return;
    if (!recording) {
      try {
        recorder.current = startRecording(stream);
      } catch {
        setRecordError("Couldn't start recording. Check microphone access and reload.");
        return;
      }
      setRecordError(null);
      seekToLine();
      setRecording(true);
      return;
    }
    setRecording(false);
    setUploading(true);
    videoRef.current?.pause();
    const blob = await recorder.current!.stop();
    try {
      const url = await uploadTake(room.code, youId, line.id, blob);
      send({ type: "submitTake", lineId: line.id, url, delayMs });
    } catch {
      alert("Upload failed. Try recording again.");
    }
    setUploading(false);
  }

  if (room.done[youId] || (room.recordingMode === "together" && mine.length === 0)) {
    return (
      <section className="panel p-5 text-center">
        <h2 className="text-lg font-bold">{mine.length ? "You're done!" : "You're watching this Round"}</h2>
        <p className="mt-2 text-[var(--muted)]">Waiting for everyone else…</p>
        <ProgressList room={room} />
      </section>
    );
  }

  if (!line) {
    return (
      <section className="panel p-5 text-center">
        <h2 className="text-lg font-bold">{room.recordingMode === "inTurns" ? "Waiting for your turn…" : "Finishing up…"}</h2>
        <ProgressList room={room} />
      </section>
    );
  }

  const progress = Math.max(0, Math.min(1, (nowMs - line.startMs) / (line.endMs - line.startMs)));

  return (
    <section className="flex flex-col gap-3">
      <video
        ref={videoRef}
        src={clip.videoUrl}
        className="w-full rounded-xl bg-black"
        playsInline
        loop
        autoPlay
        onLoadedMetadata={(e) => {
          // Start on the Current Line so the Player sees the right moment.
          if (line) e.currentTarget.currentTime = Math.max(0, line.startMs - 1000) / 1000;
        }}
      />
      <div className="panel flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between text-sm text-[var(--muted)]">
          <span style={{ color: role?.color }}>{role?.name}</span>
          <span>
            Line {recordedCount + (hasTake ? 0 : 1)} of {mine.length}
          </span>
        </div>
        <p className="text-2xl font-bold leading-snug">{line.text}</p>
        <div className="h-3 overflow-hidden rounded bg-white/10">
          <div className="h-3 bg-[var(--accent)]" style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={seekToLine}>
            ↺ Replay line
          </button>
          <button className={`btn ${guide ? "btn-primary" : ""}`} onClick={() => setGuide(!guide)}>
            Guide voice {guide ? "on" : "off"}
          </button>
        </div>
        {recordError && <p className="text-sm text-red-300">{recordError}</p>}
        {!hasTake ? (
          <button className={`btn text-xl ${recording ? "btn-danger" : "btn-primary"}`} onClick={toggleRecord} disabled={uploading}>
            {uploading ? "Saving…" : recording ? "■ Stop" : "● Record"}
          </button>
        ) : (
          <div className="flex gap-2">
            <button className="btn flex-1" onClick={() => send({ type: "redoLine" })}>
              Redo
            </button>
            {room.recordingMode === "together" && recordedCount === mine.length ? (
              <button className="btn btn-primary flex-1" onClick={() => send({ type: "finishRecording" })}>
                Done
              </button>
            ) : (
              <button className="btn btn-primary flex-1" onClick={() => send({ type: "nextLine" })}>
                Next line
              </button>
            )}
          </div>
        )}
        <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
          Mic delay {delayMs} ms
          <input type="range" min={-200} max={600} value={delayMs} onChange={(e) => setDelayMs(Number(e.target.value))} className="flex-1" />
        </label>
      </div>
    </section>
  );
}

function ProgressList({ room }: { room: Room }) {
  return (
    <ul className="mt-4 flex flex-col gap-1 text-left">
      {room.players.map((p) => {
        const total = linesFor(room, p.id).length;
        const done = Object.keys(room.takes[p.id] ?? {}).length;
        return (
          <li key={p.id} className="flex justify-between text-sm">
            <span>{p.name}</span>
            <span className="text-[var(--muted)]">{total === 0 ? "watching" : room.done[p.id] ? "done" : `${done}/${total}`}</span>
          </li>
        );
      })}
    </ul>
  );
}

function CheerView({ room, youId, send }: { room: Room; youId: string; send: Send }) {
  const cheered = room.cheers[youId];
  return (
    <section className="panel flex flex-col gap-3 p-5 text-center">
      <h2 className="text-xl font-bold">{room.phase === "watch" ? "Watch the Host Screen!" : "Cheer your favourite!"}</h2>
      <p className="text-sm text-[var(--muted)]">You can Cheer one other Player.</p>
      <div className="grid grid-cols-2 gap-2">
        {room.players
          .filter((p) => p.id !== youId)
          .map((p) => (
            <button
              key={p.id}
              className={`btn ${cheered === p.id ? "btn-primary" : ""}`}
              disabled={Boolean(cheered)}
              onClick={() => send({ type: "cheer", targetId: p.id })}
            >
              👍 {p.name}
            </button>
          ))}
      </div>
    </section>
  );
}

/** Room-only Clip editor: load a video, trim isn't destructive (lines outside are kept), mark lines, assign Roles. */
function ClipEditor({ code, onReady, onCancel }: { code: string; onReady: (clip: Clip) => void; onCancel: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const [title, setTitle] = useState("My Clip");
  const [roles, setRoles] = useState([{ id: "r1", name: "Role 1", color: "#f59e0b" }]);
  const [lines, setLines] = useState<Clip["lines"]>([]);
  const [markStart, setMarkStart] = useState<number | null>(null);
  const [stem, setStem] = useState<File | null>(null);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState<number | null>(null);
  const [portraits, setPortraits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const COLORS = ["#f59e0b", "#38bdf8", "#f472b6", "#a3e635", "#c084fc", "#fb7185", "#2dd4bf", "#facc15"];

  function loadVideo(f: File) {
    setFile(f);
    setUrl(URL.createObjectURL(f));
  }

  async function importSubs(f: File) {
    const { roles: r, lines: l } = cuesToClipParts(parseSubtitles(await f.text()));
    if (r.length) setRoles(r);
    setLines(l);
  }

  function mark() {
    const ms = Math.round((videoRef.current?.currentTime ?? 0) * 1000);
    if (markStart === null) return setMarkStart(ms);
    const startMs = Math.min(markStart, ms);
    const endMs = Math.max(markStart, ms);
    setLines((ls) => [...ls, { id: `l${Date.now()}`, roleId: roles[0].id, startMs, endMs, text: "" }].sort((a, b) => a.startMs - b.startMs));
    setMarkStart(null);
  }

  function grabPortrait(roleId: string) {
    const v = videoRef.current;
    if (!v) return;
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 90;
    canvas.getContext("2d")!.drawImage(v, 0, 0, 160, 90);
    setPortraits((p) => ({ ...p, [roleId]: canvas.toDataURL("image/webp", 0.85) }));
  }

  /** Preview the marked lines: play the video, muting the original under each line. */
  function testPlay() {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = trimStart / 1000;
    v.play();
    const id = setInterval(() => {
      const ms = v.currentTime * 1000;
      const inLine = lines.some((l) => ms >= l.startMs && ms <= l.endMs);
      v.volume = stem ? 0 : inLine ? 0 : 1;
      if (v.paused || (trimEnd !== null && ms >= trimEnd)) {
        v.pause();
        clearInterval(id);
      }
    }, 50);
  }

  async function upload(blob: Blob, name: string): Promise<string> {
    const res = await fetch(`/api/rooms/${code}/media?name=${name}`, { method: "POST", body: blob });
    if (!res.ok) throw new Error("Upload failed");
    return (await res.json()).url;
  }

  async function finish() {
    if (!file || !lines.length) return;
    setBusy(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "mp4";
      const videoUrl = await upload(file, `video-${Date.now()}.${ext}`);
      const backing = stem ? { kind: "stem" as const, url: await upload(stem, `stem-${Date.now()}.${stem.name.split(".").pop()}`) } : { kind: "duck" as const };
      onReady({
        id: `room-${Date.now()}`,
        title,
        durationMs,
        videoUrl,
        backing,
        roles: roles.map((r) => ({ ...r, portrait: portraits[r.id] })),
        lines: lines.filter((l) => l.startMs >= trimStart && (trimEnd === null || l.endMs <= trimEnd)),
        roomOnly: true,
      });
    } catch {
      alert("Upload failed.");
    }
    setBusy(false);
  }

  return (
    <section className="panel flex flex-col gap-3 p-5">
      <h2 className="text-lg font-bold">Clip editor</h2>
      {!url ? (
        <label className="btn">
          Choose a video (up to 5 minutes)
          <input type="file" accept="video/*" hidden onChange={(e) => e.target.files?.[0] && loadVideo(e.target.files[0])} />
        </label>
      ) : (
        <>
          <video
            ref={videoRef}
            src={url}
            controls
            playsInline
            className="w-full rounded-lg bg-black"
            onLoadedMetadata={(e) => {
              const d = Math.round(e.currentTarget.duration * 1000);
              setDurationMs(d);
              if (d > 5 * 60 * 1000) {
                alert("Room-only Clips can be up to 5 minutes.");
                setUrl(null);
              }
            }}
          />
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-[var(--muted)]">Trim</span>
            <button
              className="btn"
              onClick={() => setTrimStart(Math.round((videoRef.current?.currentTime ?? 0) * 1000))}
            >
              Start: {(trimStart / 1000).toFixed(1)} s
            </button>
            <button
              className="btn"
              onClick={() => setTrimEnd(Math.round((videoRef.current?.currentTime ?? 0) * 1000))}
            >
              End: {trimEnd === null ? "end of Clip" : `${(trimEnd / 1000).toFixed(1)} s`}
            </button>
            <span className="text-xs text-[var(--muted)]">Tap at the current playback position. Lines outside the trim are dropped.</span>
          </div>
          <label className="btn">
            Import SRT or VTT subtitles
            <input type="file" accept=".srt,.vtt" hidden onChange={(e) => e.target.files?.[0] && importSubs(e.target.files[0])} />
          </label>
          <div className="flex flex-col gap-2">
            {roles.map((r, i) => (
              <div key={r.id} className="flex gap-2">
                <input
                  className="flex-1"
                  value={r.name}
                  onChange={(e) => setRoles(roles.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                />
                <button className="btn" onClick={() => grabPortrait(r.id)} title="Grab a portrait from the current frame">
                  {portraits[r.id] ? <img src={portraits[r.id]} alt="" className="h-6 w-10 rounded object-cover" /> : "📷"}
                </button>
              </div>
            ))}
            {roles.length < 8 && (
              <button
                className="btn"
                onClick={() => setRoles([...roles, { id: `r${roles.length + 1}`, name: `Role ${roles.length + 1}`, color: COLORS[roles.length] }])}
              >
                + Add Role
              </button>
            )}
          </div>
          <button className={`btn ${markStart !== null ? "btn-primary" : ""}`} onClick={mark}>
            {markStart === null ? "Mark line start" : `Mark line end (started at ${(markStart / 1000).toFixed(1)} s)`}
          </button>
          <ul className="flex max-h-64 flex-col gap-2 overflow-auto">
            {lines.map((l, i) => (
              <li key={l.id} className="flex flex-col gap-1 rounded bg-white/5 p-2 text-sm">
                <div className="flex gap-2">
                  <span className="text-[var(--muted)]">
                    {(l.startMs / 1000).toFixed(1)}–{(l.endMs / 1000).toFixed(1)} s
                  </span>
                  <select
                    value={l.roleId}
                    onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, roleId: e.target.value } : x)))}
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <button className="ml-auto" onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                    ✕
                  </button>
                </div>
                <input
                  value={l.text}
                  placeholder="What the line says"
                  onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
                />
              </li>
            ))}
          </ul>
          <button className="btn" onClick={testPlay} disabled={!lines.length}>
            ▶ Test-play the Clip
          </button>
          <label className="btn">
            {stem ? `Music track: ${stem.name}` : "Optional: upload a music-only track"}
            <input type="file" accept="audio/*" hidden onChange={(e) => setStem(e.target.files?.[0] ?? null)} />
          </label>
          <p className="text-xs text-[var(--muted)]">Without a music track, the original sound is muted under each line.</p>
        </>
      )}
      <div className="flex gap-2">
        <button className="btn" onClick={onCancel}>
          Back
        </button>
        <button className="btn btn-primary flex-1" onClick={finish} disabled={!file || !lines.length || busy}>
          {busy ? "Uploading…" : "Use this Clip"}
        </button>
      </div>
    </section>
  );
}
