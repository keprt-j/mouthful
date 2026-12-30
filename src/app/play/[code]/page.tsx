"use client";

import {
  ArrowDownTrayIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowRightStartOnRectangleIcon,
  ArrowsRightLeftIcon,
  CheckIcon,
  HandThumbUpIcon,
  LinkIcon,
  MicrophoneIcon,
  PencilSquareIcon,
  PlayIcon,
  PlusIcon,
  SparklesIcon,
  TrashIcon,
  UserGroupIcon,
  XCircleIcon,
} from "@heroicons/react/24/solid";
import { motion } from "motion/react";
import { use, useEffect, useState } from "react";
import { ClipEditor } from "@/components/ClipEditor";
import { ClipPicker } from "@/components/ClipWheel";
import { ClipPreview, type ShelfItem } from "@/components/Clips";
import { KeepDub } from "@/components/KeepDub";
import { MicCheck, RecordView } from "@/components/RecordView";
import {
  CloseRoomSheet,
  Flash,
  HostKeyForm,
  modeMenu,
  ModePicker,
  Notice,
  PhasePane,
  PlayerRow,
  Recap,
  RoomBar,
  RoomSkeleton,
  Slide,
  useCancelRound,
  useRoomNews,
} from "@/components/RoomParts";
import { Face } from "@/components/ui/bits";
import { ActionButton, Button, LinkButton, type Report } from "@/components/ui/Button";
import type { MenuItem } from "@/components/ui/Menu";
import { cascade, cascadeItem, settle, spring } from "@/components/ui/motionPresets";
import { IconButton } from "@/components/ui/Tip";
import { useToasts } from "@/components/ui/Toasts";
import { CHEER_MS } from "@/game/room";
import type { Action, Room } from "@/game/types";
import { downloadClip } from "@/lib/clipFile";
import type { StoredClip } from "@/lib/clipLibrary";
import { clipForRoom } from "@/lib/clipUpload";
import { hostKeyFor, lastName, markHostSeat, rememberName, storeHostKey, wantsHostSeat } from "@/lib/mediaSession";
import { useClipSession } from "@/lib/useClipSession";
import { useMyClips, useStarterClips } from "@/lib/useClips";
import { useRoom } from "@/lib/useRoom";
import { youtubeProblem } from "@/lib/youtubeClip";

type Send = (action: Action) => void;

