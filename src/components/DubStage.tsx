"use client";

import { ArrowDownTrayIcon, ArrowLeftIcon, ArrowPathIcon, HandThumbUpIcon, PlayIcon } from "@heroicons/react/24/solid";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Room } from "@/game/types";
import { lookOf } from "@/lib/accountName";
import { renderDub } from "@/lib/renderDub";
import { isYoutubeClipUrl } from "@/lib/youtubeClip";
import { Avatar } from "./Avatar";
import { ClipPicture, type ClipClock } from "./ClipPicture";
import { Mouth, MOUTH_OPEN_MS } from "./Mouth";
import { Button } from "./ui/Button";
import { Meter, Odometer } from "./ui/bits";
import { useToasts } from "./ui/Toasts";

type Dub = NonNullable<Room["lastDub"]>;

interface Flight {
  id: number;
  to: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The mouth opens, the Dub plays, the mouth closes on the names of whoever voiced it. */
export function DubStage({
  dub,
  live,
  cheering,
  players,
  cheers,
  backLabel = "Back to the lobby",
  onEnded,
}: {
  dub: Dub;
  live: boolean;
  cheering: boolean;
  players: Room["players"];
  cheers: Room["cheers"];
  /** Where leaving a replay goes. */
  backLabel?: string;
  onEnded: () => void;
}) {
  const clockRef = useRef<ClipClock | null>(null);
  const stemRef = useRef<HTMLAudioElement>(null);
  const stopRef = useRef<() => void>(() => {});
  const { toast } = useToasts();
  const { clip, assignments } = dub;
  const link = isYoutubeClipUrl(clip.videoUrl);
  const stem = clip.backing.kind === "stem" ? clip.backing.url : null;
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<"waiting" | "playing" | "ended">("waiting");
  const [needsTap, setNeedsTap] = useState(link);
  const [saving, setSaving] = useState<number | null>(null);

  const cast = players
    .map((p) => ({ p, roles: clip.roles.filter((r) => assignments[r.id] === p.id).map((r) => r.name) }))
    .sort((a, b) => Number(b.roles.length > 0) - Number(a.roles.length > 0));
  const voices = cast.filter((c) => c.roles.length).map((c) => c.p.name);

  async function play(): Promise<boolean> {
    const clock = clockRef.current;
    if (!clock) return false;
    const audios = dub.takes
      .filter((t) => t.url)
      .flatMap((t) => {
        const line = clip.lines.find((l) => l.id === t.lineId);
        if (!line) return [];
        const audio = new Audio(t.url);
        audio.preload = "auto";
        return [{ audio, at: Math.max(0, line.startMs - t.delayMs), played: false }];
      });
    const assigned = clip.lines.filter((l) => assignments[l.roleId] != null);
    await clock.ready();
    clock.setMuted(stem !== null);
    clock.setVolume(1);
    let running = true;
    const tick = () => {
      if (!running) return;
      const ms = clock.getCurrentMs();
      const inLine = assigned.some((l) => ms >= l.startMs && ms <= l.endMs + 150);
      clock.setVolume(clip.backing.kind === "duck" && inLine ? 0 : 1);
      for (const a of audios) {
        if (!a.played && ms >= a.at) {
          a.played = true;
          void a.audio.play().catch(() => {});
        }
      }
      requestAnimationFrame(tick);
    };
    stopRef.current = () => {
      running = false;
      audios.forEach((a) => a.audio.pause());
      stemRef.current?.pause();
    };
    try {
      await clock.playFrom(0);
    } catch {
      running = false;
      return false;
    }
    if (stemRef.current) {
      stemRef.current.currentTime = 0;
      void stemRef.current.play().catch(() => {});
    }
    requestAnimationFrame(tick);
    return true;
  }

  const alive = useRef(true);
  async function begin() {
    setNeedsTap(false);
    setPhase("waiting");
    setOpen(true);
    await new Promise((r) => window.setTimeout(r, MOUTH_OPEN_MS));
    if (!alive.current) return;
    if (await play()) return setPhase("playing");
    setOpen(false);
    setNeedsTap(true);
  }

  useEffect(() => {
    alive.current = true;
    // File Clips start by themselves. YouTube Clips need a tap, because YouTube blocks unmuted autoplay.
    const timer = link ? undefined : window.setTimeout(() => void begin(), 450);
    return () => {
      alive.current = false;
      window.clearTimeout(timer);
      stopRef.current();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function ended() {
    stopRef.current();
    setPhase("ended");
    // YouTube's player has to stay visible, so the mouth only closes over our own video.
    if (!link) setOpen(false);
    if (live) onEnded();
  }

  async function save() {
    setSaving(0);
    try {
      const blob = await renderDub(dub, setSaving);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${clip.title} - Mouthful Dub.${blob.type.includes("mp4") ? "mp4" : "webm"}`;
      a.click();
      toast({ text: "Dub saved to your downloads", tone: "good" });
    } catch {
      toast({ text: "Couldn't save the Dub. Play it again, then retry.", tone: "bad" });
    }
    setSaving(null);
  }

  // Say which line is being laid down right now, because saving takes as long as the Clip.
  const savingAt = (saving ?? 0) * clip.durationMs;
  const savingLine = clip.lines.find((l) => savingAt >= l.startMs && savingAt <= l.endMs && assignments[l.roleId]);
  const savingWho = savingLine && players.find((p) => p.id === assignments[savingLine.roleId])?.name;

  return (
    <section className="dub">
      <div className="dub-frame">
        <ClipPicture ref={clockRef} clip={clip} onEnded={ended} />
        {(!link || phase === "waiting") && (
          <Mouth open={open}>
            {needsTap ? (
              <Button look="soft" icon={PlayIcon} onClick={() => void begin()}>
                Play the Dub
              </Button>
            ) : phase === "ended" ? (
              <>
                <small>{clip.title}</small>
                <strong>Voiced by {voices.length ? new Intl.ListFormat("en").format(voices) : "nobody"}</strong>
              </>
            ) : (
              <strong>{clip.title}</strong>
            )}
          </Mouth>
        )}
      </div>
      {stem && <audio ref={stemRef} src={stem} preload="auto" />}
      {saving !== null && (
        <div className="panel saving" role="status">
          <span className="split">
            <b>{savingWho ? `Laying down ${savingWho}'s line` : "Copying the picture"}</b>
            <span className="tally">
              <Odometer value={Math.round(saving * 100)} />%
            </span>
          </span>
          <Meter value={saving} label="Saving Dub" live />
          <p className="muted small">This plays through once in real time. Keep the tab open.</p>
        </div>
      )}
      <CastRow cast={cast} cheers={cheers} />
      {cheering && <h2>Send a Cheer from your phone</h2>}
      {!live && (
        <div className="row">
          <Button look="plain" icon={ArrowLeftIcon} onClick={onEnded}>
            {backLabel}
          </Button>
          {phase === "ended" && (
            <Button icon={ArrowPathIcon} onClick={() => void begin()} disabled={saving !== null}>
              Play again
            </Button>
          )}
          {!link && phase === "ended" && saving === null && (
            <Button look="main" icon={ArrowDownTrayIcon} onClick={() => void save()}>
              Save Dub
            </Button>
          )}
        </div>
      )}
      {!live && link && <p className="muted small">This is a YouTube Clip, so its Dub can't be saved as a video.</p>}
      {clip.credits && <p className="muted small">{clip.credits}</p>}
    </section>
  );
}

/** A Cheer flies in an arc from the Player who sent it and lands on the one who got it. */
function CastRow({ cast, cheers }: { cast: { p: Room["players"][number]; roles: string[] }[]; cheers: Room["cheers"] }) {
  const row = useRef<HTMLUListElement>(null);
  const chips = useRef(new Map<string, HTMLLIElement>());
  const seen = useRef(cheers);
  const nextId = useRef(1);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [hits, setHits] = useState<Record<string, number>>({});

  useEffect(() => {
    const before = seen.current;
    seen.current = cheers;
    const base = row.current?.getBoundingClientRect();
    if (!base) return;
    const fresh = Object.entries(cheers).flatMap(([from, to]) => {
      const a = chips.current.get(from)?.getBoundingClientRect();
      const b = chips.current.get(to)?.getBoundingClientRect();
      if (before[from] || !a || !b) return [];
      const mid = (r: DOMRect) => ({ x: r.left + r.width / 2 - base.left - 32, y: r.top - base.top - 20 });
      return [{ id: nextId.current++, to, x0: mid(a).x, y0: mid(a).y, x1: mid(b).x, y1: mid(b).y }];
    });
    if (fresh.length) setFlights((f) => [...f, ...fresh]);
  }, [cheers]);

  const land = useCallback((f: Flight) => {
    setFlights((list) => list.filter((x) => x.id !== f.id));
    setHits((h) => ({ ...h, [f.to]: (h[f.to] ?? 0) + 1 }));
  }, []);

  return (
    <ul className="cast-row" ref={row} aria-label="Voiced by">
      {cast.map(({ p, roles }) => {
        const n = hits[p.id] ?? 0;
        const shown = p.cheers - flights.filter((f) => f.to === p.id).length;
        return (
          <li
            key={p.id}
            ref={(el) => {
              if (el) chips.current.set(p.id, el);
              else chips.current.delete(p.id);
            }}
          >
            <motion.div
              key={n}
              className="player"
              style={{ originY: 1 }}
              animate={n ? { scaleX: [1, 1.28, 0.92, 1], scaleY: [1, 0.62, 1.14, 1] } : undefined}
              transition={{ duration: 0.5, ease: "easeOut" }}
            >
              <Avatar look={lookOf(p.id)} />
              <span>
                <b>{p.name}</b>
                <small>{roles.join(", ") || "Watching"}</small>
              </span>
              {shown > 0 && (
                <span className="cheer-count">
                  <HandThumbUpIcon className="icon-xs" aria-label="Cheers" />
                  <Odometer value={shown} />
                </span>
              )}
            </motion.div>
            {n > 0 && (
              <motion.i key={`ring-${n}`} className="ring" aria-hidden="true" initial={{ scale: 0.7, opacity: 0.9 }} animate={{ scale: 1.6, opacity: 0 }} transition={{ duration: 0.5, ease: "easeOut" }} />
            )}
          </li>
        );
      })}
      {flights.map((f) => (
        <motion.li
          key={f.id}
          className="flight"
          aria-hidden="true"
          initial={{ x: f.x0, y: f.y0, scale: 0.4, rotate: -30 }}
          animate={{ x: f.x1, y: [f.y0, f.y0 + 8, Math.min(f.y0, f.y1) - 150, f.y1], scale: [0.4, 0.7, 1.9, 1], rotate: [-30, -36, 14, 0] }}
          transition={{ duration: 0.85, x: { duration: 0.85, ease: [0.35, 0, 0.65, 1] }, y: { duration: 0.85, times: [0, 0.12, 0.55, 1], ease: ["easeOut", "easeOut", "easeIn"] } }}
          onAnimationComplete={() => land(f)}
        >
          <HandThumbUpIcon />
        </motion.li>
      ))}
    </ul>
  );
}
