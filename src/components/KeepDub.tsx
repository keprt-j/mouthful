"use client";

import { ArrowRightIcon, BookmarkIcon } from "@heroicons/react/24/solid";
import { useEffect, useState } from "react";
import type { Room } from "@/game/types";
import { accountFetch, rememberVoice, useAccount } from "@/lib/account";
import { ActionButton, LinkButton } from "./ui/Button";
import { useToasts } from "./ui/Toasts";

/** On a Player's device after a Dub: keep it in your account before the Room closes and its Takes go. */
export function KeepDub({ room, youId, playerKey }: { room: Room; youId: string; playerKey: string }) {
  const account = useAccount();
  const { toast } = useToasts();
  const [kept, setKept] = useState<string | null>(null);
  const dub = room.lastDub;
  useEffect(() => rememberVoice(dub, youId, playerKey), [dub, youId, playerKey]);

  if (!dub?.id || !dub.takes.length || account.state === "off") return null;
  const isKept = kept === dub.id;

  return (
    <section className="panel keep-dub">
      <span className="grow">
        <small>Your last Dub</small>
        <b>{dub.clip.title}</b>
        <span className="muted small">
          {isKept ? "It's in your account." : "Its Takes are deleted when this Room closes. Anyone here can keep a copy, and you can take your voice out of it later."}
        </span>
      </span>
      {account.state === "loading" ? (
        <span className="bone keep-dub-wait" aria-hidden="true" />
      ) : isKept ? (
        <LinkButton href="/account" target="_blank" icon={ArrowRightIcon}>
          See your Dubs
        </LinkButton>
      ) : account.state === "in" ? (
        <ActionButton
          icon={BookmarkIcon}
          look="soft"
          busyLabel="Keeping it"
          onAction={async () => {
            try {
              await accountFetch(`/api/rooms/${room.code}/keep`, { method: "POST", headers: { "x-player-key": playerKey } });
            } catch (err) {
              toast({ text: err instanceof Error ? err.message : "Couldn't keep this Dub. Try again.", tone: "bad" });
              return false;
            }
            window.setTimeout(() => setKept(dub.id!), 700);
          }}
        >
          Keep this Dub
        </ActionButton>
      ) : (
        <LinkButton href="/account" target="_blank" icon={BookmarkIcon}>
          Sign in to keep it
        </LinkButton>
      )}
    </section>
  );
}