export default function PlayerPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const upper = code.toUpperCase();
  const [hello, setHello] = useState<{ type: "join"; code: string; name: string; hostKey?: string } | null>(null);
  const [askName, setAskName] = useState(false);

  function join(name: string, hostKey = wantsHostSeat(upper) ? hostKeyFor(upper) : "") {
    setAskName(false);
    setHello({ type: "join", code: upper, name: name.trim() || "Player", ...(hostKey ? { hostKey } : {}) });
  }

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get("seat") === "host") markHostSeat(upper);
    const name = q.get("name");
    const seated = Boolean(sessionStorage.getItem(`playerKey:${upper}`));
    // Someone who opened a bare join link hasn't said who they are yet.
    if (!name && !seated) setAskName(true);
    else join(name || lastName());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upper]);

  const conn = useRoom(hello);
  const { room, youId, playerKey, error, online, send, clearError } = conn;
  const clips = useClipSession(room, youId, false, conn.sendSignal, conn.onSignal);
  const { toast, undoable } = useToasts();
  const cancelRound = useCancelRound(room, send);
  useRoomNews(room, youId);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [delayMs, setDelayMs] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!error || !room) return;
    toast({ text: error, tone: "bad" });
    clearError();
  }, [error, room, toast, clearError]);
  useEffect(() => {
    if (clips.error) toast({ text: clips.error, tone: "bad" });
  }, [clips.error, toast]);

  if (askName) return <AskName code={upper} onJoin={join} />;

  if (error && !room) {
    const hostNeeded = /Host hasn't joined|Host key/i.test(error);
    return (
      <Notice title={hostNeeded ? "Waiting for the Host" : "Can't join this Room"}>
        <p className="muted">{error}</p>
        {hostNeeded && (
          <HostKeyForm
            intro={`Are you the Host of ${upper}? Enter the Host key from the Host Screen's menu.`}
            action="Join as Host"
            onSaved={(key) => {
              storeHostKey(upper, key);
              markHostSeat(upper);
              clearError();
              join(hello?.name || "Host", key);
            }}
          />
        )}
        <div className="row">
          <Button look={hostNeeded ? "soft" : "main"} onClick={() => location.reload()}>
            Try again
          </Button>
          <LinkButton href="/" look="plain" icon={ArrowLeftIcon}>
            Back to start
          </LinkButton>
        </div>
      </Notice>
    );
  }
  if (!room || !youId) return <RoomSkeleton label={`Joining Room ${upper}`} />;
  if (room.phase === "closed") {
    return (
      <Recap room={room}>
        <LinkButton href="/" look="main">
          Back to start
        </LinkButton>
      </Recap>
    );
  }

  const me = room.players.find((p) => p.id === youId);
  if (!me) {
    return (
      <Notice title="You're out of this Room">
        <p className="muted">You're no longer in this Room. It stays open for everyone else.</p>
        <LinkButton href="/" look="main">
          Back to start
        </LinkButton>
      </Notice>
    );
  }
  const inRound = room.phase !== "lobby";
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
    ...(room.phase === "lobby" || room.phase === "assign"
      ? [{ id: "mode", label: "Recording Mode", icon: UserGroupIcon, choices: modeMenu(room, send) }]
      : []),
    ...(room.phase === "record" && delayMs !== null
      ? [{ id: "mic", label: "Check my mic again", icon: MicrophoneIcon, onSelect: () => setDelayMs(null) }]
      : []),
    ...(inRound ? [{ id: "cancel", label: "Cancel this Round", icon: XCircleIcon, onSelect: cancelRound }] : []),
    me.isHost
      ? { id: "close", label: "Close Room for everyone", icon: ArrowRightStartOnRectangleIcon, danger: true, onSelect: () => setClosing(true) }
      : {
          id: "leave",
          label: "Leave Room",
          icon: ArrowRightStartOnRectangleIcon,
          danger: true,
          onSelect: () => undoable("Leaving the Room", () => send({ type: "leave", playerId: youId })),
        },
  ];

  const waitingForClip = room.clip && !clips.ready(room.clip);

  return (
    <main className={room.phase === "record" ? "narrow" : undefined}>
      <RoomBar code={upper} items={items} online={online} />
      <CloseRoomSheet open={closing} code={upper} onClose={() => setClosing(false)} send={send} />
      {typeof window !== "undefined" && !window.isSecureContext && (
        <p className="error">Phones only allow the mic over HTTPS. Open this Room with an https:// address to record.</p>
      )}
      {me.isHost && room.phase !== "lobby" && (
        <PlayerRow
          room={room}
          youId={youId}
          onRemove={(playerId) => send({ type: "removePlayer", playerId })}
        />
      )}
      {waitingForClip && (
        <div className="panel row" role="status">
          <span className="grow">Getting the Clip from the Player who submitted it.</span>
          <Button onClick={() => clips.resend(room.clip!.id)}>Ask again</Button>
        </div>
      )}

      <PhasePane phase={room.phase}>
        {room.phase === "lobby" && <LobbyView room={room} youId={youId} playerKey={playerKey ?? ""} send={send} />}
        {room.phase === "assign" && <AssignView room={room} youId={youId} send={send} canStart={clips.everyoneHas(room.clip)} onBack={cancelRound} />}
        {room.phase === "record" && delayMs === null && <MicCheck stream={stream} setStream={setStream} onDone={setDelayMs} />}
        {room.phase === "record" && delayMs !== null && stream && !waitingForClip && (
          <RecordView
            room={room}
            clip={clips.resolve(room.clip)!}
            youId={youId}
            playerKey={playerKey ?? ""}
            send={send}
            stream={stream}
            delayMs={delayMs}
            setDelayMs={setDelayMs}
          />
        )}
        {(room.phase === "watch" || room.phase === "cheer") && <CheerView room={room} youId={youId} send={send} />}
      </PhasePane>
    </main>
  );
}

