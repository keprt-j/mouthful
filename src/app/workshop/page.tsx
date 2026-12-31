"use client";

import { ArrowLeftIcon, ArrowUpTrayIcon, FlagIcon, MagnifyingGlassIcon } from "@heroicons/react/24/solid";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccountLink } from "@/components/AccountLink";
import { count, LanguageSelect, ListingCard, ListingSheet, PublishSheet, said } from "@/components/Workshop";
import { Odometer, Segmented } from "@/components/ui/bits";
import { ActionButton, Button, LinkButton } from "@/components/ui/Button";
import { leaveFast, spring } from "@/components/ui/motionPresets";
import { useToasts } from "@/components/ui/Toasts";
import { accountFetch, openFetch, useAccount } from "@/lib/account";
import { useMyClips } from "@/lib/useClips";
import { useMyWorkshop } from "@/lib/useWorkshop";
import { isListingId, PAGE_SIZE, type Listing, type ListingPage, type Source } from "@/lib/workshop";
import type { StoredClip } from "@/lib/clipLibrary";
import { canPublish } from "@/lib/workshopFiles";

export default function WorkshopPage() {
  const account = useAccount();
  const { toast, undoable } = useToasts();
  const { mine, restore } = useMyClips();
  const { published, failed: mineFailed, refresh } = useMyWorkshop();
  const [view, setView] = useState<"all" | "mine">("all");
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [language, setLanguage] = useState("");
  const [source, setSource] = useState<Source | "">("");
  const [ready, setReady] = useState(false);
  const [found, setFound] = useState<ListingPage | null>(null);
  const [pages, setPages] = useState(1);
  const [failed, setFailed] = useState<string | null>(null);
  const [open, setOpen] = useState<Listing | null>(null);
  const [publishing, setPublishing] = useState(false);
  /** Gone from the screen now, and from the Workshop once Undo has run out. */
  const [leaving, setLeaving] = useState<string[]>([]);
  const asked = useRef(0);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("mine")) setView("mine");
    setReady(true);
    const id = params.get("clip");
    if (isListingId(id)) {
      openFetch<Listing>(`/api/workshop/${id}`).then(setOpen, (err) => toast({ text: said(err, "That Clip didn't open."), tone: "bad" }));
      history.replaceState(null, "", location.pathname);
    }
  }, [toast]);

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(typed.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [typed]);

  const fetchPage = useCallback(
    (page: number) => openFetch<ListingPage>(`/api/workshop?${new URLSearchParams({ q, language, source, page: String(page) })}`),
    [q, language, source],
  );
  const load = useCallback(async () => {
    const turn = ++asked.current;
    setFailed(null);
    try {
      const next = await fetchPage(0);
      if (turn !== asked.current) return;
      setFound(next);
      setPages(1);
    } catch (err) {
      if (turn === asked.current) setFailed(said(err, "The Workshop didn't load."));
    }
  }, [fetchPage]);
  const signedIn = account.state === "in";
  useEffect(() => {
    if (ready) void load();
  }, [ready, load, signedIn]);

  async function more() {
    const turn = asked.current;
    try {
      const next = await fetchPage(pages);
      if (turn !== asked.current) return;
      setFound((f) => f && { ...next, listings: [...f.listings, ...next.listings.filter((l) => !f.listings.some((o) => o.id === l.id))] });
      setPages((n) => n + 1);
    } catch (err) {
      toast({ text: said(err, "More Clips didn't load. Try again."), tone: "bad" });
      return false;
    }
  }

  const added = new Set(mine.flatMap((m) => m.clip.workshopId ?? []));
  const out = new Set(published?.listings.map((l) => l.sourceId));
  const choices = mine.filter((m) => canPublish(m) && !out.has(m.clip.id));

  async function add(entry: StoredClip) {
    try {
      await restore(entry);
    } catch (err) {
      toast({ text: said(err, "Couldn't add this Clip. Try again."), tone: "bad" });
      throw err;
    }
    toast({ text: `“${entry.clip.title}” is in My Clips, ready for your next Room`, tone: "good" });
  }

  function later(l: Listing, text: string, run: () => Promise<unknown>) {
    const back = () => setLeaving((ids) => ids.filter((id) => id !== l.id));
    setOpen(null);
    setLeaving((ids) => [...ids, l.id]);
    undoable(
      text,
      () =>
        void run()
          .then(() => Promise.all([load(), refresh()]))
          .then(back, (err) => {
            back();
            toast({ text: said(err, "That didn't work. Try again."), tone: "bad" });
          }),
      back,
    );
  }

  const showing = view === "mine" && signedIn ? "mine" : "all";
  const list = (showing === "mine" ? published?.listings : found?.listings)?.filter((l) => !leaving.includes(l.id));
  const trouble = showing === "all" ? failed : mineFailed ? "Your published Clips didn't load." : null;
  const filtered = Boolean(q || language || source);
  const clear = () => {
    setTyped("");
    setQ("");
    setLanguage("");
    setSource("");
  };
  const publish = published && !published.blocked && (
    <Button look="main" icon={ArrowUpTrayIcon} onClick={() => setPublishing(true)}>
      Publish a Clip
    </Button>
  );

  return (
    <main>
      <header className="bar clips-bar">
        <a className="icon-btn" href="/" aria-label="Back to start">
          <ArrowLeftIcon className="icon-m" aria-hidden="true" />
        </a>
        <h1>Workshop</h1>
        {published && (
          <span className="row">
            {published.reviewer && (
              <LinkButton href="/workshop/review" icon={FlagIcon}>
                {published.waiting ? `Review (${published.waiting})` : "Review"}
              </LinkButton>
            )}
            {publish}
          </span>
        )}
        <AccountLink />
      </header>

      <p className="muted">Clips other players made. Add one to My Clips and it's ready in every Room.</p>
      {found?.trial && <p className="panel small">Trial run on this computer. The Workshop tables don't exist yet, so anything published here is forgotten when the server restarts.</p>}
      {published?.blocked && <p className="panel">A reviewer stopped this account from publishing and reporting. You can still add Clips.</p>}

      {signedIn && (published || mineFailed) && (
        <Segmented
          label="Whose Clips"
          value={showing}
          onChange={setView}
          options={[
            { id: "all", label: "Everyone's" },
            { id: "mine", label: published ? `Yours (${published.listings.length})` : "Yours" },
          ]}
        />
      )}

      {showing === "all" && (
        <form className="workshop-find" role="search" onSubmit={(e) => (e.preventDefault(), setQ(typed.trim()))}>
          <label className="workshop-search">
            Search
            <span>
              <MagnifyingGlassIcon className="icon-s" aria-hidden="true" />
              <input type="search" value={typed} maxLength={80} placeholder="A title, a line, or a maker" onChange={(e) => setTyped(e.target.value)} enterKeyHint="search" />
            </span>
          </label>
          <label>
            Language
            <LanguageSelect value={language} onChange={setLanguage} only={found?.languages ?? []} any="All languages" />
          </label>
          <label>
            Made from
            <select value={source} onChange={(e) => setSource(e.target.value as Source | "")}>
              <option value="">Any video</option>
              <option value="youtube">YouTube</option>
              <option value="file">Video file</option>
            </select>
          </label>
        </form>
      )}

      {showing === "all" && found && !failed && filtered && (
        <p className="muted" role="status">
          <Odometer value={found.total} /> {found.total === 1 ? "Clip" : "Clips"} found
        </p>
      )}

      {trouble ? (
        <div className="panel split">
          <p className="muted">{trouble}</p>
          <Button onClick={() => void (showing === "all" ? load() : refresh())}>Try again</Button>
        </div>
      ) : !list ? (
        <div className="dub-grid" aria-busy="true" aria-label="Loading the Workshop">
          {[0, 1, 2].map((i) => (
            <span key={i} className="clip-card is-skeleton">
              <span className="clip-art" />
              <span className="bone" />
              <span className="bone bone-short" />
            </span>
          ))}
        </div>
      ) : list.length > 0 ? (
        <ul className="dub-grid">
          <AnimatePresence mode="popLayout">
            {list.map((l, i) => (
              <motion.li key={l.id} layout initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1, transition: { ...spring, delay: Math.min(i % PAGE_SIZE, 8) * 0.04 } }} exit={{ opacity: 0, scale: 0.94, transition: leaveFast }} transition={spring}>
                <ListingCard listing={l} added={added.has(l.id)} onOpen={() => setOpen(l)} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : leaving.length ? null : showing === "mine" ? (
        <section className="panel empty">
          <h2>Nothing published yet</h2>
          <p className="muted">Publish a Clip from My Clips, and anyone can dub it.</p>
        </section>
      ) : filtered ? (
        <section className="panel empty">
          <h2>No Clips match</h2>
          <p className="muted">Try fewer words, or clear the filters.</p>
          <div className="row">
            <Button onClick={clear}>Clear search</Button>
          </div>
        </section>
      ) : (
        <section className="panel empty">
          <h2>The Workshop is empty</h2>
          <p className="muted">{signedIn ? "Be the first. Publish a Clip you've made." : "Nobody has published a Clip yet. Sign in to be the first."}</p>
          {!signedIn && account.state === "out" && (
            <div className="row">
              <LinkButton href="/account">Sign in to publish</LinkButton>
            </div>
          )}
        </section>
      )}

      {showing === "all" && found && !failed && found.listings.length < found.total && (
        <div className="row workshop-more">
          <ActionButton look="soft" busyLabel="Loading" onAction={more}>
            Show more
          </ActionButton>
          <span className="muted small">
            {found.listings.length} of {count(found.total, "Clip")}
          </span>
        </div>
      )}

      <ListingSheet
        listing={open}
        added={open ? added.has(open.id) : false}
        reviewer={Boolean(published?.reviewer)}
        onAdd={add}
        onChanged={(l) => {
          setOpen(l);
          void load();
          void refresh();
        }}
        onClose={() => setOpen(null)}
        onRemove={(l) => later(l, `Removed “${l.clip.title}” from the Workshop`, () => accountFetch(`/api/workshop/${l.id}`, { method: "DELETE" }))}
        onTakeDown={(l) => later(l, `Took down “${l.clip.title}”`, () => accountFetch(`/api/workshop/${l.id}/decide`, { method: "POST", body: { verdict: "remove" } }))}
        onBlocked={(l) => {
          setOpen(null);
          void load();
          toast({ text: `Blocked ${l.maker.name}`, tone: "good" });
        }}
      />
      <PublishSheet
        open={publishing}
        choices={choices}
        onClose={() => setPublishing(false)}
        onPublished={(l) => {
          setPublishing(false);
          void load();
          void refresh();
          toast({ text: `“${l.clip.title}” is in the Workshop`, tone: "good" });
        }}
      />
    </main>
  );
}
