"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import { useRoom } from "@/lib/useRoom";
import { allTakes } from "@/game/room";
import type { Clip, Room } from "@/game/types";
import { renderDub } from "@/lib/renderDub";
import { hostKeyFor, storeHostKey } from "@/lib/mediaSession";


export default function HostScreen({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const upper = code.toUpperCase();
  const [params_, setParams] = useState<{ name: string; hostKey: string } | null>(null);
  const [needKey, setNeedKey] = useState(false);
  const [typedKey, setTypedKey] = useState("");
  useEffect(() => {
    const stored = hostKeyFor(upper);
    setParams({
      name: new URLSearchParams(location.search).get("name") || "Host",
      hostKey: stored,
    });
    setNeedKey(!stored);
  }, [upper]);
  const name = params_?.name ?? "Host";
  const hostKey = params_?.hostKey ?? "";
  const hello = useMemo(
    () => (params_ && hostKey ? { type: "hostScreen" as const, code: upper, name, hostKey } : null),
    [upper, name, params_, hostKey],
  );
  const { room, error, send } = useRoom(hello);
  const [clips, setClips] = useState<Clip[]>([]);
  const [replaying, setReplaying] = useState(false);

  useEffect(() => {
    fetch("/clips/index.json")
      .then((r) => r.json())
      .then((ids: string[]) => Promise.all(ids.map((id) => fetch(`/clips/${id}/clip.json`).then((r) => r.json()))))
      .then(setClips);
  }, []);

  if (needKey) {
    return (
      <Centered>
        <p>Enter this Room's Host key to open the Host Screen.</p>
        <input value={typedKey} onChange={(e) => setTypedKey(e.target.value)} aria-label="Host key" />
        <button
          onClick={() => {
            storeHostKey(upper, typedKey.trim());
            setParams({ name, hostKey: typedKey.trim() });
            setNeedKey(false);
          }}
        >
          Open Host Screen
        </button>
      </Centered>
    );
  }
  if (error && !room) return <Centered>{error}</Centered>;
  if (!room) return <Centered>Opening Room…</Centered>;
  if (room.phase === "closed") {
    return (
      <Centered>
        <p>{room.closed?.leftPlayerName ? `${room.closed.leftPlayerName} left. Room closed.` : "The Host Screen closed. Room closed."}</p>
        <button
          onClick={async () => {
            const res = await fetch("/api/rooms", { method: "POST" });
            const next = await res.json();
            storeHostKey(next.code, next.hostKey);
            location.href = `/screen/${next.code}?name=${encodeURIComponent(name)}`;
          }}
        >
          Open a new Room
        </button>
        <a className="btn" href="/">
          Back to start
        </a>
      </Centered>
    );
  }

  return (
    <main>
      <header className="bar">
        <h1>Mute Point</h1>
        <div>
          <div>Room Code</div>
          <strong>{room.code}</strong>
        </div>
      </header>
      {room.phase === "lobby" && <Lobby room={room} clips={clips} code={upper} hostName={name} />}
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
        <button onClick={() => setReplaying(true)}>Replay the last Dub ({room.lastDub.clip.title})</button>
      )}
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main>{children}</main>;
}

