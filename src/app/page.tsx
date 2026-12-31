"use client";

import { ArrowRightIcon, FilmIcon, PlusIcon } from "@heroicons/react/24/solid";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AccountLink } from "@/components/AccountLink";
import { HomeBalls } from "@/components/HomeBalls";
import { ActionButton, Button } from "@/components/ui/Button";
import { CodeInput } from "@/components/ui/bits";
import { useToasts } from "@/components/ui/Toasts";
import { Wordmark } from "@/components/Wordmark";
import { WorkshopLink } from "@/components/WorkshopLink";
import { useAccount } from "@/lib/account";
import { lastName, rememberName } from "@/lib/mediaSession";
import { openRoom } from "@/lib/openRoom";
import { goDeeper } from "@/lib/pageMove";
import { isRoomCode } from "@/lib/roomCode";

export default function Home() {
  const router = useRouter();
  const { toast } = useToasts();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const account = useAccount();
  const known = account.state === "in" && account.picked ? account.name : "";
  // The name last used here, or else the one on their account, so nobody types it twice.
  useEffect(() => setName((n) => n || lastName() || known), [known]);

  const ready = isRoomCode(code);

  async function create() {
    rememberName(name);
    try {
      const room = await openRoom(name);
      goDeeper(() => router.push(room));
    } catch (err) {
      toast({ text: err instanceof Error ? err.message : "Couldn't create a Room. Try again.", tone: "bad" });
      return false;
    }
  }

  return (
    <main className="home">
      <nav className="home-nav" aria-label="Your things">
        <WorkshopLink />
        <a className="quiet-link" href="/clips">
          <FilmIcon className="icon-s" aria-hidden="true" />
          My Clips
        </a>
        <AccountLink />
      </nav>
      <div className="hero">
        <HomeBalls />
        <Wordmark size="lg" />
      </div>
      <p className="lede">Take a scene, voice it with your friends, and watch what you made.</p>

      <div className="play panel">
        <label className="name-field">
          Your name
          <input
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => setName((n) => n.trim())}
            placeholder="Sam"
            autoComplete="nickname"
          />
        </label>

        <div className="doors">
          <form
            className="door"
            onSubmit={(e) => {
              e.preventDefault();
              if (!ready) return;
              rememberName(name);
              goDeeper(() => router.push(`/play/${code}?name=${encodeURIComponent(name.trim() || "Player")}`));
            }}
          >
            <h2>Join a Room</h2>
            <CodeInput value={code} onChange={setCode} />
            <p className="muted small">Type the four letters on the Host Screen, or paste the link.</p>
            <Button type="submit" look={ready ? "main" : "soft"} icon={ArrowRightIcon} disabled={!ready} block>
              Join Room
            </Button>
          </form>

          <section className="door">
            <h2>Start a Room</h2>
            <p className="muted small">This device becomes the Host Screen, so use the one everyone can see.</p>
            <ActionButton look={ready ? "soft" : "main"} icon={PlusIcon} onAction={create} busyLabel="Creating Room" block>
              Create a Room
            </ActionButton>
          </section>
        </div>
      </div>

      <p className="muted small home-foot">
        <a className="quiet-link" href="/rules">
          Rules
        </a>
        {" · "}
        <a className="quiet-link" href="/privacy">
          Privacy
        </a>
        {" · "}
        <a className="quiet-link" href="/contact">
          Contact
        </a>
      </p>
    </main>
  );
}
