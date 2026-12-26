"use client";

import { use, useEffect, useRef, useState } from "react";
import { useRoom } from "@/lib/useRoom";
import { currentLine, linesFor } from "@/game/room";
import { measureMicDelay, openMic, startRecording, uploadTake, type Recorder } from "@/lib/audio";
import { levelFromAnalyser, loadClipAudio, peaksForRange, writeLevelAt } from "@/lib/waveform";
import { Waveform } from "@/components/Waveform";
import { ClipEditor } from "@/components/ClipEditor";
import type { Clip, Line, Room } from "@/game/types";
import { createIndexedDbClipLibrary, publishLibraryClip, type StoredClip } from "@/lib/clipLibrary";
import { hostKeyFor, markHostSeat, storeHostKey, wantsHostSeat } from "@/lib/mediaSession";

export default function PlayerPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const upper = code.toUpperCase();
  const [hello, setHello] = useState<{ type: "join"; code: string; name: string; hostKey?: string } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get("seat") === "host") markHostSeat(upper);
    const hostKey = wantsHostSeat(upper) ? hostKeyFor(upper) : "";
    setHello({ type: "join", code: upper, name: q.get("name") || "Player", ...(hostKey ? { hostKey } : {}) });
  }, [upper]);
  const { room, youId, playerKey, error, send, clearError } = useRoom(hello);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [delayMs, setDelayMs] = useState<number | null>(null);

  if (error && !room) {
    return (
      <Centered>
        <p>{error}</p>
        {/Host hasn't joined|Host key/i.test(error) && (
          <HostKeyForm
            code={upper}
            onSaved={(key) => {
              storeHostKey(upper, key);
              markHostSeat(upper);
              setHello({ type: "join", code: upper, name: hello?.name || "Host", hostKey: key });
            }}
          />
        )}
      </Centered>
    );
  }
  if (!room || !youId) return <Centered>Joining Room {upper}…</Centered>;
  if (room.phase === "closed") {
    return (
      <Centered>
        <p>{room.closed?.leftPlayerName ? `${room.closed.leftPlayerName} left. Room closed.` : "Room closed."}</p>
        <a className="btn" href="/">
          Back to start
        </a>
      </Centered>
    );
  }

  const me = room.players.find((p) => p.id === youId)!;

  return (
    <main>
      <header className="bar">
        <strong>Mute Point</strong>
        <span>
          {me.name} {me.isHost ? "(Host)" : ""}
        </span>
        <span>{upper}</span>
        <button onClick={() => send({ type: "leave", playerId: youId })}>Leave</button>
      </header>
      {typeof window !== "undefined" && !window.isSecureContext && (
        <p className="error">Microphone access on phones needs HTTPS. Open this Room over HTTPS to record.</p>
      )}

      {error && (
        <button onClick={clearError}>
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
            <RecordView
              room={room}
              youId={youId}
              playerKey={playerKey ?? ""}
              send={send}
              stream={stream!}
              delayMs={delayMs}
              setDelayMs={setDelayMs}
            />
          )}
          {(room.phase === "watch" || room.phase === "cheer") && <CheerView room={room} youId={youId} send={send} />}
          {me.isHost && room.phase !== "lobby" && (
            <button onClick={() => send({ type: "cancelDub" })}>Cancel this Dub</button>
          )}
        </>
      )}
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main>{children}</main>;
}

function HostKeyForm({ code, onSaved }: { code: string; onSaved: (key: string) => void }) {
  const [key, setKey] = useState("");
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (key.trim()) onSaved(key.trim());
      }}
    >
      <p>If you are the Host, enter the Host key from the device that created Room {code}.</p>
      <input value={key} onChange={(e) => setKey(e.target.value)} aria-label="Host key" />
      <button>Join as Host</button>
    </form>
  );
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
  const [status, setStatus] = useState("Three beeps will play so we can measure your microphone delay.");
  const [measured, setMeasured] = useState<number | null>(null);
  const ran = useRef(false);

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
    <section className="stack">
      <h2>Microphone check</h2>
      <p>{status}</p>
      {measured !== null && (
        <>
          <label className="row">
            {measured} ms
            <input type="range" min={0} max={600} value={measured} onChange={(e) => setMeasured(Number(e.target.value))} className="grow" />
          </label>
          <button onClick={() => onDone(measured)}>Continue</button>
        </>
      )}
    </section>
  );
}

