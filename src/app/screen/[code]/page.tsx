"use client";

import {
  ArrowLeftIcon,
  ArrowRightStartOnRectangleIcon,
  DevicePhoneMobileIcon,
  KeyIcon,
  LinkIcon,
  MicrophoneIcon,
  PlayIcon,
  PlusIcon,
  XCircleIcon,
} from "@heroicons/react/24/solid";
import { motion } from "motion/react";
import { use, useEffect, useMemo, useState } from "react";
import { ClipPicker } from "@/components/ClipWheel";
import { ClipArt, ClipPreview, type ShelfItem } from "@/components/Clips";
import { DubStage } from "@/components/DubStage";
import {
  CloseRoomSheet,
  HostKeyForm,
  Notice,
  PhasePane,
  PlayerRow,
  Recap,
  RoomBar,
  RoomSkeleton,
  RoundProgress,
  useCancelRound,
  useRoomNews,
} from "@/components/RoomParts";
import { CodeLetters, Face, Hang, KeyGroups } from "@/components/ui/bits";
import { ActionButton, Button, LinkButton } from "@/components/ui/Button";
import type { MenuItem } from "@/components/ui/Menu";
import { settle } from "@/components/ui/motionPresets";
import { Sheet } from "@/components/ui/Sheet";
import { useToasts } from "@/components/ui/Toasts";
import { allTakes } from "@/game/room";
import type { Action, Clip, Room } from "@/game/types";
import { hostKeyFor, storeHostKey } from "@/lib/mediaSession";
import { openRoom } from "@/lib/openRoom";
import { useClipSession } from "@/lib/useClipSession";
import { useStarterClips } from "@/lib/useClips";
import { useRoom } from "@/lib/useRoom";

type Send = (action: Action) => void;

