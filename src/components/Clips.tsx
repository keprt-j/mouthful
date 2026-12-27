"use client";

import { FilmIcon, LinkIcon } from "@heroicons/react/24/solid";
import { animate, motion, type AnimationPlaybackControls } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { autoAssignments } from "@/game/room";
import type { Clip, Player } from "@/game/types";
import { clockTime } from "@/lib/roomCode";
import { useYoutubeProblem } from "@/lib/useClips";
import { isYoutubeClipUrl, youtubeVideoId } from "@/lib/youtubeClip";
import { Face, Odometer } from "./ui/bits";
import { cascade, cascadeItem, leaveFast, spring } from "./ui/motionPresets";
import { Sheet } from "./ui/Sheet";

export interface ShelfItem {
  clip: Clip;
  /** Local file for a Clip saved on this device. */
  video?: Blob;
  note?: string;
  votes?: number;
}

/** A still from the Clip. Holds its 16:9 space before anything loads. */
export function ClipArt({ clip, video, layoutId, opening }: { clip: Clip; video?: Blob; layoutId?: string; opening?: boolean }) {
  const [broken, setBroken] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!video) return;
    const url = URL.createObjectURL(video);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [video]);

  const yt = youtubeVideoId(clip.videoUrl);
  const still = yt
    ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`
    : clip.videoUrl.startsWith("/clips/")
      ? clip.videoUrl.replace(/video\.mp4$/, "poster.jpg")
      : null;
  const movie = blobUrl ?? (clip.videoUrl.startsWith("/media/") ? clip.videoUrl : null);
  const at = ((clip.lines[0]?.startMs ?? 0) / 1000 + 0.2).toFixed(1);
  return (
    <motion.span className="clip-art" layoutId={layoutId} transition={opening ? spring : leaveFast}>
      {still && !broken ? (
        <img src={still} alt="" draggable={false} onError={() => setBroken(true)} />
      ) : movie && !broken ? (
        <video src={`${movie}#t=${at}`} muted playsInline preload="metadata" onError={() => setBroken(true)} />
      ) : (
        <FilmIcon className="icon-l" aria-hidden="true" />
      )}
    </motion.span>
  );
}

/** Where the picture comes from. The Starter Set ships with the game, so it needs no label. */
export function ClipSource({ clip }: { clip: Clip }) {
  if (clip.videoUrl.startsWith("/clips/")) return null;
  const link = isYoutubeClipUrl(clip.videoUrl);
  const Icon = link ? LinkIcon : FilmIcon;
  return (
    <b
      className="age clip-source"
      title={link ? "The video stays on YouTube. If that video is taken down, this Clip stops working." : "The video is saved in this browser."}
    >
      <Icon className="icon-xs" aria-hidden="true" />
      {link ? "YouTube" : "Video file"}
    </b>
  );
}

/** Says so when a Clip's YouTube video is gone. */
export function ClipProblem({ clip }: { clip: Clip }) {
  const problem = useYoutubeProblem(clip.videoUrl);
  return problem ? <small className="clip-problem">{problem}</small> : null;
}

