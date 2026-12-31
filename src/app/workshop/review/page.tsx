"use client";

import { ArrowLeftIcon } from "@heroicons/react/24/solid";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { ClipArt } from "@/components/Clips";
import { BlockForm, count, Maker, said, Script } from "@/components/Workshop";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { leaveFast, spring } from "@/components/ui/motionPresets";
import { useToasts } from "@/components/ui/Toasts";
import { accountFetch, Refused, useAccount } from "@/lib/account";
import { LANGUAGES, REPORT_REASONS, type Listing, type Reported, type Review } from "@/lib/workshop";
import { youtubeWatchUrl } from "@/lib/youtubeClip";

const DONE = { keep: "Kept", remove: "Took down" } as const;

/** Where reviewers settle reports. The server refuses everyone else. */
export default function ReviewPage() {
  const account = useAccount();
  const { toast, undoable } = useToasts();
  const [review, setReview] = useState<Review | null>(null);
  const [refused, setRefused] = useState(false);
  const [trouble, setTrouble] = useState(false);
  const [blocking, setBlocking] = useState<Listing | null>(null);
  const [leaving, setLeaving] = useState<string[]>([]);

  const load = useCallback(async () => {
    setTrouble(false);
    try {
      setReview(await accountFetch<Review>("/api/workshop/review"));
    } catch (err) {
      if (err instanceof Refused && err.status === 404) setRefused(true);
      else setTrouble(true);
    }
  }, []);
  useEffect(() => {
    if (account.state === "in") void load();
  }, [account.state, load]);

  function decide({ listing }: Reported, verdict: keyof typeof DONE) {
    const back = () => setLeaving((ids) => ids.filter((id) => id !== listing.id));
    setLeaving((ids) => [...ids, listing.id]);
    undoable(
      `${DONE[verdict]} “${listing.clip.title}”`,
      () =>
        void accountFetch(`/api/workshop/${listing.id}/decide`, { method: "POST", body: { verdict } })
          .then(() => {
            // Settled, so it stays gone even if the list can't be fetched again.
            setReview((r) => r && { ...r, reported: r.reported.filter((x) => x.listing.id !== listing.id) });
            back();
            return load();
          })
          .catch((err) => {
            back();
            toast({ text: said(err, "That didn't work. Try again."), tone: "bad" });
          }),
      back,
    );
  }

  const waiting = review?.reported.filter((r) => !leaving.includes(r.listing.id));
  const shut = refused || account.state === "out" || account.state === "off";

  return (
    <main>
      <header className="bar">
        <a className="icon-btn" href="/workshop" aria-label="Back to the Workshop">
          <ArrowLeftIcon className="icon-m" aria-hidden="true" />
        </a>
        <h1>Review reports</h1>
      </header>
      {shut ? (
        <p className="muted">This page is for the people who review Workshop reports.</p>
      ) : trouble ? (
        <div className="panel split">
          <p className="muted">The reports didn't load.</p>
          <Button onClick={() => void load()}>Try again</Button>
        </div>
      ) : !waiting ? (
        <div className="stack" aria-busy="true" aria-label="Loading reports">
          <span className="bone bone-title" />
          <span className="bone" />
        </div>
      ) : (
        <>
          <h2 className="sticky-title">
            Waiting <span className="count">{waiting.length}</span>
          </h2>
          {waiting.length === 0 && (
            <section className="panel empty">
              <h3>Nothing to review</h3>
              <p className="muted">When players report a Clip, it lands here.</p>
            </section>
          )}
          <ul className="stack">
            <AnimatePresence mode="popLayout" initial={false}>
              {waiting.map((r) => {
                const { listing, reports } = r;
                const { clip } = listing;
                return (
                  <motion.li key={listing.id} layout className="panel review" exit={{ opacity: 0, scale: 0.96, transition: leaveFast }} transition={spring}>
                    <a href={youtubeWatchUrl(clip.videoUrl, clip.sourceStartMs)} target="_blank" rel="noreferrer" aria-label={`Watch ${clip.title} on YouTube`}>
                      <ClipArt clip={clip} />
                    </a>
                    <div className="stack">
                      <h3>{clip.title}</h3>
                      <div className="row">
                        <Maker maker={listing.maker} />
                        <span className="clip-meta">
                          <b className={`age${listing.state === "hidden" ? " age-warn" : ""}`}>{listing.state === "hidden" ? "Hidden" : "Still visible"}</b>
                          <span>{LANGUAGES[listing.language]}</span>
                        </span>
                      </div>
                      <div>
                        <b>{count(reports.length, "report")}</b>
                        <ul className="review-reports">
                          {reports.map((x, i) => (
                            <li key={i}>
                              {REPORT_REASONS[x.reason]}
                              {x.note && <span className="muted">: {x.note}</span>}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <Script clip={clip} />
                      <div className="row">
                        <Button onClick={() => decide(r, "keep")}>Keep it up</Button>
                        <Button look="main" onClick={() => decide(r, "remove")}>
                          Take down
                        </Button>
                        {!listing.mine && <Button onClick={() => setBlocking(listing)}>Block {listing.maker.name}</Button>}
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          {review && review.blocked.length > 0 && (
            <section className="stack">
              <h2>Blocked from publishing</h2>
              <ul className="voice-list">
                {review.blocked.map((b) => (
                  <li key={b.id}>
                    <b className="grow">{b.name}</b>
                    <Button
                      onClick={() =>
                        void accountFetch(`/api/workshop/blocks/${b.id}`, { method: "DELETE" }).then(
                          () => (toast({ text: `${b.name} can publish again. Their old Clips stay down.` }), load()),
                          (err) => toast({ text: said(err, "That didn't work. Try again."), tone: "bad" }),
                        )
                      }
                    >
                      Unblock
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <Sheet open={Boolean(blocking)} onClose={() => setBlocking(null)} title={blocking ? `Block ${blocking.maker.name}` : "Block"}>
        {blocking && (
          <BlockForm
            listing={blocking}
            onBack={() => setBlocking(null)}
            onBlocked={() => {
              toast({ text: `Blocked ${blocking.maker.name}`, tone: "good" });
              setBlocking(null);
              void load();
            }}
          />
        )}
      </Sheet>
    </main>
  );
}
