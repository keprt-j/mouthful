"use client";

import { ArrowLeftIcon, ArrowRightStartOnRectangleIcon, ChevronRightIcon, FilmIcon, GlobeAltIcon, PencilIcon, TrashIcon } from "@heroicons/react/24/solid";
import { IconBrandDiscordFilled, IconBrandGoogleFilled } from "@tabler/icons-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { AvatarStudio } from "@/components/AvatarStudio";
import { ClipArt } from "@/components/Clips";
import { BigName, PersonaForm } from "@/components/Persona";
import { ConfirmField } from "@/components/ui/bits";
import { ActionButton, Button } from "@/components/ui/Button";
import { Menu } from "@/components/ui/Menu";
import { leaveFast, spring } from "@/components/ui/motionPresets";
import { Sheet } from "@/components/ui/Sheet";
import { IconButton } from "@/components/ui/Tip";
import { useToasts } from "@/components/ui/Toasts";
import type { Clip } from "@/game/types";
import { accountFetch, deleteAccount, forgetVoice, lastService, myVoices, savePersona, signIn, signOut, useAccount, type Account, type Provider } from "@/lib/account";
import { NAME_MAX, tidyName, type Persona } from "@/lib/accountName";
import { lastName } from "@/lib/mediaSession";
import { useMyClips } from "@/lib/useClips";
import { useMyWorkshop } from "@/lib/useWorkshop";

type SignedIn = Extract<Account, { state: "in" }>;

interface DubCard {
  id: string;
  title: string;
  voices: string[];
  madeAt: string;
  clip: Clip;
}

const names = (list: string[]) => (list.length ? `Voiced by ${new Intl.ListFormat("en").format(list)}` : "No voices left in it");
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export default function AccountPage() {
  const account = useAccount();
  const [deleting, setDeleting] = useState(false);
  /** Roll the letters of a name that has just been picked, but not one that was already there. */
  const [fresh, setFresh] = useState(false);
  /** Holds the naming step open until its button has shown the check. */
  const [naming, setNaming] = useState(false);
  const unnamed = account.state === "in" && !account.picked;
  const settingUp = account.state === "in" && (unnamed || naming);
  useEffect(() => {
    if (unnamed) setNaming(true);
    else if (account.state === "out") setNaming(false);
  }, [unnamed, account.state]);

  // Drop leftover error text from the address. Leave `code` until the session has used it.
  useEffect(() => {
    if (account.state === "loading") return;
    const q = new URLSearchParams(location.search);
    if (q.has("code")) return;
    if (location.search || location.hash) history.replaceState(null, "", location.pathname);
  }, [account.state]);

  return (
    <main className={account.state === "out" || settingUp ? "narrow" : undefined}>
      <header className="bar">
        <a className="icon-btn" href="/" aria-label="Back to start">
          <ArrowLeftIcon className="icon-m" aria-hidden="true" />
        </a>
        <h1>Account</h1>
        {account.state === "in" && (
          <Menu
            label="Account menu"
            items={[
              { id: "out", label: "Sign out", icon: ArrowRightStartOnRectangleIcon, onSelect: () => void signOut() },
              { id: "delete", label: "Delete account forever", icon: TrashIcon, danger: true, onSelect: () => setDeleting(true) },
            ]}
          />
        )}
      </header>

      {account.state === "loading" && <ProfileSkeleton />}
      {account.state === "off" && <p className="muted">Accounts aren't available on this server. Playing works without one.</p>}
      {account.state === "out" && <SignIn problem={account.problem} />}
      {settingUp && <PickName account={account} onSaved={() => (setFresh(true), setNaming(false))} />}
      {account.state === "in" && !settingUp && (
        <>
          <Profile account={account} fresh={fresh} />
          <SavedClips />
          <PublishedClips />
          <Dubs />
        </>
      )}
      <Voices />

      {account.state === "in" && <DeleteAccount open={deleting} name={account.name} onClose={() => setDeleting(false)} />}
    </main>
  );
}

/** The profile's shape, so nothing jumps when we know who it is. */
function ProfileSkeleton() {
  return (
    <div className="persona is-skeleton" aria-busy="true" aria-label="Checking who's signed in">
      <span className="bone persona-look" />
      <span className="persona-body">
        <span className="bone bone-name" />
        <span className="bone bone-short" />
      </span>
    </div>
  );
}

const SERVICES = [
  { id: "google", name: "Google", icon: IconBrandGoogleFilled },
  { id: "discord", name: "Discord", icon: IconBrandDiscordFilled },
] as const;

function SignIn({ problem }: { problem?: string }) {
  const { toast } = useToasts();
  const [last] = useState(lastService);
  const [look, setLook] = useState(4);
  // The shape keeps changing, because the avatar is something you'll get to pick.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setLook((n) => n + 1), 2600);
    return () => window.clearInterval(timer);
  }, []);
  const go = (provider: Provider) => async () => {
    try {
      await signIn(provider);
      // The page is on its way out, so keep the button busy until it goes.
      await new Promise((r) => window.setTimeout(r, 8000));
    } catch (err) {
      toast({ text: err instanceof Error ? err.message : "Couldn't start signing in. Try again.", tone: "bad" });
    }
    return false;
  };
  return (
    <section className="gate">
      <div className="panel gate-card">
        <Avatar look={look} size={72} />
        <div>
          <h2>Sign in to Mouthful</h2>
          <p className="muted">Your Clip scripts on every device, and your Dubs kept after the Room closes.</p>
        </div>
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        <div className="gate-choices">
          {SERVICES.map(({ id, name, icon }) => (
            <div key={id} className="gate-choice">
              <ActionButton block look={(last ?? "google") === id ? "main" : "soft"} icon={icon} busyLabel={`Opening ${name}`} onAction={go(id)}>
                Continue with {name}
              </ActionButton>
              {last === id && <span className="gate-last">Last used</span>}
            </div>
          ))}
        </div>
        <p className="muted small">New here? The same buttons make your account.</p>
      </div>
      <p className="muted small gate-foot">
        You never need an account to play. By signing in you agree to the <a href="/rules">Rules</a> and <a href="/privacy">Privacy</a> pages.
      </p>
    </section>
  );
}