export default function HostScreen({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const upper = code.toUpperCase();
  const [seat, setSeat] = useState<{ name: string; hostKey: string } | null>(null);
  useEffect(() => {
    setSeat({ name: new URLSearchParams(location.search).get("name") || "Host", hostKey: hostKeyFor(upper) });
  }, [upper]);
  const name = seat?.name ?? "Host";
  const hostKey = seat?.hostKey ?? "";
  const hello = useMemo(
    () => (hostKey ? { type: "hostScreen" as const, code: upper, name, hostKey } : null),
    [upper, name, hostKey],
  );
  const conn = useRoom(hello);
  const { room, error, online, send, clearError } = conn;
  const clips = useClipSession(room, null, true, conn.sendSignal, conn.onSignal);
  const { toast } = useToasts();
  const cancelRound = useCancelRound(room, send);
  useRoomNews(room, null);
  const [replaying, setReplaying] = useState(false);
  const [closing, setClosing] = useState(false);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (!error || !room) return;
    toast({ text: error, tone: "bad" });
    clearError();
  }, [error, room, toast, clearError]);
  useEffect(() => {
    if (clips.error) toast({ text: clips.error, tone: "bad" });
  }, [clips.error, toast]);
  const mode = room?.recordingMode;
  const [heardMode, setHeardMode] = useState(mode);
  useEffect(() => {
    if (!mode || mode === heardMode) return;
    if (heardMode) toast({ text: `Recording Mode is now ${mode === "inTurns" ? "In Turns" : "Together"}` });
    setHeardMode(mode);
  }, [mode, heardMode, toast]);

  if (seat && !hostKey) {
    return (
      <Notice title={`Open the Host Screen for ${upper}`}>
        <HostKeyForm
          intro="Enter the Host key from the device that created this Room. It's in the Room menu there."
          action="Open Host Screen"
          onSaved={(key) => {
            storeHostKey(upper, key);
            setSeat({ name, hostKey: key });
          }}
        />
        <LinkButton href="/" look="plain" icon={ArrowLeftIcon}>
          Back to start
        </LinkButton>
      </Notice>
    );
  }
  if (error && !room) {
    return (
      <Notice title="Can't open this Room">
        <p className="muted">{error}</p>
        {/Host key/i.test(error) && (
          <HostKeyForm
            intro="Check the Host key and enter it again."
            action="Open Host Screen"
            onSaved={(key) => {
              storeHostKey(upper, key);
              clearError();
              setSeat({ name, hostKey: key });
            }}
          />
        )}
        <LinkButton href="/" icon={ArrowLeftIcon}>
          Back to start
        </LinkButton>
      </Notice>
    );
  }
  if (!room) return <RoomSkeleton label="Opening Room" />;
  if (room.phase === "closed") {
    return (
      <Recap room={room}>
        <ActionButton
          icon={PlusIcon}
          busyLabel="Opening Room"
          onAction={async () => {
            try {
              location.href = await openRoom(name);
            } catch (err) {
              toast({ text: err instanceof Error ? err.message : "Couldn't create a Room. Try again.", tone: "bad" });
              return false;
            }
          }}
        >
          Open a new Room
        </ActionButton>
        <LinkButton href="/" look="plain">
          Back to start
        </LinkButton>
      </Recap>
    );
  }

  const items: MenuItem[] = [
    {
      id: "copy",
      label: "Copy join link",
      icon: LinkIcon,
      onSelect: () =>
        void navigator.clipboard
          ?.writeText(`${location.origin}/play/${upper}`)
          .then(() => toast({ text: "Join link copied", tone: "good" }))
          .catch(() => toast({ text: `Couldn't copy. The Room Code is ${upper}.`, tone: "bad" })),
    },
    { id: "key", label: "Show Host key", icon: KeyIcon, onSelect: () => setShowKey(true) },
    ...(room.phase !== "lobby" ? [{ id: "cancel", label: "Cancel this Round", icon: XCircleIcon, onSelect: cancelRound }] : []),
    { id: "close", label: "Close Room for everyone", icon: ArrowRightStartOnRectangleIcon, danger: true, onSelect: () => setClosing(true) },
  ];
  const lastDub = room.phase === "lobby" ? room.lastDub : null;
  const lastClip = lastDub && clips.ready(lastDub.clip) ? clips.resolve(lastDub.clip) : null;

  return (
    <main className="wide">
      <RoomBar code={room.code} items={items} online={online} showCode={room.phase !== "lobby" || replaying} />
      <CloseRoomSheet open={closing} code={upper} onClose={() => setClosing(false)} send={send} />
      <Sheet open={showKey} onClose={() => setShowKey(false)} title="Host key">
        <p>Enter this on another device to take the Host's seat there. Keep it to yourself.</p>
        <KeyGroups text={hostKey} />
        <p className="muted small">The gaps are only for reading. Capitals, dashes and underscores matter.</p>
      </Sheet>
      {room.clip && !clips.ready(room.clip) && (
        <div className="panel row" role="status">
          <span className="grow">Getting the Clip from the Player who submitted it.</span>
          <Button onClick={() => clips.resend(room.clip!.id)}>Ask again</Button>
        </div>
      )}
      <PhasePane phase={room.phase}>
        {room.phase === "lobby" && lastDub && lastClip && replaying && (
          <DubStage dub={{ ...lastDub, clip: lastClip }} live={false} cheering={false} players={room.players} cheers={{}} onEnded={() => setReplaying(false)} />
        )}
        {room.phase === "lobby" && !(replaying && lastClip) && (
          <Lobby room={room} hostName={name} send={send} onReplay={lastClip ? () => setReplaying(true) : undefined} />
        )}
        {room.phase === "assign" && clips.ready(room.clip) && (
          <Assign room={room} clip={clips.resolve(room.clip)!} send={send} canStart={clips.everyoneHas(room.clip)} />
        )}
        {room.phase === "record" && (
          <section className="stack watch-wait">
            <h1 className="watch-title">
              <small>Now voicing</small>
              <Hang>{`“${room.clip!.title}”`}</Hang>
            </h1>
            <p className="muted">The Dub plays here as soon as the last line is in.</p>
            <RoundProgress room={room} />
          </section>
        )}
        {(room.phase === "watch" || room.phase === "cheer") && room.clip && clips.ready(room.clip) && (
          <DubStage
            dub={{ clip: clips.resolve(room.clip)!, assignments: room.assignments, takes: allTakes(room) }}
            live
            cheering={room.phase === "cheer"}
            players={room.players}
            cheers={room.cheers}
            onEnded={() => send({ type: "dubEnded" })}
          />
        )}
      </PhasePane>
    </main>
  );
}

