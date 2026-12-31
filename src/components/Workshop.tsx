"use client";

import { ArrowTopRightOnSquareIcon, CheckIcon, FlagIcon, LinkIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/solid";
import { motion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Clip } from "@/game/types";
import { accountFetch, useAccount } from "@/lib/account";
import type { Persona } from "@/lib/accountName";
import { clockTime } from "@/lib/roomCode";
import { useYoutubeProblem } from "@/lib/useClips";
import { LANGUAGES, MAX_NOTE, publishProblem, REPORT_REASONS, type Listing, type ReportReason } from "@/lib/workshop";
import { isYoutubeClipUrl, youtubeWatchUrl } from "@/lib/youtubeClip";
import { Avatar } from "./Avatar";
import { ClipArt } from "./Clips";
import { Fold } from "./ui/bits";
import { ActionButton, Button, LinkButton } from "./ui/Button";
import { spring } from "./ui/motionPresets";
import { Sheet } from "./ui/Sheet";
import { IconButton } from "./ui/Tip";
import { useToasts } from "./ui/Toasts";

export const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
export const said = (err: unknown, otherwise: string) => (err instanceof Error ? err.message : otherwise);

const STATE_WORDS = { live: "", hidden: "Hidden for review", removed: "Taken down" } as const;

export function Maker({ maker }: { maker: Persona }) {
  return (
    <span className="maker">
      <Avatar look={maker.look} avatar={maker.avatar} size={24} />
      <span>{maker.name}</span>
    </span>
  );
}

function Facts({ listing }: { listing: Listing }) {
  const { clip, language, state } = listing;
  return (
    <span className="clip-meta">
      {state !== "live" && <b className="age age-warn">{STATE_WORDS[state]}</b>}
      <span>{LANGUAGES[language]}</span>
      <span>{count(clip.roles.length, "Role")}</span>
    </span>
  );
}

export function ListingCard({ listing, added, onOpen }: { listing: Listing; added: boolean; onOpen: () => void }) {
  return (
    <button type="button" className="clip-card listing" onClick={onOpen}>
      <span className="clip-card-top">
        <ClipArt clip={listing.clip} layoutId={`listing-${listing.id}`} />
        <span className="clip-time">{clockTime(listing.clip.durationMs)}</span>
        {added && (
          <span className="clip-votes">
            <CheckIcon className="icon-xs" aria-hidden="true" /> In My Clips
          </span>
        )}
      </span>
      <span className="clip-name">{listing.clip.title}</span>
      <Maker maker={listing.maker} />
      <Facts listing={listing} />
    </button>
  );
}

/** Every line, so people know what they're adding and reviewers can read what was reported. */
export function Script({ clip }: { clip: Clip }) {
  return (
    <Fold summary={`Read the script (${count(clip.lines.length, "line")})`}>
      <ol className="script-lines">
        {clip.lines.map((l) => {
          const role = clip.roles.find((r) => r.id === l.roleId);
          return (
            <li key={l.id} style={{ borderLeftColor: role?.color }}>
              <small>{role?.name}</small>
              {l.text}
            </li>
          );
        })}
      </ol>
    </Fold>
  );
}

/** Pick one of several, with the same chips the Clip editor uses. */
function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T | ""; options: [T, string][]; onChange: (id: T) => void }) {
  const id = useId();
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} type="button" className="chip" aria-pressed={key === value} onClick={() => onChange(key)}>
          {key === value && <motion.span layoutId={id} className="chip-pill" transition={spring} />}
          <span>{text}</span>
        </button>
      ))}
    </div>
  );
}