/** The step after a first sign-in. Google hands over a real name, so nobody should be stuck with it. */
function PickName({ account, onSaved }: { account: SignedIn; onSaved: () => void }) {
  const [start] = useState<Persona>(() => ({ name: [...tidyName(lastName() || account.name)].slice(0, NAME_MAX).join(""), look: account.look }));
  return (
    <motion.section className="gate" initial={{ opacity: 0, x: 44 }} animate={{ opacity: 1, x: 0 }} transition={spring}>
      <div className="panel gate-card">
        <div>
          <h2>You're in. What should we call you?</h2>
          <p className="muted">
            This is your name on Mouthful, not the one from {account.services[0] ?? "your sign-in"}. Shape your avatar and pick its colors, or shuffle for a new one.
          </p>
        </div>
        <PersonaForm start={start} saveLabel="Save and continue" onSaved={onSaved} />
      </div>
      <p className="muted small gate-foot">You can change both later.</p>
    </motion.section>
  );
}

function Profile({ account, fresh }: { account: SignedIn; fresh: boolean }) {
  const { toast } = useToasts();
  const [editing, setEditing] = useState(false);
  const [shaping, setShaping] = useState(false);
  const [changes, setChanges] = useState(fresh ? 1 : 0);
  const pencil = useRef<HTMLSpanElement>(null);
  const stop = useCallback(() => {
    setEditing(false);
    // Put the keyboard back where it was.
    requestAnimationFrame(() => pencil.current?.querySelector("button")?.focus({ preventScroll: true }));
  }, []);
  const before: Persona = { name: account.name, look: account.look, ...(account.avatar && { avatar: account.avatar }) };
  const changed = (now: Persona) => {
    setChanges((n) => n + 1);
    toast({
      text: now.name === before.name ? "Avatar changed" : `You're now ${now.name}`,
      tone: "good",
      ms: 7000,
      action: {
        label: "Undo",
        run: () =>
          void savePersona(before).then(
            () => setChanges((n) => n + 1),
            () => toast({ text: "Couldn't change it back. Try again.", tone: "bad" }),
          ),
      },
    });
  };

  if (editing) {
    return (
      <PersonaForm
        start={before}
        saveLabel="Save"
        onCancel={stop}
        onSaved={(now) => {
          stop();
          changed(now);
        }}
      />
    );
  }
  return (
    <section className="persona">
      <button type="button" className="persona-look is-picking" onClick={() => setShaping(true)} aria-label="Customize avatar">
        <Avatar look={account.look} avatar={account.avatar} />
        <span className="persona-look-word" aria-hidden="true">
          Customize
        </span>
      </button>
      <AvatarStudio
        open={shaping}
        look={account.look}
        avatar={account.avatar}
        doneLabel="Save avatar"
        saves
        onClose={() => setShaping(false)}
        onDone={async (avatar) => {
          if (!avatar) {
            setShaping(false);
            return false;
          }
          const now = { ...before, avatar };
          try {
            await savePersona(now);
          } catch (err) {
            toast({ text: err instanceof Error ? err.message : "Couldn't save your avatar. Try again.", tone: "bad" });
            return false;
          }
          // Long enough to see the check.
          window.setTimeout(() => {
            setShaping(false);
            changed(now);
          }, 420);
        }}
      />
      <div className="persona-body">
        <span className="persona-name">
          <BigName key={`${account.name}-${changes}`} name={account.name} roll={changes > 0} />
          <span ref={pencil}>
            <IconButton label="Change name" icon={PencilIcon} onClick={() => setEditing(true)} />
          </span>
        </span>
        {account.services.length > 0 && <p className="muted small">Signs in with {new Intl.ListFormat("en").format(account.services)}</p>}
      </div>
    </section>
  );
}