function Lobby({ room, hostName, send, onReplay }: { room: Room; hostName: string; send: Send; onReplay?: () => void }) {
  const starter = useStarterClips();
  const [open, setOpen] = useState<{ item: ShelfItem; artId: string } | null>(null);
  const hostJoined = room.players.some((p) => p.isHost);
  const show = (item: ShelfItem, artId: string) => setOpen({ item, artId });
  const submitted = room.submittedClips.map((s) => ({
    clip: s.clip,
    note: `from ${room.players.find((p) => p.id === s.playerId)?.name ?? "a Player"}`,
  }));

  return (
    <div className="host-lobby">
      <aside className="panel join">
        <h1>Join on your phone</h1>
        <p className="join-url">{location.host}</p>
        <CodeLetters code={room.code} size="l" />
        <PlayerRow room={room} />
        <LinkButton
          look={hostJoined ? "soft" : "main"}
          icon={DevicePhoneMobileIcon}
          target="_blank"
          href={`/play/${room.code}?name=${encodeURIComponent(hostName)}&seat=host`}
          block
        >
          {hostJoined ? "Open your player page" : "Take the Host's seat"}
        </LinkButton>
        {!hostJoined && <p className="muted small">The Host plays too. Take your seat before you begin a Clip.</p>}
      </aside>
      <div className="lobby">
        {onReplay && room.lastDub && (
          <button type="button" className="panel last-dub" onClick={onReplay}>
            <ClipArt clip={room.lastDub.clip} />
            <span className="grow">
              <small>Your last Dub</small>
              <b>{room.lastDub.clip.title}</b>
              <span className="muted small">Watch it again or save it</span>
            </span>
            <PlayIcon className="icon-l" aria-hidden="true" />
          </button>
        )}
        <ClipPicker
          packs={[
            {
              id: "starter",
              title: "Starter Set",
              loading: starter.state === "loading",
              items: starter.clips.map((clip) => ({ clip, votes: room.suggestions.filter((s) => s.clipId === clip.id).length })),
              empty: (
                <>
                  The Starter Set didn't load. <Button onClick={starter.retry}>Try again</Button>
                </>
              ),
            },
            ...(submitted.length > 0 ? [{ id: "submitted", title: "In this Room", items: submitted }] : []),
          ]}
          onOpen={show}
        />
        <p className="muted">Recording {room.recordingMode === "inTurns" ? "In Turns" : "Together"}. Any Player can change it, or make a Clip, on their phone.</p>
      </div>
      <ClipPreview
        open={open}
        players={room.players}
        onClose={() => setOpen(null)}
        actions={(item) => (
          <Button
            look="main"
            block
            icon={PlayIcon}
            disabled={!hostJoined}
            onClick={() => {
              setOpen(null);
              const inRoom = room.submittedClips.some((s) => s.clip.id === item.clip.id);
              send(inRoom ? { type: "beginClip", clipId: item.clip.id } : { type: "pickClip", clip: item.clip });
            }}
          >
            {hostJoined ? "Begin this Clip" : "Take the Host's seat first"}
          </Button>
        )}
      />
    </div>
  );
}

function Assign({ room, clip, send, canStart }: { room: Room; clip: Clip; send: Send; canStart: boolean }) {
  const anyone = clip.roles.some((r) => room.assignments[r.id]);
  return (
    <section className="host-assign">
      <div className="stack">
        <ClipArt clip={clip} />
        <h1>{clip.title}</h1>
        <p className="muted">
          {room.recordingMode === "inTurns" ? "You'll record one line at a time, in story order." : "Everyone records their own lines at once."} Change Roles on your phone.
        </p>
        <Button look="main" icon={MicrophoneIcon} disabled={!canStart || !anyone} onClick={() => send({ type: "startRecording" })}>
          Start recording
        </Button>
        {!canStart && <p className="muted small">Waiting for every device to get the Clip.</p>}
      </div>
      <ul className="cast-list is-big">
        {clip.roles.map((role) => {
          const holder = room.players.find((p) => p.id === room.assignments[role.id]);
          return (
            <li key={role.id}>
              <Face name={role.name} src={role.portrait} color={role.color} />
              <b className="grow">{role.name}</b>
              {/* A new name pops in, so a swap is seen across the room. */}
              <motion.span key={holder?.id ?? "original"} className={`chip is-still${holder ? " is-held" : ""}`} initial={{ scale: 1.35 }} animate={{ scale: 1 }} transition={settle}>
                {holder ? holder.name : "Original audio"}
              </motion.span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