function AskName({ code, onJoin }: { code: string; onJoin: (name: string) => void }) {
  const [name, setName] = useState("");
  useEffect(() => setName(lastName()), []);
  return (
    <Notice title={`Join Room ${code}`}>
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          rememberName(name);
          onJoin(name);
        }}
      >
        <label>
          Your name
          <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="Sam" autoComplete="nickname" autoFocus />
        </label>
        <Button look="main" type="submit" icon={ArrowRightIcon} block>
          Join Room
        </Button>
      </form>
    </Notice>
  );
}

function LobbyView({ room, youId, playerKey, send }: { room: Room; youId: string; playerKey: string; send: Send }) {
  const me = room.players.find((p) => p.id === youId)!;
  const starter = useStarterClips();
  const { mine: all, remove, restore, refresh } = useMyClips();
  // A Clip whose video is on another device can't be sent to the Room from here.
  const mine = all.filter((entry) => !entry.elsewhere);
  const { toast } = useToasts();
  /** A saved Clip to edit, or "new" to make one. */
  const [editing, setEditing] = useState<StoredClip | "new" | null>(null);
  const [cameBack, setCameBack] = useState(false);
  const [open, setOpen] = useState<{ item: ShelfItem; artId: string } | null>(null);
  const mySuggestion = room.suggestions.find((s) => s.playerId === youId)?.clipId;

  async function submit(entry: StoredClip, report?: Report) {
    try {
      const problem = await youtubeProblem(entry.clip.videoUrl);
      if (problem) throw new Error(problem);
      send({ type: "submitClip", clip: await clipForRoom(room.code, youId, playerKey, entry, report) });
      return true;
    } catch (err) {
      toast({ text: err instanceof Error ? err.message : "Couldn't send this Clip to the Room.", tone: "bad" });
      return false;
    }
  }

  function leaveEditor() {
    setCameBack(true);
    setEditing(null);
    void refresh();
  }

  if (editing) {
    return (
      <Slide key="editor" from="right">
        <ClipEditor start={editing === "new" ? undefined : editing} onSubmit={submit} onClose={leaveEditor} />
      </Slide>
    );
  }

  const submitted = room.submittedClips.map((s) => ({
    clip: s.clip,
    note: `from ${room.players.find((p) => p.id === s.playerId)?.name ?? "a Player"}`,
  }));

  function actions(item: ShelfItem) {
    const stored = mine.find((m) => m.clip.id === item.clip.id);
    const inRoom = room.submittedClips.some((s) => s.clip.id === item.clip.id);
    if (stored && !inRoom) {
      return (
        <>
          <IconButton
            label="Delete"
            icon={TrashIcon}
            onClick={() => {
              setOpen(null);
              void remove(stored);
              toast({ text: `Deleted “${stored.clip.title}”`, ms: 7000, action: { label: "Undo", run: () => void restore(stored) } });
            }}
          />
          <IconButton label={stored.video ? "Download Clip" : "Download script"} icon={ArrowDownTrayIcon} onClick={() => void downloadClip(stored)} />
          <IconButton
            label="Edit"
            icon={PencilSquareIcon}
            onClick={() => {
              setOpen(null);
              setEditing(stored);
            }}
          />
          <ActionButton block busyLabel="Sending Clip" onAction={async (report) => {
            if (!(await submit(stored, report))) return false;
            toast({ text: `“${stored.clip.title}” is in the Room`, tone: "good" });
            window.setTimeout(() => setOpen(null), 650);
            return true;
          }}>
            Submit to Room
          </ActionButton>
        </>
      );
    }
    if (me.isHost) {
      return (
        <Button
          look="main"
          block
          icon={PlayIcon}
          onClick={() => {
            setOpen(null);
            send(inRoom ? { type: "beginClip", clipId: item.clip.id } : { type: "pickClip", clip: item.clip });
          }}
        >
          Begin this Clip
        </Button>
      );
    }
    if (inRoom) return <p className="muted">The Host can begin this Clip.</p>;
    const suggested = mySuggestion === item.clip.id;
    return (
      <Button
        look="main"
        block
        icon={suggested ? CheckIcon : HandThumbUpIcon}
        disabled={suggested}
        onClick={() => {
          setOpen(null);
          send({ type: "suggestClip", clipId: item.clip.id });
        }}
      >
        {suggested ? "You suggested this" : "Suggest this Clip"}
      </Button>
    );
  }

  return (
    <Slide key="lobby" className="lobby" from={cameBack ? "left" : "none"}>
      <PlayerRow
        room={room}
        youId={youId}
        onRemove={me.isHost ? (playerId) => send({ type: "removePlayer", playerId }) : undefined}
      />
      <KeepDub room={room} youId={youId} playerKey={playerKey} />
      <div className="lobby-head">
        <h1>{me.isHost ? "Pick a Clip to begin" : "Suggest a Clip"}</h1>
        <ModePicker room={room} send={send} />
      </div>
      <ClipPicker
        packs={[
          {
            id: "starter",
            title: "Starter Set",
            loading: starter.state === "loading",
            items: starter.clips.map((clip) => ({
              clip,
              votes: room.suggestions.filter((s) => s.clipId === clip.id).length,
            })),
            empty: (
              <>
                The Starter Set didn't load. <Button onClick={starter.retry}>Try again</Button>
              </>
            ),
          },
          ...(mine.length > 0 ? [{ id: "mine", title: "My Clips", items: mine.map((m) => ({ clip: m.clip, video: m.video })) }] : []),
          ...(submitted.length > 0 ? [{ id: "submitted", title: "In this Room", items: submitted }] : []),
        ]}
        onOpen={(item, artId) => setOpen({ item, artId })}
      />
      <div className="dock row">
        <Button icon={PlusIcon} onClick={() => setEditing("new")}>
          Make a Clip
        </Button>
        {me.isHost && (
          <Button
            icon={SparklesIcon}
            disabled={!starter.clips.length}
            onClick={() => {
              const clip = starter.clips[Math.floor(Math.random() * starter.clips.length)];
              setOpen({ item: { clip }, artId: `starter-${clip.id}` });
            }}
          >
            Surprise us
          </Button>
        )}
      </div>
      <ClipPreview open={open} players={room.players} onClose={() => setOpen(null)} actions={actions} />
    </Slide>
  );
}

