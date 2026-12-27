"use client";

import { ArrowRightIcon, FilmIcon, PlusIcon } from "@heroicons/react/24/solid";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Burst } from "@/components/Burst";
import { ActionButton, Button } from "@/components/ui/Button";
import { CodeInput } from "@/components/ui/bits";
import { useToasts } from "@/components/ui/Toasts";
import { Wordmark } from "@/components/Wordmark";
import { lastName, rememberName } from "@/lib/mediaSession";
import { openRoom } from "@/lib/openRoom";
import { isRoomCode } from "@/lib/roomCode";

export default function Home() {
  const router = useRouter();
  const { toast } = useToasts();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  useEffect(() => setName((n) => n || lastName()), []);

  const ready = isRoomCode(code);

  async function create() {
    rememberName(name);
    try {
      router.push(await openRoom(name));
    } catch (err) {
      toast({ text: err instanceof Error ? err.message : "Couldn't create a Room. Try again.", tone: "bad" });
      return false;
    }
  }

  return (
    <main className="home">
      <Burst />
      <Wordmark size="lg" />
      <p className="lede">Take a scene, voice it with your friends, and watch what you made.</p>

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
          className="panel door"
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            rememberName(name);
            router.push(`/play/${code}?name=${encodeURIComponent(name.trim() || "Player")}`);
          }}
        >
          <h2>Join a Room</h2>
          <CodeInput value={code} onChange={setCode} />
          <p className="muted small">Type the four letters on the Host Screen, or paste the link.</p>
          <Button type="submit" look={ready ? "main" : "soft"} icon={ArrowRightIcon} disabled={!ready} block>
            Join Room
          </Button>
        </form>

        <section className="panel door">
          <h2>Start a Room</h2>
          <p className="muted small">This device becomes the Host Screen, so use the one everyone can see.</p>
          <ActionButton look={ready ? "soft" : "main"} icon={PlusIcon} onAction={create} busyLabel="Creating Room" block>
            Create a Room
          </ActionButton>
        </section>
      </div>

      <a className="quiet-link" href="/clips">
        <FilmIcon className="icon-s" aria-hidden="true" />
        My Clips
      </a>
      <p className="muted small">
        <a className="quiet-link" href="/rules">
          Rules
        </a>
        {" · "}
        <a className="quiet-link" href="/privacy">
          Privacy
        </a>
      </p>
    </main>
  );
}