function Lobby({ room, clips, code, hostName }: { room: Room; clips: Clip[]; code: string; hostName: string }) {
  const joinUrl = typeof location !== "undefined" ? `${location.origin}/play/${code}` : "";
  const hostJoined = room.players.some((p) => p.isHost);
  return (
    <div className="stack">
      <p>Join at {joinUrl.replace(/^https?:\/\//, "")}</p>
      <p>
        Room Code: <strong>{code}</strong>
      </p>
      <a
        className="btn"
        target="_blank"
        href={`/play/${code}?name=${encodeURIComponent(hostName)}&seat=host`}
      >
        Play on this device
      </a>
      <details>
        <summary>Host key for another device</summary>
        <p>{typeof localStorage !== "undefined" ? hostKeyFor(code) : ""}</p>
      </details>
      <p>
        {hostJoined
          ? room.players.length < 2
            ? "Waiting for Players to join…"
            : `${room.players.length} Players in the Room`
          : "Host, open Play on your phone or this computer to take your seat."}
      </p>
      <h2>Starter Set</h2>
      <ul className="stack">
        {clips.map((c) => {
          const suggested = room.suggestions.filter((s) => s.clipId === c.id).length;
          return (
            <li key={c.id}>
              {c.title} · {c.roles.length} Roles · {Math.round(c.durationMs / 1000)} s
              {c.ageRating === "16+" ? " · 16+" : ""}
              {suggested > 0 ? ` · ${suggested} suggested` : ""}
              {c.credits ? <div className="muted">{c.credits}</div> : null}
            </li>
          );
        })}
      </ul>
      <p className="muted">
        Starter Set Clips are freely licensed Blender Open Movies. Bring your own video in the Clip editor if you have the
        right to use it.
      </p>
      <p>Recording Mode: {room.recordingMode === "together" ? "Together" : "In Turns"}</p>
      <ul className="stack">
        {room.players.map((p) => (
          <li key={p.id}>
            {p.name} {p.isHost ? "(Host)" : ""} {p.cheers > 0 ? `· ${p.cheers} Cheers` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Assign({ room }: { room: Room }) {
  const clip = room.clip!;
  return (
    <div className="stack">
      <video src={clip.videoUrl} controls muted preload="metadata" />
      <h2>{clip.title}</h2>
      {clip.credits && <p className="muted">{clip.credits}</p>}
      <p>The Host is assigning Roles…</p>
      <ul className="stack">
        {clip.roles.map((role) => {
          const holder = room.players.find((p) => p.id === room.assignments[role.id]);
          return (
            <li key={role.id} className="row">
              {role.portrait && <img src={role.portrait} alt="" width={32} height={32} />}
              <span className="grow">{role.name}</span>
              <span>{holder ? holder.name : "Original audio"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Progress({ room }: { room: Room }) {
  return (
    <section className="stack">
      <h2>Voicing lines</h2>
      {room.players.map((p) => {
        const total = room.clip!.lines.filter((l) => room.assignments[l.roleId] === p.id).length;
        const done = Object.keys(room.takes[p.id] ?? {}).length;
        return (
          <p key={p.id} className="row">
            <span className="grow">{p.name}</span>
            <span>{total === 0 ? "Watching" : room.done[p.id] ? "Done" : `${done}/${total}`}</span>
          </p>
        );
      })}
    </section>
  );
}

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
  const [ended, setEnded] = useState(false);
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
      setCheerPops((pops) => [...pops, { id, text: `${a} cheered ${b}` }]);
      setTimeout(() => setCheerPops((pops) => pops.filter((x) => x.id !== id)), 2500);
    }
    lastCheers.current = cheers;
  }, [cheers, players]);

  function play() {
    const video = videoRef.current!;
    const audios = dub.takes
      .filter((t) => t.url)
      .map((t) => {
        const line = clip.lines.find((l) => l.id === t.lineId)!;
        const audio = new Audio(t.url);
        audio.preload = "auto";
        return { audio, at: Math.max(0, line.startMs - t.delayMs), played: false };
      });
    const assigned = clip.lines.filter((l) => assignments[l.roleId] != null);
    video.currentTime = 0;
    video.muted = stem !== null;
    const tick = () => {
      const ms = video.currentTime * 1000;
      const inLine = assigned.some((l) => ms >= l.startMs && ms <= l.endMs + 150);
      video.volume = clip.backing.kind === "duck" && inLine ? 0 : 1;
      for (const a of audios) {
        if (!a.played && ms >= a.at) {
          a.played = true;
          void a.audio.play().catch(() => {});
        }
      }
      if (!video.ended) requestAnimationFrame(tick);
    };
    video.onended = () => {
      audios.forEach((a) => a.audio.pause());
      stemRef.current?.pause();
      setEnded(true);
      onEnded();
    };
    void video.play().then(() => {
      setStarted(true);
      if (stemRef.current) {
        stemRef.current.currentTime = 0;
        void stemRef.current.play().catch(() => {});
      }
      requestAnimationFrame(tick);
    }).catch(() => setStarted(false));
  }

  useEffect(() => {
    if (!started && videoRef.current) play();
    // Autoplay the Dub when the watch phase opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [downloading, setDownloading] = useState(false);

  async function download() {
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
    <section className="stack">
      <video ref={videoRef} src={clip.videoUrl} playsInline crossOrigin="use-credentials" preload="auto" />
      {stem && <audio ref={stemRef} src={stem} preload="auto" />}
      {!started && <button onClick={play}>Play the Dub</button>}
      {cheering && <p>Cheer your favourite.</p>}
      {clip.credits && <p className="muted">{clip.credits}</p>}
      {(ended || !live) && started && (
        <button onClick={() => void download()} disabled={downloading}>
          {downloading ? "Recording the download…" : "Download this Dub"}
        </button>
      )}
      {!live && <button onClick={onEnded}>Back to the lobby</button>}
      {cheerPops.map((c) => (
        <p key={c.id}>{c.text}</p>
      ))}
    </section>
  );
}