function AssignView({ room, youId, send, canStart, onBack }: { room: Room; youId: string; send: Send; canStart: boolean; onBack: () => void }) {
  const { toast } = useToasts();
  const me = room.players.find((p) => p.id === youId)!;
  const host = room.players.find((p) => p.isHost);
  const clip = room.clip!;
  const anyone = clip.roles.some((r) => room.assignments[r.id]);

  function shareEvenly() {
    const before = room.assignments;
    send({ type: "autoAssign" });
    toast({
      text: "Roles shared evenly",
      ms: 6000,
      action: { label: "Undo", run: () => clip.roles.forEach((r) => send({ type: "assignRole", roleId: r.id, playerId: before[r.id] ?? null })) },
    });
  }

  return (
    <section className="lobby">
      <div className="lobby-head">
        <div>
          <h1>Who voices whom?</h1>
          <p className="muted">{clip.title}. Anyone can change this.</p>
        </div>
        <ModePicker room={room} send={send} />
      </div>
      <motion.ul className="roles" variants={cascade} initial="hidden" animate="shown">
        {clip.roles.map((role) => {
          const count = clip.lines.filter((l) => l.roleId === role.id).length;
          const holder = room.assignments[role.id] ?? null;
          return (
            <motion.li key={role.id} className="panel role" variants={cascadeItem}>
              <Flash value={holder} />
              <span className="role-who">
                <Face name={role.name} src={role.portrait} color={role.color} />
                <span>
                  <b>{role.name}</b>
                  <small>
                    {count} {count === 1 ? "line" : "lines"}
                  </small>
                </span>
              </span>
              <div className="chips" role="group" aria-label={`Who voices ${role.name}`}>
                {[...room.players.map((p) => ({ id: p.id as string | null, name: p.id === youId ? `${p.name} (you)` : p.name })), { id: null, name: "Original audio" }].map(
                  (option) => (
                    <button
                      key={option.id ?? "original"}
                      type="button"
                      className="chip"
                      aria-pressed={holder === option.id}
                      onClick={() => holder !== option.id && send({ type: "assignRole", roleId: role.id, playerId: option.id })}
                    >
                      {holder === option.id && <motion.span layoutId={`pick-${role.id}`} className="chip-pill" transition={spring} />}
                      <span>{option.name}</span>
                    </button>
                  ),
                )}
              </div>
            </motion.li>
          );
        })}
      </motion.ul>
      <div className="dock row">
        <Button look="plain" icon={ArrowLeftIcon} onClick={onBack}>
          Other Clips
        </Button>
        <Button icon={ArrowsRightLeftIcon} onClick={shareEvenly}>
          Share evenly
        </Button>
        {me.isHost ? (
          <Button look="main" icon={MicrophoneIcon} disabled={!canStart || !anyone} onClick={() => send({ type: "startRecording" })}>
            Start recording
          </Button>
        ) : (
          <p className="muted small">{host?.name ?? "The Host"} starts the recording.</p>
        )}
      </div>
      {!canStart && <p className="muted">Waiting for every device to get the Clip.</p>}
    </section>
  );
}

