"use client";

import { ArrowLeftIcon } from "@heroicons/react/24/solid";
import { use, useEffect, useState } from "react";
import { DubStage } from "@/components/DubStage";
import { Notice } from "@/components/RoomParts";
import { Hang } from "@/components/ui/bits";
import { LinkButton } from "@/components/ui/Button";
import type { Clip, Player, Take } from "@/game/types";
import { accountFetch, useAccount } from "@/lib/account";
import { createIndexedDbClipLibrary } from "@/lib/clipLibrary";

interface OpenDub {
  clip: Clip;
  assignments: Record<string, string | null>;
  players: { id: string; name: string }[];
  takes: Take[];
}

/** A kept Dub. The voices come from the account, and the picture from wherever this Clip's video lives. */
export default function DubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const account = useAccount();
  const [dub, setDub] = useState<OpenDub | null>(null);
  const [problem, setProblem] = useState<{ title: string; text: string } | null>(null);

  useEffect(() => {
    if (account.state !== "in") return;
    let gone = false;
    const urls: string[] = [];
    const urlFor = (blob: Blob) => {
      const url = URL.createObjectURL(blob);
      urls.push(url);
      return url;
    };
    void (async () => {
      try {
        const found = await accountFetch<OpenDub>(`/api/account/dubs/${id}`);
        let clip = found.clip;
        if (!clip.videoUrl) {
          const stored = await createIndexedDbClipLibrary().get(clip.id).catch(() => null);
          if (gone) return;
          if (!stored?.video) {
            return setProblem({
              title: "This Dub needs its video",
              text: `“${clip.title}” was made from a video file. The voices are safe in your account, but the video is only on the device whose My Clips has that Clip. Open this Dub there.`,
            });
          }
          clip = { ...clip, videoUrl: urlFor(stored.video), backing: stored.stem ? { kind: "stem", url: urlFor(stored.stem) } : { kind: "duck" } };
        }
        if (!gone) setDub({ ...found, clip });
      } catch (err) {
        if (!gone) setProblem({ title: "Can't open this Dub", text: err instanceof Error ? err.message : "Try again in a moment." });
      }
    })();
    return () => {
      gone = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [id, account.state]);

  const back = (
    <LinkButton href="/account" icon={ArrowLeftIcon}>
      Your account
    </LinkButton>
  );
  if (account.state === "out" || account.state === "off") {
    return (
      <Notice title="Sign in to watch this">
        <p className="muted">Only people who kept this Dub can open it.</p>
        <div className="row">{back}</div>
      </Notice>
    );
  }
  if (problem) {
    return (
      <Notice title={problem.title}>
        <p className="muted">
          <Hang>{problem.text}</Hang>
        </p>
        <div className="row">{back}</div>
      </Notice>
    );
  }
  if (!dub) {
    return (
      <main className="wide" aria-busy="true" aria-label="Opening your Dub">
        <div className="dub is-skeleton stage-bone">
          <span className="clip-art" />
          <span className="players">
            <span className="bone bone-player" />
            <span className="bone bone-player" />
          </span>
        </div>
      </main>
    );
  }
  const players: Player[] = dub.players.map((p) => ({ ...p, isHost: false, cheers: 0 }));
  return (
    <main className="wide">
      <DubStage dub={dub} live={false} cheering={false} players={players} cheers={{}} backLabel="Your account" onEnded={() => (location.href = "/account")} />
    </main>
  );
}
