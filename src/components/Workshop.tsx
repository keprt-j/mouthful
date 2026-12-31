"use client";

import { ArrowDownTrayIcon, ArrowTopRightOnSquareIcon, CheckIcon, FlagIcon, FolderOpenIcon, LinkIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/solid";
import { motion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Clip } from "@/game/types";
import { downloadClip } from "@/lib/clipFile";
import type { StoredClip } from "@/lib/clipLibrary";
import { readClipLink } from "@/lib/clipLink";
import { accountFetch, useAccount } from "@/lib/account";
import type { Persona } from "@/lib/accountName";
import { clockTime } from "@/lib/roomCode";
import { useYoutubeProblem } from "@/lib/useClips";
import { copyOf, LANGUAGES, MAX_NOTE, megabytes, REPORT_REASONS, type Listing, type ReportReason } from "@/lib/workshop";
import { entryProblem, openPublished, publishClip } from "@/lib/workshopFiles";
import { isYoutubeClipUrl, youtubeWatchUrl } from "@/lib/youtubeClip";
import { Avatar } from "./Avatar";
import { ClipArt, ClipSource } from "./Clips";
import { Check, Fold } from "./ui/bits";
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
      <ClipSource clip={clip} />
      <span>{LANGUAGES[language]}</span>
      <span>{count(clip.roles.length, "Role")}</span>
    </span>
  );
}