function LobbyView({ room, youId, send }: { room: Room; youId: string; send: Send }) {
  const me = room.players.find((p) => p.id === youId)!;
  const [clips, setClips] = useState<Clip[]>([]);
  const [mine, setMine] = useState<StoredClip[]>([]);
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  const hostKey = typeof localStorage !== "undefined" ? hostKeyFor(room.code) : "";
  useEffect(() => {
    fetch("/clips/index.json")
      .then((r) => r.json())
      .then((ids: string[]) => Promise.all(ids.map((id) => fetch(`/clips/${id}/clip.json`).then((r) => r.json()))))
      .then(setClips);
    void createIndexedDbClipLibrary()
      .list()
      .then(setMine)
      .catch(() => setMine([]));
  }, []);

  if (!me.isHost) {
    return (
      <section className="stack">
        <h2>Waiting for the Host to pick a Clip</h2>
        <p>Suggest a Clip:</p>
        {clips.map((c) => (
          <button key={c.id} onClick={() => send({ type: "suggestClip", clipId: c.id })}>
            {c.title}
            {c.ageRating === "16+" ? " · 16+" : ""}
            {room.suggestions.some((s) => s.playerId === youId && s.clipId === c.id) ? " (suggested)" : ""}
          </button>
        ))}
      </section>
    );
  }

  if (editing) return <ClipEditor code={room.code} hostKey={hostKey} onCancel={() => setEditing(false)} onReady={(clip) => send({ type: "pickClip", clip })} />;

  return (
    <section className="stack">
      <h2>Pick a Clip</h2>
      <div className="row">
        <button onClick={() => send({ type: "setRecordingMode", mode: "together" })}>
          Together{room.recordingMode === "together" ? " (on)" : ""}
        </button>
        <button onClick={() => send({ type: "setRecordingMode", mode: "inTurns" })}>
          In Turns{room.recordingMode === "inTurns" ? " (on)" : ""}
        </button>
      </div>
      <h3>Starter Set</h3>
      {clips.map((c) => {
        const suggestions = room.suggestions.filter((s) => s.clipId === c.id).length;
        return (
          <button key={c.id} onClick={() => send({ type: "pickClip", clip: c })}>
            {c.title} · {c.roles.length} Roles
            {c.ageRating === "16+" ? " · 16+" : ""}
            {suggestions > 0 ? ` · ${suggestions} suggested` : ""}
          </button>
        );
      })}
      <p className="muted">
        Starter Set Clips come from freely licensed Blender Open Movies. Famous movie and streamer scenes are not included.
        Save those on this device only if you have the right to use them.
      </p>
      {clips[0]?.credits && <p className="muted">{clips.map((c) => c.credits).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" · ")}</p>}
      <h3>My Clips</h3>
      {mine.length === 0 && <p className="muted">No saved Clips on this device yet.</p>}
      {mine.map((entry) => (
        <div key={entry.clip.id} className="row">
          <button
            className="grow"
            disabled={picking === entry.clip.id}
            onClick={async () => {
              setPicking(entry.clip.id);
              try {
                send({ type: "pickClip", clip: await publishLibraryClip(room.code, hostKey, entry) });
              } catch {
                alert("Couldn't load that Clip into the Room.");
              }
              setPicking(null);
            }}
          >
            {picking === entry.clip.id ? "Loading…" : entry.clip.title}
          </button>
          <button
            onClick={async () => {
              await createIndexedDbClipLibrary().remove(entry.clip.id);
              setMine(await createIndexedDbClipLibrary().list());
            }}
          >
            Delete
          </button>
        </div>
      ))}
      <button onClick={() => clips.length && send({ type: "pickClip", clip: clips[Math.floor(Math.random() * clips.length)] })}>
        Random Clip
      </button>
      <button onClick={() => setEditing(true)}>Make a Clip</button>
    </section>
  );
}