/** A row of Clips that lands on whole cards and leaves the last one cut off, so it looks scrollable. */
export function ClipShelf({
  id,
  title,
  items,
  loading,
  empty,
  onOpen,
}: {
  id: string;
  title: string;
  items: ShelfItem[];
  loading?: boolean;
  empty?: ReactNode;
  onOpen: (item: ShelfItem, artId: string) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const glide = useRef<AnimationPlaybackControls | null>(null);
  const dragged = useRef(false);

  // Touch already has momentum. This gives a mouse the same flick, and a stretch at both ends.
  function grab(e: React.PointerEvent) {
    const el = row.current;
    if (!el || e.pointerType !== "mouse" || e.button !== 0) return;
    glide.current?.stop();
    dragged.current = false;
    const x0 = e.clientX;
    const from = el.scrollLeft;
    let last = { x: e.clientX, t: performance.now() };
    let speed = 0;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - x0;
      if (!dragged.current && Math.abs(dx) < 6) return;
      dragged.current = true;
      el.style.scrollSnapType = "none";
      const want = from - dx;
      const max = el.scrollWidth - el.clientWidth;
      el.scrollLeft = want;
      const over = want < 0 ? -want : want > max ? max - want : 0;
      el.style.transform = over ? `translateX(${over * 0.22}px)` : "";
      const now = performance.now();
      if (now > last.t) speed = speed * 0.4 + ((ev.clientX - last.x) / (now - last.t)) * 0.6;
      last = { x: ev.clientX, t: now };
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (!dragged.current) return;
      el.style.transition = "transform 220ms var(--ease-out)";
      el.style.transform = "";
      window.setTimeout(() => (el.style.transition = ""), 230);
      const aim = el.scrollLeft - speed * 320;
      const max = el.scrollWidth - el.clientWidth;
      const stops = [...el.children].map((c) => Math.min(max, (c as HTMLElement).offsetLeft - el.offsetLeft));
      const target = stops.reduce((best, s) => (Math.abs(s - aim) < Math.abs(best - aim) ? s : best), stops[0] ?? 0);
      glide.current = animate(el.scrollLeft, target, {
        type: "spring",
        visualDuration: 0.38,
        bounce: 0,
        velocity: -speed * 1000,
        onUpdate: (v) => (el.scrollLeft = v),
        onComplete: () => (el.style.scrollSnapType = ""),
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  return (
    <section className="shelf" aria-labelledby={`shelf-${id}`}>
      <h2 id={`shelf-${id}`} className="sticky-title">
        {title}
        {!loading && items.length > 0 && <span className="count">{items.length}</span>}
      </h2>
      {loading ? (
        <div className="shelf-row" aria-label={`Loading ${title}`}>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="clip-card is-skeleton">
              <span className="clip-art" />
              <span className="bone" />
              <span className="bone bone-short" />
            </span>
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="shelf-empty">{empty}</p>
      ) : (
        <motion.div
          ref={row}
          className="shelf-row"
          layoutScroll
          variants={cascade}
          initial="hidden"
          animate="shown"
          onPointerDown={grab}
          onWheel={() => glide.current?.stop()}
          onClickCapture={(e) => {
            if (!dragged.current) return;
            e.stopPropagation();
            e.preventDefault();
            dragged.current = false;
          }}
        >
          {items.map((item) => {
            const artId = `${id}-${item.clip.id}`;
            return (
              <motion.button layout="position" key={item.clip.id} type="button" className="clip-card" variants={cascadeItem} onClick={() => onOpen(item, artId)}>
                <span className="clip-card-top">
                  <ClipArt clip={item.clip} video={item.video} layoutId={artId} />
                  <span className="clip-time">{clockTime(item.clip.durationMs)}</span>
                  {item.votes ? (
                    <motion.span className="clip-votes" initial={{ scale: 0 }} animate={{ scale: 1 }}>
                      <Odometer value={item.votes} /> {item.votes === 1 ? "wants" : "want"} this
                    </motion.span>
                  ) : null}
                </span>
                <span className="clip-name">{item.clip.title}</span>
                <span className="clip-meta">
                  <ClipSource clip={item.clip} />
                  {item.clip.roles.length} {item.clip.roles.length === 1 ? "Role" : "Roles"}
                  {item.clip.ageRating === "16+" && <b className="age">16+</b>}
                  {item.note && <span>{item.note}</span>}
                </span>
              </motion.button>
            );
          })}
        </motion.div>
      )}
    </section>
  );
}

/** The tapped card grows into this. It shows who would voice whom before anyone commits. */
export function ClipPreview({
  open,
  players,
  onClose,
  actions,
}: {
  open: { item: ShelfItem; artId: string } | null;
  players: Player[];
  onClose: () => void;
  actions: (item: ShelfItem) => ReactNode;
}) {
  // Keep the last Clip on screen while the panel closes.
  const last = useRef(open);
  if (open) last.current = open;
  const shown = open ?? last.current;
  if (!shown) return null;
  const { clip, video } = shown.item;
  const cast = autoAssignments(clip, players);
  return (
    <Sheet open={Boolean(open)} onClose={onClose} title={clip.title} shared footer={actions(shown.item)}>
      <ClipArt clip={clip} video={video} layoutId={shown.artId} opening />
      <p className="muted">
        {clockTime(clip.durationMs)} long, {clip.lines.length} {clip.lines.length === 1 ? "line" : "lines"}
        {isYoutubeClipUrl(clip.videoUrl) ? ". Plays in YouTube's player, so its Dub can't be saved as a video." : "."}
      </p>
      <ClipProblem clip={clip} />
      <h3>{players.length ? "Who would voice whom" : "Roles"}</h3>
      <ul className="cast-list">
        {clip.roles.map((role) => {
          const who = players.find((p) => p.id === cast[role.id]);
          const count = clip.lines.filter((l) => l.roleId === role.id).length;
          return (
            <li key={role.id}>
              <Face name={role.name} src={role.portrait} color={role.color} />
              <span className="grow">
                <b>{role.name}</b>
                <small>
                  {count} {count === 1 ? "line" : "lines"}
                </small>
              </span>
              {who && <span className="chip is-still">{who.name}</span>}
            </li>
          );
        })}
      </ul>
      {players.length > 0 && <p className="muted small">You can change this before recording.</p>}
      {clip.credits && <p className="muted small">{clip.credits}</p>}
    </Sheet>
  );
}
