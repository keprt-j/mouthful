"use client";

import { ArrowDownTrayIcon, ArrowLeftIcon, ArrowUpTrayIcon, PencilSquareIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/solid";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { AccountLink } from "@/components/AccountLink";
import { ClipEditor } from "@/components/ClipEditor";
import { ClipArt, ClipProblem, ClipSource } from "@/components/Clips";
import { Slide } from "@/components/RoomParts";
import { PublishSheet } from "@/components/Workshop";
import { WorkshopLink } from "@/components/WorkshopLink";
import { Button } from "@/components/ui/Button";
import { leaveFast, spring } from "@/components/ui/motionPresets";
import { IconButton } from "@/components/ui/Tip";
import { useToasts } from "@/components/ui/Toasts";
import type { Clip } from "@/game/types";
import { accountFetch, useAccount } from "@/lib/account";
import { downloadClip, fileSize } from "@/lib/clipFile";
import type { StoredClip } from "@/lib/clipLibrary";
import { clockTime } from "@/lib/roomCode";
import { useMyClips } from "@/lib/useClips";
import { useMyWorkshop } from "@/lib/useWorkshop";
import { canPublish } from "@/lib/workshopFiles";

interface DubCard {
  id: string;
  title: string;
  voices: string[];
  madeAt: string;
  clip: Clip;
}

const names = (list: string[]) => (list.length ? `Voiced by ${new Intl.ListFormat("en").format(list)}` : "No voices left in it");
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export default function ClipsPage() {
  const { mine, loaded, offline, signedIn, refresh, remove, restore } = useMyClips();
  const { toast } = useToasts();
  /** A saved Clip to edit, or "new" to make one. */
  const [editing, setEditing] = useState<StoredClip | "new" | "add" | null>(null);
  const { published, refresh: refreshPublished } = useMyWorkshop();
  const [publishing, setPublishing] = useState<StoredClip | null>(null);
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

      <section className="stack">
        <h2 className="sticky-title">
          Clips {loaded && mine.length > 0 && <span className="count">{mine.length}</span>}
        </h2>
        {!loaded && <ClipGridSkeleton label="Loading your Clips" />}
        {loaded && mine.length === 0 && (
          <div className="panel empty">
            <h3>Nothing saved yet</h3>
            <p className="muted">Bring a video you have, or paste a YouTube link. Mark who speaks when, and it's ready to dub.</p>
          </div>
        )}
        {loaded && mine.length > 0 && (
          <ul className="dub-grid clip-grid">
              {mine.map((entry) => (
                <li key={entry.clip.id} className="workshop-card">
                  <button
                    type="button"
                    className="clip-card"
                    onClick={() => !entry.elsewhere && setEditing(entry)}
                    disabled={entry.elsewhere}
                  >
                    <span className="clip-card-top">
                      <ClipArt clip={entry.clip} video={entry.video} />
                      <span className="clip-time">{clockTime(entry.clip.durationMs)}</span>
                    </span>
                    <span className="clip-name">{entry.clip.title}</span>
                    <span className="clip-meta">
                      <ClipSource clip={entry.clip} />
                      {entry.clip.roles.length} {entry.clip.roles.length === 1 ? "Role" : "Roles"}
                      <span>
                        {entry.elsewhere
                          ? "Video on another device"
                          : `${entry.clip.lines.length} ${entry.clip.lines.length === 1 ? "line" : "lines"}${entry.video ? `, ${fileSize(entry.video.size + (entry.stem?.size ?? 0))}` : ""}${noteFor(entry.clip)}`}
                      </span>
                    </span>
                  </button>
                  <ClipProblem clip={entry.clip} />
                  <span className="clip-tools">
                    {!entry.elsewhere && <IconButton label={`Edit ${entry.clip.title}`} icon={PencilSquareIcon} onClick={() => setEditing(entry)} />}
                    {!entry.elsewhere && (
                      <IconButton
                        label={entry.video ? `Download ${entry.clip.title}` : `Download the script for ${entry.clip.title}`}
                        icon={ArrowDownTrayIcon}
                        onClick={() => void downloadClip(entry)}
                      />
                    )}
                    {published && !published.blocked && canPublish(entry) && !isOut(entry.clip.id) && (
                      <IconButton label={`Publish ${entry.clip.title} to the Workshop`} icon={ArrowUpTrayIcon} onClick={() => setPublishing(entry)} />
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
                </li>
              ))}
          </ul>
        )}
      </section>

      <KeptDubs mine={mine} />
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

function ClipGridSkeleton({ label }: { label: string }) {
  return (
    <div className="dub-grid" aria-busy="true" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <span key={i} className="clip-card is-skeleton">
          <span className="clip-art" />
          <span className="bone" />
          <span className="bone bone-short" />
        </span>
      ))}
    </div>
  );
}

function KeptDubs({ mine }: { mine: StoredClip[] }) {
  const account = useAccount();
  const { toast, undoable } = useToasts();
  const [dubs, setDubs] = useState<DubCard[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (account.state !== "in") {
      setDubs([]);
      return;
    }
    setFailed(false);
    try {
      setDubs((await accountFetch<{ dubs: DubCard[] }>("/api/account/dubs")).dubs);
    } catch {
      setFailed(true);
    }
  }, [account.state]);

  useEffect(() => {
    if (account.state === "loading") return;
    void load();
  }, [account.state, load]);

  const back = (id: string) => setLeaving((ids) => ids.filter((other) => other !== id));
  function remove(dub: DubCard) {
    setLeaving((ids) => [...ids, dub.id]);
    undoable(
      `Deleted “${dub.title}”`,
      () => {
        accountFetch(`/api/account/dubs/${dub.id}`, { method: "DELETE" }).then(
          () => setDubs((list) => list?.filter((d) => d.id !== dub.id) ?? null),
          () => {
            back(dub.id);
            toast({ text: `Couldn't delete “${dub.title}”. Try again.`, tone: "bad" });
          },
        );
      },
      () => back(dub.id),
    );
  }
  const shown = dubs?.filter((dub) => !leaving.includes(dub.id));

  return (
    <section className="stack">
      <h2 className="sticky-title">
        Dubs {shown && shown.length > 0 && <span className="count">{shown.length}</span>}
      </h2>
      {account.state === "off" && <p className="muted">Kept Dubs need an Account, and accounts aren't set up on this server.</p>}
      {account.state === "out" && (
        <p className="muted">
          Sign in to keep a Dub after the Room closes. <a href="/account">Account</a>
        </p>
      )}
      {failed && (
        <div className="panel split">
          <p className="muted">Your Dubs didn't load.</p>
          <Button onClick={() => void load()}>Try again</Button>
        </div>
      )}
      {account.state === "in" && !dubs && !failed && <ClipGridSkeleton label="Loading your Dubs" />}
      {account.state === "in" && shown?.length === 0 && leaving.length === 0 && (
        <div className="panel empty">
          <h3>No Dubs yet</h3>
          <p className="muted">After a Dub plays, press Keep this Dub on your own device before the Room closes. It lands here.</p>
        </div>
      )}
      {shown && shown.length > 0 && (
        <ul className="dub-grid">
          <AnimatePresence mode="popLayout">
            {shown.map((dub, i) => (
              <motion.li
                key={dub.id}
                layout
                className="dub-card"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0, transition: { ...spring, delay: Math.min(i, 8) * 0.03 } }}
                exit={{ opacity: 0, transition: leaveFast }}
                transition={spring}
              >
                <a href={`/dubs/${dub.id}`}>
                  <ClipArt clip={dub.clip} video={mine.find((m) => m.clip.id === dub.clip.id)?.video} />
                  <b>{dub.title}</b>
                </a>
                <span className="dub-card-foot">
                  <small className="muted">
                    {names(dub.voices)}, {day(dub.madeAt)}
                  </small>
                  <IconButton label={`Delete ${dub.title}`} icon={TrashIcon} onClick={() => remove(dub)} />
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}
