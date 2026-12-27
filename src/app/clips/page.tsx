"use client";

import { ArrowDownTrayIcon, ArrowLeftIcon, PencilSquareIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/solid";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ClipEditor } from "@/components/ClipEditor";
import { ClipArt, ClipProblem, ClipSource } from "@/components/Clips";
import { Slide } from "@/components/RoomParts";
import { Button } from "@/components/ui/Button";
import { leaveFast, spring } from "@/components/ui/motionPresets";
import { IconButton } from "@/components/ui/Tip";
import { useToasts } from "@/components/ui/Toasts";
import { downloadClip, fileSize } from "@/lib/clipFile";
import type { StoredClip } from "@/lib/clipLibrary";
import { clockTime } from "@/lib/roomCode";
import { useMyClips } from "@/lib/useClips";

export default function ClipsPage() {
  const { mine, loaded, refresh, remove, restore } = useMyClips();
  const { toast } = useToasts();
  /** A saved Clip to edit, or "new" to make one. */
  const [editing, setEditing] = useState<StoredClip | "new" | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("new")) setEditing("new");
  }, []);

  if (editing) {
    return (
      <main>
        <Slide from="right">
          <ClipEditor
            start={editing === "new" ? undefined : editing}
            onClose={() => {
              setEditing(null);
              void refresh();
            }}
          />
        </Slide>
      </main>
    );
  }

  return (
    <main className="narrow">
      <header className="bar">
        <a className="icon-btn" href="/" aria-label="Back to start">
          <ArrowLeftIcon className="icon-m" aria-hidden="true" />
        </a>
        <h1>My Clips</h1>
        <Button look="main" icon={PlusIcon} onClick={() => setEditing("new")}>
          Make a Clip
        </Button>
      </header>
      <p className="muted">Saved in this browser, and ready in every Room you join from it. Clearing its data deletes them, so download any Clip you want to keep.</p>
      {!loaded && (
        <ul className="clip-list" aria-label="Loading your Clips">
          {[0, 1, 2].map((i) => (
            <li key={i} className="clip-line is-skeleton">
              <span className="clip-art" />
              <span className="bone" />
            </li>
          ))}
        </ul>
      )}
      {loaded && mine.length === 0 && (
        <section className="panel empty">
          <h2>Nothing saved yet</h2>
          <p className="muted">Bring a video you have, or paste a YouTube link. Mark who speaks when, and it's ready to dub.</p>
        </section>
      )}
      <ul className="clip-list">
        <AnimatePresence initial={false} mode="popLayout">
          {mine.map((entry) => (
            <motion.li
              key={entry.clip.id}
              layout
              className="clip-line"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, x: -40, transition: leaveFast }}
              transition={spring}
            >
              <ClipArt clip={entry.clip} video={entry.video} />
              <span className="grow">
                <b>{entry.clip.title}</b>
                <small>
                  <ClipSource clip={entry.clip} />
                  {clockTime(entry.clip.durationMs)}, {entry.clip.lines.length} {entry.clip.lines.length === 1 ? "line" : "lines"}
                  {entry.video && `, ${fileSize(entry.video.size + (entry.stem?.size ?? 0))}`}
                </small>
                <ClipProblem clip={entry.clip} />
              </span>
              <span className="clip-tools">
                <IconButton label={`Edit ${entry.clip.title}`} icon={PencilSquareIcon} onClick={() => setEditing(entry)} />
                <IconButton
                  label={entry.video ? `Download ${entry.clip.title}` : `Download the script for ${entry.clip.title}`}
                  icon={ArrowDownTrayIcon}
                  onClick={() => void downloadClip(entry)}
                />
                <IconButton
                  label={`Delete ${entry.clip.title}`}
                  icon={TrashIcon}
                  onClick={() => {
                    void remove(entry);
                    toast({ text: `Deleted “${entry.clip.title}”`, ms: 7000, action: { label: "Undo", run: () => void restore(entry) } });
                  }}
                />
              </span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </main>
  );
}
