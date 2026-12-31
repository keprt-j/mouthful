"use client";

import { ArrowDownTrayIcon, ArrowLeftIcon, ArrowUpTrayIcon, PencilSquareIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/solid";
import { useEffect, useState } from "react";
import { AccountLink } from "@/components/AccountLink";
import { ClipEditor } from "@/components/ClipEditor";
import { ClipSkeleton, ClipWheel } from "@/components/ClipWheel";
import { Slide } from "@/components/RoomParts";
import { PublishSheet } from "@/components/Workshop";
import { WorkshopLink } from "@/components/WorkshopLink";
import { Button } from "@/components/ui/Button";
import type { Clip } from "@/game/types";
import { useMyWorkshop } from "@/lib/useWorkshop";
import { isYoutubeClipUrl } from "@/lib/youtubeClip";
import { IconButton } from "@/components/ui/Tip";
import { useToasts } from "@/components/ui/Toasts";
import { downloadClip, fileSize } from "@/lib/clipFile";
import type { StoredClip } from "@/lib/clipLibrary";
import { useMyClips } from "@/lib/useClips";

export default function ClipsPage() {
  const { mine, loaded, offline, signedIn, refresh, remove, restore } = useMyClips();
  const { toast } = useToasts();
  /** A saved Clip to edit, or "new" to make one. */
  const [editing, setEditing] = useState<StoredClip | "new" | "add" | null>(null);
  const { published, refresh: refreshPublished } = useMyWorkshop();
  const [publishing, setPublishing] = useState<Clip | null>(null);
  const isOut = (id: string) => Boolean(published?.listings.some((l) => l.sourceId === id));
  const noteFor = (clip: Clip) => (clip.workshopId ? ", from the Workshop" : isOut(clip.id) ? ", published" : "");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("new")) setEditing("new");
  }, []);

  if (editing) {
    return (
      <main>
        <Slide from="right">
          <ClipEditor
            start={editing === "new" || editing === "add" ? undefined : editing}
            openDownloaded={editing === "add"}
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
    <main>
      <header className="bar clips-bar">
        <a className="icon-btn" href="/" aria-label="Back to start">
          <ArrowLeftIcon className="icon-m" aria-hidden="true" />
        </a>
        <h1>My Clips</h1>
        <span className="row">
          <Button look="soft" onClick={() => setEditing("add")}>
            Add a downloaded Clip
          </Button>
          <Button look="main" icon={PlusIcon} onClick={() => setEditing("new")}>
            Make a Clip
          </Button>
        </span>
        <AccountLink />
      </header>
      <div className="split clips-intro">
      <p className="muted">
        {signedIn
          ? "Scripts are saved to your account. Videos stay in the browser they were added in, so download any video Clip you want to keep."
          : "Saved in this browser, and ready in every Room you join from it. Clearing its data deletes them, so download any Clip you want to keep."}
      </p>
      <WorkshopLink />
      </div>
      {offline && <p className="muted">Your account can't be reached right now, so these are only the Clips in this browser.</p>}
      {!loaded && (
        <ClipSkeleton label="Loading your Clips" />
      )}
      {loaded && mine.length === 0 && (
        <section className="panel empty">
          <h2>Nothing saved yet</h2>
          <p className="muted">Bring a video you have, or paste a YouTube link. Mark who speaks when, and it's ready to dub.</p>
        </section>
      )}
      {loaded && mine.length > 0 && (
        <ClipWheel
          id="mine"
          items={mine.map((entry) => ({
            clip: entry.clip,
            video: entry.video,
            note: entry.elsewhere ? "Video on another device" : `${entry.clip.lines.length} ${entry.clip.lines.length === 1 ? "line" : "lines"}${entry.video ? `, ${fileSize(entry.video.size + (entry.stem?.size ?? 0))}` : ""}${noteFor(entry.clip)}`,
          }))}
          actions={(item) => {
            const entry = mine.find((saved) => saved.clip.id === item.clip.id);
            if (!entry) return null;
            return (
              <span className="clip-tools">
                {!entry.elsewhere && <IconButton label={`Edit ${entry.clip.title}`} icon={PencilSquareIcon} onClick={() => setEditing(entry)} />}
                {!entry.elsewhere && <IconButton
                  label={entry.video ? `Download ${entry.clip.title}` : `Download the script for ${entry.clip.title}`}
                  icon={ArrowDownTrayIcon}
                  onClick={() => void downloadClip(entry)}
                />}
                {published && !published.blocked && isYoutubeClipUrl(entry.clip.videoUrl) && !entry.clip.workshopId && !isOut(entry.clip.id) && (
                  <IconButton label={`Publish ${entry.clip.title} to the Workshop`} icon={ArrowUpTrayIcon} onClick={() => setPublishing(entry.clip)} />
                )}
                <IconButton
                  label={`Delete ${entry.clip.title}`}
                  icon={TrashIcon}
                  onClick={() => {
                    void remove(entry);
                    toast({ text: `Deleted “${entry.clip.title}”`, ms: 7000, action: { label: "Undo", run: () => void restore(entry) } });
                  }}
                />
              </span>
            );
          }}
        />
      )}
      <PublishSheet
        open={Boolean(publishing)}
        choices={publishing ? [publishing] : []}
        onClose={() => setPublishing(null)}
        onPublished={(l) => {
          setPublishing(null);
          void refreshPublished();
          toast({ text: `“${l.clip.title}” is in the Workshop`, tone: "good", ms: 7000, action: { label: "See it", run: () => (location.href = `/workshop?clip=${l.id}`) } });
        }}
      />
    </main>
  );
}