function AssignView({ room, youId, send }: { room: Room; youId: string; send: Send }) {
  const me = room.players.find((p) => p.id === youId)!;
  const clip = room.clip!;
  if (!me.isHost) {
    const mine = clip.roles.filter((r) => room.assignments[r.id] === youId);
    return (
      <section className="stack">
        <h2>{clip.title}</h2>
        <p>The Host is assigning Roles.</p>
        <p>Your Roles: {mine.length ? mine.map((r) => r.name).join(", ") : "none yet, you're watching this Round"}</p>
      </section>
    );
  }
  return (
    <section className="stack">
      <h2>Assign Roles for {clip.title}</h2>
      {clip.roles.map((role) => (
        <label key={role.id} className="row">
          <span className="grow">{role.name}</span>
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
      <div className="row">
        <button onClick={() => send({ type: "autoAssign" })}>Auto-assign</button>
        <button onClick={() => send({ type: "startRecording" })}>Start recording</button>
      </div>
    </section>
  );
}

function RecordView({
  room,
  youId,
  playerKey,
  send,
  stream,
  delayMs,
  setDelayMs,
}: {
  room: Room;
  youId: string;
  playerKey: string;
  send: Send;
  stream: MediaStream;
  delayMs: number;
  setDelayMs: (n: number) => void;
}) {
  const clip = room.clip!;
  const videoRef = useRef<HTMLVideoElement>(null);
  const recorder = useRef<Recorder | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const abortTake = useRef(false);
  const saving = useRef(false);
  const stopAt = useRef<number | null>(null);
  const capturing = useRef(false);
  const [mode, setMode] = useState<"listen" | "ready" | "recording" | "saving">("listen");
  const [nowMs, setNowMs] = useState(0);
  const [original, setOriginal] = useState<number[]>([]);
  const [live, setLive] = useState<number[] | null>(null);
  const [recordError, setRecordError] = useState<string | null>(null);

  const mine = linesFor(room, youId);
  const line = currentLine(room, youId);
  const hasTake = line ? Boolean(room.takes[youId]?.[line.id]) : false;
  const lineIndex = line ? mine.findIndex((l) => l.id === line.id) : 0;
  const role = line ? clip.roles.find((r) => r.id === line.roleId) : undefined;

  useEffect(() => {
    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const node = ctx.createAnalyser();
    node.fftSize = 2048;
    source.connect(node);
    audioCtx.current = ctx;
    analyser.current = node;
    void ctx.resume();
    return () => {
      source.disconnect();
      void ctx.close();
    };
  }, [stream]);

  useEffect(() => {
    if (!line) return;
    let gone = false;
    loadClipAudio(clip.videoUrl)
      .then((buffer) => {
        if (!gone) setOriginal(peaksForRange(buffer.getChannelData(0), buffer.sampleRate, line.startMs, line.endMs));
      })
      .catch(() => {
        if (!gone) setOriginal([]);
      });
    return () => {
      gone = true;
    };
  }, [clip.videoUrl, line]);

  useEffect(() => {
    if (!line || hasTake) return;
    void hearLine(line);
    // Auto-play the original when a new Current Line appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line?.id]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let frame = 0;
    const stopIfNeeded = () => {
      if (stopAt.current === null || v.currentTime * 1000 < stopAt.current) return false;
      v.pause();
      const endedAt = stopAt.current;
      stopAt.current = null;
      if (mode === "listen") setMode("ready");
      return true;
    };
    const tick = () => {
      setNowMs(v.currentTime * 1000);
      if (!stopIfNeeded() && capturing.current && analyser.current) {
        const t = line ? (v.currentTime * 1000 - line.startMs) / Math.max(1, line.endMs - line.startMs) : 0;
        const level = levelFromAnalyser(analyser.current);
        setLive((prev) => writeLevelAt(prev ?? Array.from({ length: original.length || 64 }, () => 0), t, level));
      }
      frame = requestAnimationFrame(tick);
    };
    v.addEventListener("timeupdate", stopIfNeeded);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      v.removeEventListener("timeupdate", stopIfNeeded);
    };
  }, [mode, line, delayMs, room.code, youId, original.length]);

  async function hearLine(target: Line) {
    const v = videoRef.current;
    if (!v) return;
    setMode("listen");
    setLive(null);
    v.muted = false;
    v.volume = 1;
    stopAt.current = target.endMs;
    await seekVideo(v, target.startMs);
    try {
      await v.play();
    } catch {
      setMode("ready");
    }
  }

  async function startTake() {
    if (!line) return;
    if (hasTake) send({ type: "redoLine" });
    const v = videoRef.current;
    abortTake.current = false;
    saving.current = false;
    try {
      recorder.current = startRecording(stream);
    } catch {
      setRecordError("Couldn't start recording. Check microphone access and reload.");
      return;
    }
    setRecordError(null);
    capturing.current = true;
    setLive(Array.from({ length: original.length || 64 }, () => 0));
    setMode("recording");
    void audioCtx.current?.resume();
    if (v) {
      v.muted = true;
      v.volume = 0;
      stopAt.current = line.endMs;
      await seekVideo(v, line.startMs);
      await v.play().catch(() => {});
    }
  }

  async function finishTake(_endedAt?: number) {
    if (!line || !recorder.current || saving.current) return;
    saving.current = true;
    capturing.current = false;
    setMode("saving");
    videoRef.current?.pause();
    stopAt.current = null;
    const blob = await recorder.current.stop();
    recorder.current = null;
    setLive(null);
    if (abortTake.current) {
      setMode("ready");
      return;
    }
    try {
      const url = await uploadTake(room.code, youId, line.id, blob, playerKey);
      send({ type: "submitTake", lineId: line.id, url, delayMs });
      setMode("ready");
      if (room.recordingMode === "together" && lineIndex === mine.length - 1) {
        send({ type: "finishRecording" });
      }
    } catch {
      setRecordError("Upload failed. Record the line again.");
      setMode("ready");
    }
  }

  async function redo() {
    videoRef.current?.pause();
    stopAt.current = null;
    capturing.current = false;
    setLive(null);
    if (mode === "recording" && recorder.current) {
      abortTake.current = true;
      const blob = await recorder.current.stop();
      recorder.current = null;
      void blob;
    }
    if (hasTake) send({ type: "redoLine" });
    setMode("ready");
  }

  if (room.done[youId] || (room.recordingMode === "together" && mine.length === 0)) {
    return (
      <section className="stack">
        <h2>{mine.length ? "You're done!" : "You're watching this Round"}</h2>
        <p>Waiting for everyone else…</p>
        <ProgressList room={room} />
      </section>
    );
  }

  if (!line) {
    return (
      <section className="stack">
        <h2>{room.recordingMode === "inTurns" ? "Waiting for your turn…" : "Finishing up…"}</h2>
        <ProgressList room={room} />
      </section>
    );
  }

  const playhead = Math.max(0, Math.min(1, (nowMs - line.startMs) / (line.endMs - line.startMs)));
  const lastLine = lineIndex === mine.length - 1;

  return (
    <section className="stack">
      <video
        ref={videoRef}
        src={clip.videoUrl}
        playsInline
        preload="metadata"
        onLoadedMetadata={() => {
          if (!hasTake) void hearLine(line);
        }}
      />
      <p className="row">
        {role?.portrait && <img src={role.portrait} alt="" width={32} height={32} />}
        <span>
          {role?.name}: {line.text}
        </span>
      </p>
      <Waveform original={original} live={mode === "recording" ? live : null} playhead={mode === "listen" || mode === "recording" ? playhead : 0} />
      <p>
        Line {lineIndex + 1} of {mine.length}
      </p>
      <p>
        {mode === "listen"
          ? "Listen to the original line."
          : mode === "recording"
            ? "Voicing this line. Press Stop when you finish, or hit Redo to start over."
            : hasTake
              ? "Take saved. You cannot hear it until the Dub."
              : "Now voice the line."}
      </p>
      {recordError && <p className="error">{recordError}</p>}
      <div className="row">
        <button onClick={() => hearLine(line)} disabled={mode === "recording" || mode === "saving"}>
          Hear clip again
        </button>
        {mode === "recording" ? (
          <button onClick={() => finishTake()}>Stop</button>
        ) : (
          <button onClick={startTake} disabled={mode === "listen" || mode === "saving"}>
            {mode === "saving" ? "Saving…" : "Record"}
          </button>
        )}
        <button onClick={redo} disabled={mode === "listen" || mode === "saving" || (!hasTake && mode !== "recording")}>
          Redo
        </button>
        {hasTake &&
          (room.recordingMode === "together" && lastLine ? (
            <button onClick={() => send({ type: "finishRecording" })}>Done</button>
          ) : (
            <button onClick={() => send({ type: "nextLine" })}>Next</button>
          ))}
      </div>
      <label className="row">
        Mic delay {delayMs} ms
        <input type="range" min={-200} max={600} value={delayMs} onChange={(e) => setDelayMs(Number(e.target.value))} className="grow" />
      </label>
    </section>
  );
}

function seekVideo(video: HTMLVideoElement, startMs: number) {
  const target = startMs / 1000;
  if (Math.abs(video.currentTime - target) < 0.05) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const done = () => {
      video.removeEventListener("seeked", done);
      resolve();
    };
    video.addEventListener("seeked", done);
    video.currentTime = target;
    window.setTimeout(done, 400);
  });
}

function ProgressList({ room }: { room: Room }) {
  return (
    <ul className="stack">
      {room.players.map((p) => {
        const total = linesFor(room, p.id).length;
        const done = Object.keys(room.takes[p.id] ?? {}).length;
        return (
          <li key={p.id} className="row">
            <span className="grow">{p.name}</span>
            <span>{total === 0 ? "watching" : room.done[p.id] ? "done" : `${done}/${total}`}</span>
          </li>
        );
      })}
    </ul>
  );
}

function CheerView({ room, youId, send }: { room: Room; youId: string; send: Send }) {
  const cheered = room.cheers[youId];
  return (
    <section className="stack">
      <h2>{room.phase === "watch" ? "Watch the Host Screen" : "Cheer one other Player"}</h2>
      {room.players
        .filter((p) => p.id !== youId)
        .map((p) => (
          <button key={p.id} disabled={Boolean(cheered)} onClick={() => send({ type: "cheer", targetId: p.id })}>
            Cheer {p.name}
            {cheered === p.id ? " (sent)" : ""}
          </button>
        ))}
    </section>
  );
}