function CheerView({ room, youId, send }: { room: Room; youId: string; send: Send }) {
  const cheered = room.cheers[youId];
  const others = room.players.filter((p) => p.id !== youId);
  const name = others.find((p) => p.id === cheered)?.name;
  return (
    <section className="stack">
      <h1>{cheered ? `You cheered ${name}` : room.phase === "watch" ? "Eyes on the Host Screen" : "Who was best?"}</h1>
      <p className="muted">{others.length === 0 ? "Invite a friend next time, then you can Cheer each other." : "You get one Cheer each Round."}</p>
      {room.phase === "cheer" && !cheered && others.length > 0 && (
        <p className="cheer-clock" style={{ "--for": `${CHEER_MS}ms` } as React.CSSProperties}>
          Cheers close in {CHEER_MS / 1000} seconds
        </p>
      )}
      <div className="cheers">
        {others.map((p) => {
          const picked = cheered === p.id;
          return (
            <motion.button
              key={p.id}
              type="button"
              className={`cheer${picked ? " is-picked" : ""}`}
              disabled={Boolean(cheered)}
              animate={picked ? { scaleX: [1, 1.12, 0.94, 1], scaleY: [1, 0.78, 1.1, 1] } : { opacity: cheered ? 0.4 : 1 }}
              transition={picked ? { duration: 0.45, ease: "easeOut" } : spring}
              onClick={() => send({ type: "cheer", targetId: p.id })}
            >
              <motion.span animate={picked ? { y: [0, 6, -34, 0], rotate: [0, 8, -18, 0], scale: [1, 0.9, 1.5, 1] } : {}} transition={{ duration: 0.55, ease: "easeOut" }}>
                <HandThumbUpIcon className="icon-l" aria-hidden="true" />
              </motion.span>
              <span className="cheer-name">Cheer {p.name}</span>
              {picked && <motion.i className="ring" aria-hidden="true" initial={{ scale: 0.7, opacity: 0.9 }} animate={{ scale: 1.5, opacity: 0 }} transition={{ ...settle, delay: 0.1 }} />}
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