function DeleteAccount({ open, name, onClose }: { open: boolean; name: string; onClose: () => void }) {
  const { toast } = useToasts();
  const [typed, setTyped] = useState("");
  useEffect(() => {
    if (open) setTyped("");
  }, [open]);
  const matches = tidyName(typed).toLowerCase() === tidyName(name).toLowerCase();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Delete your account?"
      footer={
        <ActionButton
          block
          disabled={!matches}
          busyLabel="Deleting"
          onAction={async () => {
            try {
              await deleteAccount();
            } catch (err) {
              toast({ text: err instanceof Error ? err.message : "Couldn't delete your account. Try again.", tone: "bad" });
              return false;
            }
            onClose();
            toast({ text: "Your account is deleted" });
          }}
        >
          Delete account
        </ActionButton>
      }
    >
      <p>Your saved Clip scripts and anything you published to the Workshop go, and so do your Dubs, unless somebody else kept them too. This can't be undone.</p>
      <p className="muted">Clips in this browser stay here.</p>
      <ConfirmField word={name} verb="delete it" value={typed} onChange={setTyped} matches={matches} />
    </Sheet>
  );
}

/** One wide target. The count is there at a glance, and the Clips are one press away. */
function SavedClips() {
  const { mine, loaded, offline } = useMyClips();
  const away = mine.filter((m) => m.elsewhere).length;
  const note = !loaded
    ? <span className="bone bone-note" role="status" aria-label="Loading your Clips" />
    : offline
      ? "Your account's Clips didn't load, so this only counts this browser's"
      : mine.length === 0
        ? "None yet. Clips you make are saved here as scripts"
        : `${mine.length} saved${away ? `, ${away} with the video on another device` : ""}`;
  return (
    <a className="panel row-link" href="/clips">
      <FilmIcon className="icon-m" aria-hidden="true" />
      <span className="grow">
        <b>My Clips</b>
        <small className="muted">{note}</small>
      </span>
      <ChevronRightIcon className="icon-s row-link-go" aria-hidden="true" />
    </a>
  );
}

function PublishedClips() {
  const { published } = useMyWorkshop();
  if (!published) return null;
  const n = published.listings.length;
  return (
    <a className="panel row-link" href={n ? "/workshop?mine" : "/workshop"}>
      <GlobeAltIcon className="icon-m" aria-hidden="true" />
      <span className="grow">
        <b>Workshop</b>
        <small className="muted">{n ? `${n} published by you` : "Find Clips other players made, or publish your own"}</small>
      </span>
      <ChevronRightIcon className="icon-s row-link-go" aria-hidden="true" />
    </a>
  );
}

