"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import { useRoom } from "@/lib/useRoom";
import { allTakes } from "@/game/room";
import type { Clip, Room } from "@/game/types";
import { renderDub } from "@/lib/renderDub";

export default function HostScreen({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const upper = code.toUpperCase();
  // Read the URL once, so the socket opens with a single stable hello message.
  const [params_, setParams] = useState<{ name: string; hostKey: string | null } | null>(null);
  useEffect(() => {
    setParams({
      name: new URLSearchParams(location.search).get("name") || "Host",
      hostKey: sessionStorage.getItem(`hostKey:${upper}`),
    });
  }, [upper]);
  const name = params_?.name ?? "Host";
  const hostKey = params_?.hostKey ?? null;
  const hello = useMemo(() => (params_ ? { type: "hostScreen" as const, code: upper, name } : null), [upper, name, params_]);
  const { room, error, send } = useRoom(hello);
  const [clips, setClips] = useState<Clip[]>([]);
  const [replaying, setReplaying] = useState(false);

  useEffect(() => {
    fetch("/clips/index.json")
      .then((r) => r.json())
      .then((ids: string[]) => Promise.all(ids.map((id) => fetch(`/clips/${id}/clip.json`).then((r) => r.json()))))
      .then(setClips);
  }, []);

  if (error && !room) return <Centered>{error}</Centered>;
  if (!room) return <Centered>Opening Room…</Centered>;
  if (room.phase === "closed") {
    return (
      <Centered>
        <p className="text-3xl font-bold">
          {room.closed?.leftPlayerName ? `${room.closed.leftPlayerName} left. Room closed.` : "The Host Screen closed. Room closed."}
        </p>
        <a className="btn btn-primary mt-6" href="/">
          Back to start
        </a>
      </Centered>
    );
  }

  return (
    <main className="flex min-h-screen flex-col p-6">
      <TopBar room={room} />
      {room.phase === "lobby" && <Lobby room={room} clips={clips} code={upper} hostName={name} hostKey={hostKey} />}
      {room.phase === "assign" && <Assign room={room} />}
      {room.phase === "record" && <Progress room={room} />}
      {(room.phase === "watch" || room.phase === "cheer") && room.clip && (
        <DubStage
          dub={{ clip: room.clip, assignments: room.assignments, takes: allTakes(room) }}
          live
          cheering={room.phase === "cheer"}
          players={room.players}
          cheers={room.cheers}
          onEnded={() => send({ type: "dubEnded" })}
        />
      )}
      {room.phase === "lobby" && room.lastDub && replaying && (
        <DubStage dub={room.lastDub} live={false} cheering={false} players={room.players} cheers={{}} onEnded={() => setReplaying(false)} />
      )}
      {room.phase === "lobby" && room.lastDub && !replaying && (
        <button className="btn self-center" onClick={() => setReplaying(true)}>
          ▶ Replay the last Dub ({room.lastDub.clip.title})
        </button>
      )}
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center text-xl">{children}</main>;
}

function TopBar({ room }: { room: Room }) {
  return (
    <header className="mb-6 flex items-center justify-between">
      <h1 className="text-2xl font-black">
        Mute <span className="text-[var(--accent)]">Point</span>
      </h1>
      <div className="flex items-center gap-4">
        <div className="flex gap-2">
          {room.players.map((p) => (
            <span key={p.id} className="panel px-3 py-1 text-sm">
              {p.name} {p.isHost && "★"} {p.cheers > 0 && <span className="text-[var(--accent)]">👍{p.cheers}</span>}
            </span>
          ))}
        </div>
        <div className="text-right">
          <div className="text-xs text-[var(--muted)]">Room Code</div>
          <div className="text-3xl font-black tracking-[0.3em]">{room.code}</div>
        </div>
      </div>
    </header>
  );
}

function Lobby({ room, clips, code, hostName, hostKey }: { room: Room; clips: Clip[]; code: string; hostName: string; hostKey: string | null }) {
  const joinUrl = typeof location !== "undefined" ? `${location.origin}/play/${code}` : "";
  return (
    <div className="grid flex-1 gap-6 md:grid-cols-[1fr_1.4fr]">
      <section className="panel flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-[var(--muted)]">Join at</p>
        <p className="text-xl font-bold">{joinUrl.replace(/^https?:\/\//, "")}</p>
        <p className="text-7xl font-black tracking-[0.3em] text-[var(--accent)]">{code}</p>
        <a
          className="btn mt-4"
          target="_blank"
          href={`/play/${code}?name=${encodeURIComponent(hostName)}&hostKey=${hostKey ?? ""}`}
        >
          Play on this device
        </a>
        <p className="text-sm text-[var(--muted)]">
          {room.players.length < 2 ? "Waiting for Players to join…" : `${room.players.length} Players in the Room`}
        </p>
      </section>
      <section className="panel p-6">
        <h2 className="mb-3 text-xl font-bold">Starter Set</h2>
        <ul className="flex flex-col gap-2">
          {clips.map((c) => {
            const suggested = room.suggestions.filter((s) => s.clipId === c.id).length;
            return (
              <li key={c.id} className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-3">
                <span>
                  <span className="font-bold">{c.title}</span>{" "}
                  <span className="text-sm text-[var(--muted)]">
                    {c.roles.length} Roles · {Math.round(c.durationMs / 1000)} s
                  </span>
                </span>
                {suggested > 0 && <span className="text-sm text-[var(--accent)]">{suggested} suggested</span>}
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-sm text-[var(--muted)]">
          The Host picks the Clip from their own device. Mode: {room.recordingMode === "together" ? "Together" : "In Turns"}.
        </p>
      </section>
    </div>
  );
}

function Assign({ room }: { room: Room }) {
  const clip = room.clip!;
  return (
    <div className="grid flex-1 gap-6 md:grid-cols-2">
      <video className="w-full rounded-xl" src={clip.videoUrl} controls muted />
      <section className="panel p-6">
        <h2 className="text-xl font-bold">{clip.title}</h2>
        <p className="mb-4 text-sm text-[var(--muted)]">The Host is assigning Roles…</p>
        <ul className="flex flex-col gap-2">
          {clip.roles.map((role) => {
            const holder = room.players.find((p) => p.id === room.assignments[role.id]);
            return (
              <li key={role.id} className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-3">
                <span className="font-bold" style={{ color: role.color }}>
                  {role.name}
                </span>
                <span>{holder ? holder.name : <em className="text-[var(--muted)]">Original audio</em>}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Progress({ room }: { room: Room }) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-6">
      <h2 className="text-3xl font-bold">Recording…</h2>
      <div className="grid w-full max-w-3xl gap-3 md:grid-cols-2">
        {room.players.map((p) => {
          const total = room.clip!.lines.filter((l) => room.assignments[l.roleId] === p.id).length;
          const done = Object.keys(room.takes[p.id] ?? {}).length;
          return (
            <div key={p.id} className="panel p-4">
              <div className="flex justify-between">
                <span className="font-bold">{p.name}</span>
                <span className="text-[var(--muted)]">{total === 0 ? "Watching" : room.done[p.id] ? "Done" : `${done}/${total}`}</span>
              </div>
              {total > 0 && (
                <div className="mt-2 h-2 rounded bg-white/10">
                  <div className="h-2 rounded bg-[var(--accent)]" style={{ width: `${(done / total) * 100}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Plays the Clip with Takes in place of assigned lines, ducking the original under them. */
type Dub = NonNullable<Room["lastDub"]>;

function DubStage({
  dub,
  live,
  cheering,
  players,
  cheers,
  onEnded,
}: {
  dub: Dub;
  live: boolean;
  cheering: boolean;
  players: Room["players"];
  cheers: Room["cheers"];
  onEnded: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stemRef = useRef<HTMLAudioElement>(null);
  const [started, setStarted] = useState(false);
  const [cheerPops, setCheerPops] = useState<{ id: number; text: string }[]>([]);
  const lastCheers = useRef(cheers);
  const { clip, assignments } = dub;
  const stem = clip.backing.kind === "stem" ? clip.backing.url : null;

  useEffect(() => {
    const before = lastCheers.current;
    for (const [from, to] of Object.entries(cheers)) {
      if (before[from]) continue;
      const a = players.find((p) => p.id === from)?.name;
      const b = players.find((p) => p.id === to)?.name;
      const id = Date.now() + Math.random();
      setCheerPops((pops) => [...pops, { id, text: `${a} 👍 ${b}` }]);
      setTimeout(() => setCheerPops((pops) => pops.filter((x) => x.id !== id)), 2500);
    }
    lastCheers.current = cheers;
  }, [cheers, players]);

  function play() {
    const video = videoRef.current!;
    const audios = dub.takes.map((t) => {
      const line = clip.lines.find((l) => l.id === t.lineId)!;
      const audio = new Audio(t.url);
      audio.preload = "auto";
      return { audio, at: Math.max(0, line.startMs - t.delayMs), played: false };
    });
    const assigned = clip.lines.filter((l) => assignments[l.roleId] != null);
    setStarted(true);
    video.currentTime = 0;
    // A stem replaces the Clip's own sound; otherwise the original plays, muted under assigned lines.
    video.muted = stem !== null;
    video.play();
    if (stemRef.current) {
      stemRef.current.currentTime = 0;
      stemRef.current.play().catch(() => {});
    }
    const tick = () => {
      const ms = video.currentTime * 1000;
      const inLine = assigned.some((l) => ms >= l.startMs && ms <= l.endMs + 150);
      video.volume = clip.backing.kind === "duck" && inLine ? 0 : 1;
      for (const a of audios) {
        if (!a.played && ms >= a.at) {
          a.played = true;
          a.audio.play().catch(() => {});
        }
      }
      if (!video.ended) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    video.onended = () => {
      audios.forEach((a) => a.audio.pause());
      stemRef.current?.pause();
      onEnded();
    };
  }

  const [downloading, setDownloading] = useState(false);

  async function download() {
    // Render the Dub offline (video frames plus mixed audio), then record it in real time.
    setDownloading(true);
    try {
      const blob = await renderDub(dub);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${clip.title} - Mute Point Dub.${blob.type.includes("mp4") ? "mp4" : "webm"}`;
      a.click();
    } catch {
      alert("Couldn't make the download. Try replaying the Dub first.");
    }
    setDownloading(false);
  }

  return (
    <section className="relative flex flex-1 flex-col items-center justify-center gap-4">
      <video ref={videoRef} src={clip.videoUrl} className="max-h-[70vh] w-full rounded-xl bg-black" playsInline crossOrigin="anonymous" />
      {stem && <audio ref={stemRef} src={stem} preload="auto" />}
      {!started && (
        <button className="btn btn-primary text-xl" onClick={play}>
          ▶ Play the Dub
        </button>
      )}
      {cheering && <p className="text-2xl font-bold">Cheer your favourite! 👍</p>}
      {!live && started && (
        <button className="btn" onClick={download} disabled={downloading}>
          {downloading ? "Recording the download…" : "Download this Dub"}
        </button>
      )}
      {!live && (
        <button className="btn" onClick={onEnded}>
          Back to the lobby
        </button>
      )}
      {live && cheering && <p className="text-sm text-[var(--muted)]">Replay the Dub from the lobby to download it.</p>}
      <div className="pointer-events-none absolute right-4 top-4 flex flex-col gap-2">
        {cheerPops.map((c) => (
          <span key={c.id} className="panel px-4 py-2 text-lg font-bold">
            {c.text}
          </span>
        ))}
      </div>
    </section>
  );
}
