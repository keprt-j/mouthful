"use client";

import { ArrowLeftIcon, HandThumbUpIcon, PlusIcon } from "@heroicons/react/24/solid";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AccountLink } from "@/components/AccountLink";
import { ClipArt, ClipProblem, ClipSource } from "@/components/Clips";
import { ActionButton, Button } from "@/components/ui/Button";
import { leaveFast, spring } from "@/components/ui/motionPresets";
import { Sheet } from "@/components/ui/Sheet";
import { useToasts } from "@/components/ui/Toasts";
import { useAccount } from "@/lib/account";
import { fileSize } from "@/lib/clipFile";
import { clockTime } from "@/lib/roomCode";
import { useMyClips } from "@/lib/useClips";
import {
  addToMyClips,
  AGE_RATINGS,
  browseWorkshop,
  languageName,
  LANGUAGES,
  myPublished,
  openPack,
  publishClip,
  publishPack,
  REPORT_REASONS,
  reportListing,
  unpublishClip,
  unpublishPack,
  upvoteListing,
  type WorkshopListing,
  type WorkshopPack,
} from "@/lib/workshop";
import { isYoutubeClipUrl } from "@/lib/youtubeClip";

export default function WorkshopPage() {
  const account = useAccount();
  const { mine } = useMyClips();
  const { toast } = useToasts();
  const [q, setQ] = useState("");
  const [language, setLanguage] = useState("");
  const [age, setAge] = useState("");
  const [kind, setKind] = useState("");
  const [roles, setRoles] = useState("");
  const [length, setLength] = useState("");
  const [sort, setSort] = useState("newest");
  const [mature, setMature] = useState(false);
  const [listings, setListings] = useState<WorkshopListing[] | null>(null);
  const [packs, setPacks] = useState<WorkshopPack[]>([]);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<WorkshopListing | null>(null);
  const [pack, setPack] = useState<WorkshopPack | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [packing, setPacking] = useState(false);
  const [minePublished, setMinePublished] = useState<WorkshopListing[]>([]);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const found = await browseWorkshop({ q, language, age, kind, roles, length, sort, mature });
      setListings(found.listings);
      setPacks(found.packs);
    } catch {
      setFailed(true);
    }
  }, [q, language, age, kind, roles, length, sort, mature]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("publish")) setPublishing(true);
  }, []);

  useEffect(() => {
    if (account.state !== "in") return setMinePublished([]);
    void myPublished().then((found) => setMinePublished(found.listings), () => setMinePublished([]));
  }, [account.state, listings]);

  const youtubeMine = useMemo(() => mine.filter((entry) => isYoutubeClipUrl(entry.clip.videoUrl) && !entry.elsewhere), [mine]);
  const fileMine = useMemo(() => mine.filter((entry) => entry.video && !entry.elsewhere), [mine]);

  return (
    <main>
      <header className="bar clips-bar">
        <a className="icon-btn" href="/" aria-label="Back to start">
          <ArrowLeftIcon className="icon-m" aria-hidden="true" />
        </a>
        <h1>Workshop</h1>
        <span className="row">
          {account.state === "in" && (
            <Button look="soft" onClick={() => setPacking(true)}>
              Make a Pack
            </Button>
          )}
          <Button look="main" icon={PlusIcon} onClick={() => setPublishing(true)}>
            Publish a Clip
          </Button>
        </span>
        <AccountLink />
      </header>
      <p className="muted">Clips other people made. Add one to My Clips and it's ready in every Room you join. YouTube Clips are Scripts. A Video file Clip downloads from wherever its maker keeps it.</p>

      <form
        className="workshop-filters"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <label>
          Search
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, Role, or name" />
        </label>
        <label>
          Language
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="">Any</option>
            {LANGUAGES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Age rating
          <select value={age} onChange={(e) => setAge(e.target.value)}>
            <option value="">Any</option>
            {AGE_RATINGS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Video
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Any</option>
            <option value="youtube">YouTube</option>
            <option value="file">Video file</option>
          </select>
        </label>
        <label>
          Roles
          <select value={roles} onChange={(e) => setRoles(e.target.value)}>
            <option value="">Any</option>
            <option value="1">1 Role</option>
            <option value="2-4">2 to 4 Roles</option>
            <option value="5+">5 or more</option>
          </select>
        </label>
        <label>
          Length
          <select value={length} onChange={(e) => setLength(e.target.value)}>
            <option value="">Any</option>
            <option value="short">Under 1 minute</option>
            <option value="medium">1 to 3:30</option>
            <option value="long">Over 3:30</option>
          </select>
        </label>
        <label>
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest</option>
            <option value="top">Most upvoted</option>
          </select>
        </label>
        <label className="workshop-mature">
          <input type="checkbox" checked={mature} onChange={(e) => setMature(e.target.checked)} />
          Show 18+
        </label>
      </form>

      {failed && (
        <div className="panel split">
          <p className="muted">The Workshop didn't load.</p>
          <Button onClick={() => void load()}>Try again</Button>
        </div>
      )}
      {!listings && !failed && (
        <div className="dub-grid" aria-busy="true" aria-label="Loading the Workshop">
          {[0, 1, 2].map((i) => (
            <span key={i} className="clip-card is-skeleton">
              <span className="clip-art" />
              <span className="bone" />
              <span className="bone bone-short" />
            </span>
          ))}
        </div>
      )}

      {packs.length > 0 && (
        <section className="stack">
          <h2>Packs</h2>
          <ul className="workshop-packs">
            {packs.map((item) => (
              <li key={item.id}>
                <button type="button" className="row-link" onClick={() => void openPack(item.id).then(setPack, () => toast({ text: "That Pack didn't open.", tone: "bad" }))}>
                  <span className="grow">
                    <b>{item.title}</b>
                    <small className="muted">
                      {item.listingIds.length} Clips, {item.ownerName}, {languageName(item.language)}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {listings?.length === 0 && (
        <section className="panel empty">
          <h2>{q || language || age || kind || roles || length ? "No Clips match" : "Nothing published yet"}</h2>
          <p className="muted">
            {q || language || age || kind || roles || length
              ? "Try a different search or filter."
              : "Publish a YouTube Clip from My Clips, or wait until someone else does. Anyone can browse. Publishing needs an Account."}
          </p>
        </section>
      )}

      {listings && listings.length > 0 && (
        <section className="stack">
          <h2 className="sticky-title">
            Clips <span className="count">{listings.length}</span>
          </h2>
        <ul className="dub-grid">
          <AnimatePresence mode="popLayout">
            {listings.map((listing, i) => (
              <motion.li
                key={listing.id}
                layout
                className="workshop-card"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0, transition: { ...spring, delay: Math.min(i, 8) * 0.03 } }}
                exit={{ opacity: 0, transition: leaveFast }}
                transition={spring}
              >
                <button type="button" className="clip-card" onClick={() => setOpen(listing)}>
                  <span className="clip-card-top">
                    <ClipArt clip={listing.clip} />
                    <span className="clip-time">{clockTime(listing.clip.durationMs)}</span>
                  </span>
                  <span className="clip-name">{listing.clip.title}</span>
                  <span className="clip-meta">
                    <ClipSource clip={listing.kind === "youtube" ? listing.clip : { ...listing.clip, videoUrl: "" }} />
                    {listing.clip.roles.length} {listing.clip.roles.length === 1 ? "Role" : "Roles"}
                    {listing.ageRating !== "all" && <b className="age">{listing.ageRating}</b>}
                    <span>{languageName(listing.language)}</span>
                  </span>
                </button>
                <ClipProblem clip={listing.clip} />
                <span className="dub-card-foot">
                  <small className="muted">
                    {listing.ownerName}
                    {listing.kind === "file" ? `, ${fileSize(listing.fileBytes)}` : ""}
                    {listing.version > 1 ? `, version ${listing.version}` : ""}
                  </small>
                  <Button
                    look="plain"
                    icon={HandThumbUpIcon}
                    aria-label={`Upvote ${listing.clip.title}, ${listing.upvotes}`}
                    onClick={() =>
                      void upvoteListing(listing.id).then(
                        (done) =>
                          setListings((list) => list?.map((item) => (item.id === listing.id ? { ...item, upvotes: done.upvotes } : item)) ?? null),
                        (err) => toast({ text: err instanceof Error ? err.message : "Couldn't upvote.", tone: "bad" }),
                      )
                    }
                  >
                    {listing.upvotes}
                  </Button>
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        </section>
      )}

      {minePublished.length > 0 && (
        <section className="stack">
          <h2>Your published Clips</h2>
          <ul className="voice-list">
            {minePublished.map((listing) => (
              <li key={listing.id}>
                <span className="grow">
                  <b>{listing.clip.title}</b>
                  <small className="muted">
                    Version {listing.version}
                    {listing.hidden ? ", hidden after reports" : ""}
                  </small>
                </span>
                <Button
                  onClick={() =>
                    void unpublishClip(listing.id).then(
                      () => {
                        toast({ text: `Removed “${listing.clip.title}” from the Workshop` });
                        void load();
                      },
                      (err) => toast({ text: err instanceof Error ? err.message : "Couldn't remove it.", tone: "bad" }),
                    )
                  }
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ListingSheet listing={open} onClose={() => setOpen(null)} onChanged={() => void load()} mine={account.state === "in" && open?.owner === account.id} />
      <PackSheet pack={pack} onClose={() => setPack(null)} onOpen={setOpen} mine={account.state === "in" && pack?.owner === account.id} onRemoved={() => { setPack(null); void load(); }} />
      <PublishSheet open={publishing} youtube={youtubeMine} files={fileMine} onClose={() => setPublishing(false)} onPublished={() => { setPublishing(false); void load(); }} signedIn={account.state === "in"} accountsOn={account.state !== "off"} />
      <PackMakeSheet open={packing} listings={minePublished} onClose={() => setPacking(false)} onPublished={() => { setPacking(false); void load(); }} />
    </main>
  );
}

function ListingSheet({
  listing,
  onClose,
  onChanged,
  mine,
}: {
  listing: WorkshopListing | null;
  onClose: () => void;
  onChanged: () => void;
  mine: boolean;
}) {
  const { toast } = useToasts();
  const [reason, setReason] = useState("age");
  if (!listing) return <Sheet open={false} onClose={onClose} title="Clip">{null}</Sheet>;
  return (
    <Sheet
      open
      onClose={onClose}
      title={listing.clip.title}
      footer={
        <ActionButton
          block
          busyLabel="Adding"
          onAction={async () => {
            try {
              await addToMyClips(listing);
              toast({ text: `Added “${listing.clip.title}” to My Clips`, tone: "good" });
              onClose();
            } catch (err) {
              toast({ text: err instanceof Error ? err.message : "Couldn't add that Clip.", tone: "bad" });
              return false;
            }
          }}
        >
          Add to My Clips
        </ActionButton>
      }
    >
      <ClipArt clip={listing.clip} />
      <p className="clip-meta">
        <ClipSource clip={listing.kind === "youtube" ? listing.clip : { ...listing.clip, videoUrl: "" }} />
        {listing.clip.roles.length} {listing.clip.roles.length === 1 ? "Role" : "Roles"}
      </p>
      <p className="muted">
        {listing.ownerName}, {languageName(listing.language)}, {listing.ageRating === "all" ? "Everyone" : listing.ageRating}
        {listing.kind === "file" ? `, ${fileSize(listing.fileBytes)}` : ""}
      </p>
      {listing.kind === "file" && listing.fileUrl && (
        <p>
          <a href={listing.fileUrl} rel="noreferrer">
            Download the Clip file
          </a>
        </p>
      )}
      {listing.changeNote && <p className="muted">Version {listing.version}: {listing.changeNote}</p>}
      <ClipProblem clip={listing.clip} />
      {!mine && (
        <div className="stack">
          <label>
            Report
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {REPORT_REASONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <Button
            onClick={() =>
              void reportListing(listing.id, reason).then(
                () => {
                  toast({ text: "Thanks. That report is in." });
                  onChanged();
                  onClose();
                },
                (err) => toast({ text: err instanceof Error ? err.message : "Couldn't send that report.", tone: "bad" }),
              )
            }
          >
            Send report
          </Button>
        </div>
      )}
    </Sheet>
  );
}

function PackSheet({
  pack,
  onClose,
  onOpen,
  mine,
  onRemoved,
}: {
  pack: WorkshopPack | null;
  onClose: () => void;
  onOpen: (listing: WorkshopListing) => void;
  mine: boolean;
  onRemoved: () => void;
}) {
  const { toast } = useToasts();
  if (!pack) return <Sheet open={false} onClose={onClose} title="Pack">{null}</Sheet>;
  return (
    <Sheet open onClose={onClose} title={pack.title}>
      <p className="muted">
        {pack.ownerName}, {pack.listings?.length ?? pack.listingIds.length} Clips
      </p>
      <ul className="voice-list">
        {(pack.listings ?? []).map((listing) => (
          <li key={listing.id}>
            <button type="button" className="quiet-link grow" onClick={() => onOpen(listing)}>
              {listing.clip.title}
            </button>
            <ActionButton
              look="soft"
              busyLabel="Adding"
              onAction={async () => {
                try {
                  await addToMyClips(listing);
                  toast({ text: `Added “${listing.clip.title}” to My Clips`, tone: "good" });
                } catch (err) {
                  toast({ text: err instanceof Error ? err.message : "Couldn't add that Clip.", tone: "bad" });
                  return false;
                }
              }}
            >
              Add to My Clips
            </ActionButton>
          </li>
        ))}
      </ul>
      {mine && (
        <Button
          onClick={() =>
            void unpublishPack(pack.id).then(
              () => {
                toast({ text: `Removed “${pack.title}”` });
                onRemoved();
              },
              (err) => toast({ text: err instanceof Error ? err.message : "Couldn't remove that Pack.", tone: "bad" }),
            )
          }
        >
          Remove Pack
        </Button>
      )}
    </Sheet>
  );
}

function PublishSheet({
  open,
  youtube,
  files,
  onClose,
  onPublished,
  signedIn,
  accountsOn,
}: {
  open: boolean;
  youtube: { clip: { id: string; title: string; videoUrl: string } }[];
  files: { clip: { id: string; title: string }; video?: Blob; stem?: Blob }[];
  onClose: () => void;
  onPublished: () => void;
  signedIn: boolean;
  accountsOn: boolean;
}) {
  const { toast } = useToasts();
  const [clipId, setClipId] = useState("");
  const [language, setLanguage] = useState("en");
  const [ageRating, setAgeRating] = useState("all");
  const [fileUrl, setFileUrl] = useState("");
  const [changeNote, setChangeNote] = useState("");
  const chosenYoutube = youtube.find((entry) => entry.clip.id === clipId);
  const chosenFile = files.find((entry) => entry.clip.id === clipId);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Publish a Clip"
      footer={
        signedIn ? (
          <ActionButton
            block
            disabled={!clipId}
            busyLabel="Publishing"
            onAction={async () => {
              const entry = [...youtube, ...files].find((item) => item.clip.id === clipId);
              if (!entry) return false;
              try {
                await publishClip({
                  clip: entry.clip,
                  language,
                  ageRating,
                  changeNote,
                  ...(chosenFile ? { fileUrl, fileBytes: (chosenFile.video?.size ?? 0) + (chosenFile.stem?.size ?? 0) } : {}),
                });
                toast({ text: `Published “${entry.clip.title}”`, tone: "good" });
                onPublished();
              } catch (err) {
                toast({ text: err instanceof Error ? err.message : "Couldn't publish.", tone: "bad" });
                return false;
              }
            }}
          >
            Publish
          </ActionButton>
        ) : undefined
      }
    >
      {!accountsOn && <p>Publishing needs an Account, and accounts aren't set up on this server.</p>}
      {accountsOn && !signedIn && (
        <p>
          Publishing needs an Account. <a href="/account">Sign in</a> first. Anyone can still browse and add Clips.
        </p>
      )}
      {signedIn && youtube.length === 0 && files.length === 0 && <p className="muted">Make a Clip first, then publish it from here.</p>}
      {signedIn && (youtube.length > 0 || files.length > 0) && (
        <div className="stack">
          <label>
            Clip
            <select value={clipId} onChange={(e) => setClipId(e.target.value)}>
              <option value="">Choose a Clip</option>
              {youtube.map((entry) => (
                <option key={entry.clip.id} value={entry.clip.id}>
                  {entry.clip.title} (YouTube)
                </option>
              ))}
              {files.map((entry) => (
                <option key={entry.clip.id} value={entry.clip.id}>
                  {entry.clip.title} (Video file)
                </option>
              ))}
            </select>
          </label>
          <label>
            Language
            <select value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Age rating
            <select value={ageRating} onChange={(e) => setAgeRating(e.target.value)}>
              {AGE_RATINGS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          {chosenFile && (
            <label>
              Link to the Clip file
              <input value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} placeholder="https://" />
            </label>
          )}
          {chosenYoutube && <p className="muted">Only the Script is published. The video stays on YouTube.</p>}
          {chosenFile && <p className="muted">Mouthful does not host the video. Put the Clip file somewhere people can download it, and paste that https link.</p>}
          <label>
            What changed
            <input value={changeNote} onChange={(e) => setChangeNote(e.target.value)} placeholder="Optional, for a new version" />
          </label>
        </div>
      )}
    </Sheet>
  );
}

function PackMakeSheet({
  open,
  listings,
  onClose,
  onPublished,
}: {
  open: boolean;
  listings: WorkshopListing[];
  onClose: () => void;
  onPublished: () => void;
}) {
  const { toast } = useToasts();
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [language, setLanguage] = useState("en");
  const [ageRating, setAgeRating] = useState("all");
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Make a Pack"
      footer={
        <ActionButton
          block
          disabled={picked.length < 2 || title.trim().length < 2}
          busyLabel="Publishing"
          onAction={async () => {
            try {
              await publishPack({ title, listingIds: picked, language, ageRating });
              toast({ text: `Published “${title}”`, tone: "good" });
              onPublished();
            } catch (err) {
              toast({ text: err instanceof Error ? err.message : "Couldn't publish that Pack.", tone: "bad" });
              return false;
            }
          }}
        >
          Publish Pack
        </ActionButton>
      }
    >
      {listings.length < 2 ? (
        <p className="muted">Publish at least two Clips, then gather them into a Pack.</p>
      ) : (
        <div className="stack">
          <label>
            Name
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Language
            <select value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Age rating
            <select value={ageRating} onChange={(e) => setAgeRating(e.target.value)}>
              {AGE_RATINGS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <ul className="voice-list">
            {listings.map((listing) => (
              <li key={listing.id}>
                <label className="workshop-mature">
                  <input
                    type="checkbox"
                    checked={picked.includes(listing.id)}
                    onChange={(e) => setPicked((ids) => (e.target.checked ? [...ids, listing.id] : ids.filter((id) => id !== listing.id)))}
                  />
                  {listing.clip.title}
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}