export function LanguageSelect({ value, onChange, only, any }: { value: string; onChange: (l: string) => void; only?: string[]; any?: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled={!any}>
        {any ?? "Choose a language"}
      </option>
      {Object.entries(LANGUAGES)
        .filter(([id]) => !only || only.includes(id) || id === value)
        .map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
    </select>
  );
}

/** Keep showing the last thing while its panel closes. */
function useLast<T>(value: T | null): T | null {
  const last = useRef(value);
  if (value) last.current = value;
  return value ?? last.current;
}

export function ListingSheet({
  listing,
  added,
  reviewer,
  onAdd,
  onRemove,
  onTakeDown,
  onBlocked,
  onClose,
}: {
  listing: Listing | null;
  added: boolean;
  reviewer: boolean;
  onAdd: (l: Listing) => Promise<void>;
  onRemove: (l: Listing) => void;
  onTakeDown: (l: Listing) => void;
  onBlocked: (l: Listing) => void;
  onClose: () => void;
}) {
  const shown = useLast(listing);
  const account = useAccount();
  const { toast } = useToasts();
  const [reporting, setReporting] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const problem = useYoutubeProblem(shown?.clip.videoUrl ?? "");
  useEffect(() => {
    if (!listing) return;
    setReporting(false);
    setBlocking(false);
  }, [listing?.id]);
  if (!shown) return null;
  const { clip } = shown;

  const footer = reporting || blocking ? undefined : shown.mine ? (
    shown.state === "live" ? (
      <Button icon={TrashIcon} block onClick={() => onRemove(shown)}>
        Remove from the Workshop
      </Button>
    ) : undefined
  ) : added ? (
    <LinkButton href="/clips" icon={CheckIcon} block>
      Open in My Clips
    </LinkButton>
  ) : (
    <ActionButton block icon={PlusIcon} disabled={Boolean(problem) || shown.state !== "live"} busyLabel="Adding" onAction={() => onAdd(shown)}>
      Add to My Clips
    </ActionButton>
  );

  return (
    <Sheet open={Boolean(listing)} onClose={onClose} title={reporting ? "Report this Clip" : blocking ? `Block ${shown.maker.name}` : clip.title} shared footer={footer}>
      {reporting ? (
        <ReportForm listing={shown} onBack={() => setReporting(false)} onDone={onClose} />
      ) : blocking ? (
        <BlockForm listing={shown} onBack={() => setBlocking(false)} onBlocked={() => onBlocked(shown)} />
      ) : (
        <>
          <ClipArt clip={clip} layoutId={`listing-${shown.id}`} opening />
          <div className="split">
            <Maker maker={shown.maker} />
            {shown.state === "live" && (
              <IconButton
                label="Copy link"
                icon={LinkIcon}
                onClick={() =>
                  void navigator.clipboard?.writeText(`${location.origin}/workshop?clip=${shown.id}`).then(
                    () => toast({ text: "Link copied", tone: "good" }),
                    () => toast({ text: "Couldn't copy the link.", tone: "bad" }),
                  )
                }
              />
            )}
          </div>
          <Facts listing={shown} />
          {shown.state === "hidden" && <p>Players reported this Clip, so it's hidden until someone reviews it.</p>}
          {shown.state === "removed" && <p>A reviewer took this Clip down. It can't be published again.</p>}
          {problem && <p className="error">This video can't be played from YouTube any more, so the Clip won't work.</p>}
          <p className="muted">
            {clockTime(clip.durationMs)} long, {count(clip.lines.length, "line")}. Plays in YouTube's player, so its Dub can't be saved as a video.
          </p>
          {!problem && isYoutubeClipUrl(clip.videoUrl) && (
            <div className="row">
              <LinkButton icon={ArrowTopRightOnSquareIcon} href={youtubeWatchUrl(clip.videoUrl, clip.sourceStartMs)} target="_blank" rel="noreferrer">
                Watch on YouTube
              </LinkButton>
            </div>
          )}
          <ul className="cast-list">
            {clip.roles.map((role) => (
              <li key={role.id}>
                <i className="dot" style={{ background: role.color }} />
                <b className="grow">{role.name}</b>
                <small>{count(clip.lines.filter((l) => l.roleId === role.id).length, "line")}</small>
              </li>
            ))}
          </ul>
          <Script clip={clip} />
          {!shown.mine && shown.state === "live" && (
            <div className="row">
              {account.state === "in" ? (
                <Button look="plain" icon={FlagIcon} onClick={() => setReporting(true)}>
                  Report
                </Button>
              ) : (
                <LinkButton look="plain" icon={FlagIcon} href="/account">
                  Sign in to report
                </LinkButton>
              )}
            </div>
          )}
          {reviewer && !shown.mine && shown.state !== "removed" && (
            <div className="row">
              <Button onClick={() => onTakeDown(shown)}>Take down</Button>
              <Button onClick={() => setBlocking(true)}>Block {shown.maker.name}</Button>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}

function ReportForm({ listing, onBack, onDone }: { listing: Listing; onBack: () => void; onDone: () => void }) {
  const { toast } = useToasts();
  const [reason, setReason] = useState<ReportReason | "">("");
  const [note, setNote] = useState("");
  return (
    <div className="stack">
      <p>What's wrong with “{listing.clip.title}”? {listing.maker.name} won't see who reported it.</p>
      <Chips label="Reason" value={reason} options={Object.entries(REPORT_REASONS) as [ReportReason, string][]} onChange={setReason} />
      <label>
        Anything to add (optional)
        <textarea value={note} maxLength={MAX_NOTE} rows={3} onChange={(e) => setNote(e.target.value)} />
      </label>
      <ActionButton
        block
        disabled={!reason}
        busyLabel="Sending"
        onAction={async () => {
          try {
            await accountFetch(`/api/workshop/${listing.id}/report`, { method: "POST", body: { reason, note } });
          } catch (err) {
            toast({ text: said(err, "Couldn't send the report. Try again."), tone: "bad" });
            return false;
          }
          window.setTimeout(() => {
            onDone();
            toast({ text: "Report sent. Thanks for telling us.", tone: "good" });
          }, 420);
        }}
      >
        Send report
      </ActionButton>
      <Button look="plain" block onClick={onBack}>
        Back to the Clip
      </Button>
    </div>
  );
}

/** Blocking can't be fully undone, so say what it does before it happens. */
export function BlockForm({ listing, onBack, onBlocked }: { listing: Listing; onBack: () => void; onBlocked: () => void }) {
  const { toast } = useToasts();
  const { name } = listing.maker;
  const [clips, setClips] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const ask = useCallback(() => {
    setFailed(false);
    accountFetch<{ clips: number }>(`/api/workshop/${listing.id}/maker`).then(
      (r) => setClips(r.clips),
      () => setFailed(true),
    );
  }, [listing.id]);
  useEffect(ask, [ask]);
  return (
    <div className="stack">
      <p>{name} won't be able to publish or report. Everything they have in the Workshop comes down, and unblocking them later won't bring it back.</p>
      {failed ? (
        <div className="split">
          <p className="muted">Couldn't count their Clips.</p>
          <Button onClick={ask}>Try again</Button>
        </div>
      ) : (
        <ActionButton
          block
          disabled={clips === null}
          busyLabel="Blocking"
          onAction={async () => {
            try {
              await accountFetch(`/api/workshop/${listing.id}/decide`, { method: "POST", body: { verdict: "block" } });
            } catch (err) {
              toast({ text: said(err, "That didn't work. Try again."), tone: "bad" });
              return false;
            }
            window.setTimeout(onBlocked, 420);
          }}
        >
          {clips === null ? "Counting their Clips" : `Block and take down ${count(clips, "Clip")}`}
        </ActionButton>
      )}
      <Button look="plain" block onClick={onBack}>
        Don't block
      </Button>
    </div>
  );
}

const LAST_LANGUAGE = "mouthful-language";

/** Choose a Clip and its language, then put it in the Workshop. */
export function PublishSheet({
  open,
  choices,
  onClose,
  onPublished,
}: {
  open: boolean;
  /** One Clip publishes that one. Several let the person choose. */
  choices: Clip[];
  onClose: () => void;
  onPublished: (l: Listing) => void;
}) {
  const account = useAccount();
  const { toast } = useToasts();
  const [chosen, setChosen] = useState("");
  const [language, setLanguage] = useState("");
  const [agreed, setAgreed] = useState(false);
  useEffect(() => {
    if (!open) return;
    const guess = localStorage.getItem(LAST_LANGUAGE) ?? navigator.language.slice(0, 2);
    setLanguage(Object.hasOwn(LANGUAGES, guess) ? guess : "");
    setAgreed(false);
    setChosen("");
    // Only when it opens. The list behind it may change while it's open.
  }, [open]);
  // The account's Clips can arrive after this opens, so the first one is chosen until another is.
  const clip = useLast(open ? (choices.find((c) => c.id === chosen) ?? choices[0] ?? null) : null);
  const gone = useYoutubeProblem(open && clip ? clip.videoUrl : "");
  const problem = clip ? (publishProblem(clip) ?? (gone ? "This video can't be played from YouTube, so it can't be published." : null)) : null;
  const name = account.state === "in" ? account.name : "";

  const empty = useRef(false);
  if (account.state === "in" && !account.picked) {
    return (
      <Sheet
        open={open}
        onClose={onClose}
        title="Pick a name first"
        footer={
          <LinkButton href="/account" look="main" block>
            Pick a name
          </LinkButton>
        }
      >
        <p>Clips in the Workshop show who made them. Pick the name and avatar you want people to see, then come back to publish.</p>
      </Sheet>
    );
  }

  if (open) empty.current = !choices.length;
  if (empty.current) {
    return (
      <Sheet
        open={open}
        onClose={onClose}
        title="Publish a Clip"
        footer={
          <LinkButton href="/clips?new" look="main" icon={PlusIcon} block>
            Make a Clip
          </LinkButton>
        }
      >
        <p>You have no YouTube Clips left to publish. Make one from a YouTube link, and it shows up here.</p>
        <p className="muted">The Workshop doesn't take Video file Clips yet. Clips you added from the Workshop can't be published again.</p>
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Publish a Clip"
      footer={
        <ActionButton
          block
          disabled={!clip || Boolean(problem) || !language || !agreed}
          busyLabel="Publishing"
          onAction={async () => {
            try {
              const { listing } = await accountFetch<{ listing: Listing }>("/api/workshop", { method: "POST", body: { clip, language } });
              localStorage.setItem(LAST_LANGUAGE, language);
              window.setTimeout(() => onPublished(listing), 420);
            } catch (err) {
              toast({ text: said(err, "Couldn't publish this Clip. Try again."), tone: "bad" });
              return false;
            }
          }}
        >
          Publish
        </ActionButton>
      }
    >
      {choices.length > 1 ? (
        <label>
          Clip
          <select value={clip?.id ?? ""} onChange={(e) => setChosen(e.target.value)}>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
      ) : (
        clip && <h3>{clip.title}</h3>
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <label>
        Language spoken
        <LanguageSelect value={language} onChange={setLanguage} />
      </label>
      <label className="tick">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          I made this script, and it follows the{" "}
          <a href="/rules" target="_blank" rel="noreferrer">
            Rules
          </a>
          .
        </span>
      </label>
      <p className="muted small">Anyone can see this script and add a copy. It's shown with your name, {name}, and your avatar. You can remove it later, but people keep the copies they added.</p>
    </Sheet>
  );
}