function Dubs() {
  const { mine } = useMyClips();
  const { toast, undoable } = useToasts();
  const [dubs, setDubs] = useState<DubCard[] | null>(null);
  const [failed, setFailed] = useState(false);
  /** Deleted on screen, and in the account once Undo has run out. */
  const [leaving, setLeaving] = useState<string[]>([]);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setDubs((await accountFetch<{ dubs: DubCard[] }>("/api/account/dubs")).dubs);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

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
        Your Dubs {shown && shown.length > 0 && <span className="count">{shown.length}</span>}
      </h2>
      {failed && (
        <div className="panel split">
          <p className="muted">Your Dubs didn't load.</p>
          <Button onClick={() => void load()}>Try again</Button>
        </div>
      )}
      {!dubs && !failed && (
        <div className="dub-grid" aria-busy="true" aria-label="Loading your Dubs">
          {[0, 1, 2].map((i) => (
            <span key={i} className="clip-card is-skeleton">
              <span className="clip-art" />
              <span className="bone" />
              <span className="bone bone-short" />
            </span>
          ))}
        </div>
      )}
      {shown?.length === 0 && leaving.length === 0 && (
        <div className="panel empty is-open">
          <h3>No Dubs yet</h3>
          <p className="muted">After a Dub plays, press Keep this Dub on your own device before the Room closes. It lands here.</p>
        </div>
      )}
      {shown && shown.length > 0 && (
        <ul className="dub-grid">
          <AnimatePresence mode="popLayout">
            {shown.map((dub, i) => (
              <motion.li key={dub.id} layout className="dub-card" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1, transition: { ...spring, delay: Math.min(i, 8) * 0.04 } }} exit={{ opacity: 0, scale: 0.94, transition: leaveFast }} transition={spring}>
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

/** Dubs somebody kept with this browser's voice in them. Works signed out, because the voice is theirs either way. */
function Voices() {
  const { toast, undoable } = useToasts();
  const [found, setFound] = useState<Omit<DubCard, "clip">[]>([]);
  const [leaving, setLeaving] = useState<string[]>([]);
  const load = useCallback(async () => {
    const dubs = myVoices();
    if (!dubs.length) return setFound([]);
    const res = await fetch("/api/voices", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ dubs }) }).catch(() => null);
    if (res?.ok) setFound((await res.json()).dubs);
  }, []);
  useEffect(() => void load(), [load]);

  const back = (id: string) => setLeaving((ids) => ids.filter((other) => other !== id));
  function remove(dub: Omit<DubCard, "clip">) {
    setLeaving((ids) => [...ids, dub.id]);
    undoable(
      `Your voice is leaving “${dub.title}”`,
      () => {
        const claim = myVoices().find((v) => v.id === dub.id);
        void fetch("/api/voices/remove", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify(claim ?? {}) })
          .catch(() => null)
          .then((res) => {
            if (res?.ok) {
              forgetVoice(dub.id);
              setFound((list) => list.filter((d) => d.id !== dub.id));
            } else toast({ text: `Couldn't remove your voice from “${dub.title}”. Try again.`, tone: "bad" });
            back(dub.id);
          });
      },
      () => back(dub.id),
    );
  }
  const shown = found.filter((dub) => !leaving.includes(dub.id));
  if (!shown.length) return null;

  return (
    <section className="stack">
      <h2 className="sticky-title">
        Your voice <span className="count">{shown.length}</span>
      </h2>
      <p className="muted">
        People kept these Dubs with a voice recorded in this browser. Removing yours deletes it for everyone who kept the Dub, and those lines go back to the original audio. It can't reach a video somebody already downloaded.
      </p>
      <ul className="voice-list">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((dub) => (
            <motion.li key={dub.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: leaveFast }} transition={spring}>
              <span className="grow">
                <b>{dub.title}</b>
                <small className="muted">
                  {names(dub.voices)}, {day(dub.madeAt)}
                </small>
              </span>
              <Button onClick={() => remove(dub)}>Remove my voice</Button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
