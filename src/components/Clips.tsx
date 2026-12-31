"use client";

import { FilmIcon, LinkIcon } from "@heroicons/react/24/solid";
import { motion } from "motion/react";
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
export function ClipArt({ clip, video, poster, layoutId, opening }: { clip: Clip; video?: Blob; poster?: string; layoutId?: string; opening?: boolean }) {
  const [broken, setBroken] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!video) return;
    const url = URL.createObjectURL(video);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [video]);

  const yt = youtubeVideoId(clip.videoUrl);
  const still = poster
    ? poster
    : yt
    ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`
    : clip.videoUrl.startsWith("/clips/")
      ? clip.videoUrl.replace(/video\.mp4$/, "poster.jpg")
      : null;
  const movie = blobUrl ?? (clip.videoUrl.startsWith("/media/") ? clip.videoUrl : null);
  const at = ((clip.lines[0]?.startMs ?? 0) / 1000 + 0.2).toFixed(1);
  return (
    <motion.span className="clip-art" layoutId={layoutId} transition={opening ? spring : leaveFast}>
      {still && !broken ? (
        <img src={still} alt="" loading="lazy" draggable={false} onError={() => setBroken(true)} />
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
      title={link ? "The video stays on YouTube. If that video is taken down, this Clip stops working." : "Made from a video file."}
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