export function ListingCard({ listing, added, onOpen }: { listing: Listing; added: boolean; onOpen: () => void }) {
  return (
    <button type="button" className="clip-card listing" onClick={onOpen}>
      <span className="clip-card-top">
        <ClipArt clip={listing.clip} poster={listing.still} layoutId={`listing-${listing.id}`} />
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
export function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T | ""; options: [T, string][]; onChange: (id: T) => void }) {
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
  onChanged,
  onRemove,
  onTakeDown,
  onBlocked,
  onClose,
}: {
  listing: Listing | null;
  added: boolean;
  reviewer: boolean;
  onAdd: (entry: StoredClip) => Promise<void>;
  onChanged: (l: Listing) => void;
  onRemove: (l: Listing) => void;
  onTakeDown: (l: Listing) => void;
  onBlocked: (l: Listing) => void;
  onClose: () => void;
}) {
  const shown = useLast(listing);
  const account = useAccount();
  const { toast } = useToasts();
  const [mode, setMode] = useState<"look" | "report" | "block" | "link">("look");
  const back = () => setMode("look");
  const problem = useYoutubeProblem(shown?.clip.videoUrl ?? "");
  useEffect(() => {
    if (listing) setMode("look");
  }, [listing?.id]);
  if (!shown) return null;
  const { clip } = shown;

  const footer = mode !== "look" ? undefined : shown.mine ? (
    shown.state === "live" ? (
      <Button icon={TrashIcon} block onClick={() => onRemove(shown)}>
        Remove from the Workshop
      </Button>
    ) : undefined
  ) : added ? (
    <LinkButton href="/clips" icon={CheckIcon} block>
      Open in My Clips
    </LinkButton>
  ) : shown.file ? (
    shown.state === "live" ? <FileSteps key={shown.id} listing={shown} onAdd={onAdd} /> : undefined
  ) : (
    <ActionButton block icon={PlusIcon} disabled={Boolean(problem) || shown.state !== "live"} busyLabel="Adding" onAction={() => onAdd({ clip: copyOf(shown) })}>
      Add to My Clips
    </ActionButton>
  );

  return (
    <Sheet open={Boolean(listing)} onClose={onClose} title={mode === "report" ? "Report this Clip" : mode === "block" ? `Block ${shown.maker.name}` : mode === "link" ? "Change the link" : clip.title} shared footer={footer}>
      {mode === "report" ? (
        <ReportForm listing={shown} onBack={back} onDone={onClose} />
      ) : mode === "block" ? (
        <BlockForm listing={shown} onBack={back} onBlocked={() => onBlocked(shown)} />
      ) : mode === "link" ? (
        <LinkForm listing={shown} onBack={back} onChanged={(l) => (onChanged(l), back())} />
      ) : (
        <>
          <ClipArt clip={clip} poster={shown.still} layoutId={`listing-${shown.id}`} opening />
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
            {clockTime(clip.durationMs)} long, {count(clip.lines.length, "line")}. {shown.file ? "Has the original sound's waveform, and its Dub can be saved as a video." : "Plays in YouTube's player, so its Dub can't be saved as a video."}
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
          {shown.mine && shown.file && shown.state === "live" && (
            <div className="row">
              <LinkButton icon={ArrowTopRightOnSquareIcon} href={shown.file.url} target="_blank" rel="noopener noreferrer">
                Check your link
              </LinkButton>
              <Button icon={LinkIcon} onClick={() => setMode("link")}>
                Change link
              </Button>
            </div>
          )}
          {!shown.mine && shown.state === "live" && (
            <div className="split">
              {account.state === "in" ? (
                <Button look="plain" icon={FlagIcon} onClick={() => setMode("report")}>
                  Report
                </Button>
              ) : (
                <LinkButton look="plain" icon={FlagIcon} href="/account">
                  Sign in to report
                </LinkButton>
              )}
              <a className="small muted text-link" href={`/contact?clip=${shown.id}`}>
                Is this yours? Ask us to take it down
              </a>
            </div>
          )}
          {reviewer && !shown.mine && shown.state !== "removed" && (
            <div className="row">
              <Button onClick={() => onTakeDown(shown)}>Take down</Button>
              <Button onClick={() => setMode("block")}>Block {shown.maker.name}</Button>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}

/** The file is with its maker, so it takes two presses: download it there, then open it here. */
function FileSteps({ listing, onAdd }: { listing: Listing; onAdd: (entry: StoredClip) => Promise<void> }) {
  const [fetched, setFetched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const link = readClipLink(listing.file?.url);
  if (!link || !listing.file) return <p className="error">This Clip's link doesn't work any more.</p>;

  async function open(file: File) {
    setWrong(null);
    setBusy(true);
    try {
      await onAdd(await openPublished(listing, file));
    } catch (err) {
      setWrong(said(err, "Couldn't open that file. Try again."));
    }
    setBusy(false);
  }
  return (
    <div className="file-steps">
      {/* First, so the last thing Tab reaches is something people can see. */}
      <input
        ref={input}
        hidden
        type="file"
        accept="video/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // So picking the same file again still counts.
          e.target.value = "";
          if (file) void open(file);
        }}
      />
      <p className="small muted">{fetched ? `When ${link.site} has finished, open the file here. It's called something like “${listing.clip.title} - Mouthful Clip”.` : `${listing.maker.name} keeps this Clip on ${link.site}. Download it there, then open it here.`}</p>
      {wrong && (
        <p className="error" role="alert">
          {wrong}
        </p>
      )}
      <LinkButton block look={fetched ? "soft" : "main"} icon={ArrowDownTrayIcon} href={link.download} target="_blank" rel="noopener noreferrer" onClick={() => setFetched(true)}>
        Download from {link.site} ({megabytes(listing.file.bytes)})
      </LinkButton>
      <Button block look={fetched ? "main" : "soft"} icon={FolderOpenIcon} disabled={busy} aria-busy={busy} onClick={() => input.current?.click()}>
        {busy ? "Checking the file" : "Open the downloaded file"}
      </Button>
    </div>
  );
}

/** Ticks as soon as it's a link we can use, and only complains once somebody has left the field. */
function LinkField({ value, onChange, titled }: { value: string; onChange: (v: string) => void; titled?: boolean }) {
  const [left, setLeft] = useState(false);
  const note = useId();
  const link = readClipLink(value);
  const wrong = left && Boolean(value.trim()) && !link;
  return (
    <div className="field">
      <label>
        {!titled && "Link to the file"}
        <input type="url" aria-label={titled ? "Link to the file" : undefined} inputMode="url" value={value} placeholder="https://drive.google.com/file/…" autoComplete="off" spellCheck={false} aria-invalid={wrong} aria-describedby={note} onChange={(e) => onChange(e.target.value)} onBlur={() => setLeft(true)} />
      </label>
      <div id={note} className="field-note">
        {wrong ? <p className="error">That isn't a link to one file on Google Drive or Dropbox.</p> : <Check ok={Boolean(link)}>{link ? `${link.site} link` : "A Google Drive or Dropbox link"}</Check>}
      </div>
    </div>
  );
}

function LinkForm({ listing, onBack, onChanged }: { listing: Listing; onBack: () => void; onChanged: (l: Listing) => void }) {
  const { toast } = useToasts();
  const [url, setUrl] = useState("");
  return (
    <div className="stack">
      <p>Moved the file? Paste its new link. It has to be the same file, because Mouthful checks it when somebody adds it.</p>
      <LinkField value={url} onChange={setUrl} />
      <ActionButton
        block
        disabled={!readClipLink(url)}
        busyLabel="Saving"
        onAction={async () => {
          try {
            const { listing: next } = await accountFetch<{ listing: Listing }>(`/api/workshop/${listing.id}/link`, { method: "POST", body: { url } });
            window.setTimeout(() => {
              onChanged(next);
              toast({ text: "Link changed", tone: "good" });
            }, 420);
          } catch (err) {
            toast({ text: said(err, "Couldn't change the link. Try again."), tone: "bad" });
            return false;
          }
        }}
      >
        Save link
      </ActionButton>
      <Button look="plain" block onClick={onBack}>
        Back to the Clip
      </Button>
    </div>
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
  choices: StoredClip[];
  onClose: () => void;
  onPublished: (l: Listing) => void;
}) {
  const account = useAccount();
  const { toast } = useToasts();
  const [chosen, setChosen] = useState("");
  const [language, setLanguage] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!open) return;
    const guess = localStorage.getItem(LAST_LANGUAGE) ?? navigator.language.slice(0, 2);
    setLanguage(Object.hasOwn(LANGUAGES, guess) ? guess : "");
    setAgreed(false);
    setChosen("");
    setUrl("");
    // Only when it opens. The list behind it may change while it's open.
  }, [open]);
  // The account's Clips can arrive after this opens, so the first one is chosen until another is.
  const entry = useLast(open ? (choices.find((c) => c.clip.id === chosen) ?? choices[0] ?? null) : null);
  const clip = entry?.clip ?? null;
  const isFile = Boolean(entry?.video);
  const gone = useYoutubeProblem(open && clip ? clip.videoUrl : "");
  const problem = entry ? (entryProblem(entry) ?? (gone ? "This video can't be played from YouTube, so it can't be published." : null)) : null;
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
        <p>You have no Clips left to publish. Make one, and it shows up here.</p>
        <p className="muted">Clips you added from the Workshop can't be published again, and a Video file Clip has to be published from the device that has its video.</p>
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
          disabled={!entry || Boolean(problem) || !language || !agreed || (isFile && !readClipLink(url))}
          busyLabel="Publishing"
          onAction={async () => {
            try {
              if (!entry) return false;
              const listing = await publishClip(entry, language, url);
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
          <select value={clip?.id ?? ""} onChange={(e) => (setChosen(e.target.value), setUrl(""))}>
            {choices.map((c) => (
              <option key={c.clip.id} value={c.clip.id}>
                {c.clip.title} ({c.video ? "Video file" : "YouTube"})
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
      {isFile && !problem && entry && (
        <ol className="steps">
          <li>
            <b>Download the Clip file</b>
            <p className="small muted">It's your video with the script inside. If you've edited the Clip since you last downloaded it, download it again.</p>
            <Button icon={ArrowDownTrayIcon} onClick={() => void downloadClip(entry)}>
              Download file
            </Button>
          </li>
          <li>
            <b>Put it on Google Drive or Dropbox</b>
            <p className="small muted">Let anyone with the link open it. Mouthful doesn't store videos, so the Clip works for as long as you keep it there.</p>
          </li>
          <li>
            <b>Paste its link</b>
            <LinkField key={entry.clip.id} titled value={url} onChange={setUrl} />
          </li>
        </ol>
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
      <p className="muted small">Anyone can see this script{isFile ? " and a picture from the video," : ""} and add a copy. It's shown with your name, {name}, and your avatar. You can remove it later, but people keep the copies they added.</p>
    </Sheet>
  );
}
