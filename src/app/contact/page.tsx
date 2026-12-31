"use client";

import { ArrowLeftIcon, CheckCircleIcon } from "@heroicons/react/24/solid";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Chips, said } from "@/components/Workshop";
import { ActionButton, LinkButton } from "@/components/ui/Button";
import { spring } from "@/components/ui/motionPresets";
import { openFetch } from "@/lib/account";
import { looksLikeEmail, MAX_EMAIL, MAX_MESSAGE, MIN_MESSAGE, TOPICS, type Topic } from "@/lib/contact";
import { useWorkshopState } from "@/lib/useWorkshop";
import { isListingId, type Listing } from "@/lib/workshop";

/** A private way to reach whoever runs Mouthful. Messages wait on the review page. */
export default function ContactPage() {
  const [topic, setTopic] = useState<Topic | "">("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [about, setAbout] = useState<{ id: string; title?: string } | null>(null);
  /** Fields somebody has finished with, so nothing complains while they're still typing. */
  const [left, setLeft] = useState({ message: false, email: false });
  const [failed, setFailed] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const works = useWorkshopState();
  const thanks = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const id = new URLSearchParams(location.search).get("clip");
    if (!isListingId(id)) return;
    setTopic("takedown");
    setAbout({ id });
    openFetch<Listing>(`/api/workshop/${id}`).then(
      (l) => setAbout({ id, title: l.clip.title }),
      () => {},
    );
  }, []);
  useEffect(() => {
    if (sent) thanks.current?.focus();
  }, [sent]);

  const short = message.trim().length < MIN_MESSAGE;
  const badEmail = Boolean(email.trim()) && !looksLikeEmail(email.trim());

  return (
    <main className="narrow">
      <header className="bar">
        <a className="icon-btn" href={about ? `/workshop?clip=${about.id}` : "/"} aria-label={about ? "Back to the Clip" : "Back to start"}>
          <ArrowLeftIcon className="icon-m" aria-hidden="true" />
        </a>
        <h1>Contact</h1>
      </header>
      {sent ? (
        <section className="panel empty">
          <motion.span initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={spring}>
            <CheckCircleIcon className="icon-l" aria-hidden="true" />
          </motion.span>
          <h2 ref={thanks} tabIndex={-1}>
            Message sent
          </h2>
          <p className="muted">{email.trim() ? `If it needs an answer, we'll write to ${email.trim()}.` : "You didn't leave an email address, so we can't write back."}</p>
          <div className="row">
            <LinkButton href="/">Back to start</LinkButton>
          </div>
        </section>
      ) : works === false ? (
        // Said before anybody writes a message that can't be sent.
        <section className="panel empty">
          <h2>Messages can't be sent yet</h2>
          <p className="muted">Until they can, open an issue on GitHub. Anyone can read those, so leave out private details.</p>
          <div className="row">
            <LinkButton look="main" href="https://github.com/keprt-j/mouthful/issues" target="_blank" rel="noopener noreferrer">
              Open GitHub
            </LinkButton>
          </div>
        </section>
      ) : (
        <div className="stack contact">
          <p className="muted">This goes privately to the people who run Mouthful. Nobody else can read it.</p>
          {about && <p>About {about.title ? `“${about.title}”` : "a Clip"} in the Workshop.</p>}
          <div className="field">
            <span className="field-name" id="contact-topic">
              What's it about?
            </span>
            <Chips label="What's it about?" value={topic} options={Object.entries(TOPICS) as [Topic, string][]} onChange={setTopic} />
          </div>
          <div className="field">
            <label>
              Message
              <textarea
                value={message}
                rows={6}
                maxLength={MAX_MESSAGE}
                aria-invalid={left.message && short}
                aria-describedby="contact-message"
                onChange={(e) => setMessage(e.target.value)}
                onBlur={() => setLeft((l) => ({ ...l, message: Boolean(message) }))}
              />
            </label>
            <p id="contact-message" className={`field-note${left.message && short ? " error" : " muted"}`}>
              {left.message && short ? "Say a little more, so we know what to do." : topic === "takedown" ? "Say what should come down, and why it's yours." : topic === "privacy" ? "Say which Dub or account, and what you'd like done." : "Say what happened, and what you'd like us to do."}
            </p>
          </div>
          <div className="field">
            <label>
              Email (optional)
              <input
                type="email"
                value={email}
                maxLength={MAX_EMAIL}
                autoComplete="email"
                aria-invalid={left.email && badEmail}
                aria-describedby="contact-email"
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setLeft((l) => ({ ...l, email: true }))}
              />
            </label>
            <p id="contact-email" className={`field-note${left.email && badEmail ? " error" : " muted"}`}>
              {left.email && badEmail ? "Check this address. It should look like name@example.com." : "Only used to answer you."}
            </p>
          </div>
          <label className="off-screen" aria-hidden="true">
            Leave this empty
            <input value={website} tabIndex={-1} autoComplete="off" onChange={(e) => setWebsite(e.target.value)} />
          </label>
          {failed && (
            <p className="error" role="alert">
              {failed}
            </p>
          )}
          <ActionButton
            block
            disabled={!topic || short || badEmail}
            busyLabel="Sending"
            onAction={async () => {
              setFailed(null);
              try {
                const res = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ topic, message, email, website, listing: about?.id }) });
                const body = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(body.error || "That didn't send. Try again.");
              } catch (err) {
                setFailed(err instanceof TypeError ? "That didn't send. Check your connection and try again." : said(err, "That didn't send. Try again."));
                return false;
              }
              window.setTimeout(() => setSent(true), 420);
            }}
          >
            Send message
          </ActionButton>
        </div>
      )}
    </main>
  );
}
