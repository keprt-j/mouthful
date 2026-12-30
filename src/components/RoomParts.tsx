"use client";

import { ArrowPathIcon, HandThumbUpIcon, KeyIcon } from "@heroicons/react/24/solid";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { assignedLines, linesFor } from "@/game/room";
import type { Action, Room } from "@/game/types";
import { lookOf } from "@/lib/accountName";
import { cleanRoomCode } from "@/lib/roomCode";
import { Avatar } from "./Avatar";
import { Button, useSlow } from "./ui/Button";
import { CodeLetters, ConfirmField, Meter, Odometer, Segmented } from "./ui/bits";
import { Menu, type MenuItem } from "./ui/Menu";
import { cascade, cascadeItem, spring } from "./ui/motionPresets";
import { Sheet } from "./ui/Sheet";
import { useToasts } from "./ui/Toasts";
import { Wordmark } from "./Wordmark";

type Send = (action: Action) => void;

export function RoomBar({ code, items, online, showCode = true }: { code: string; items: MenuItem[]; online: boolean; showCode?: boolean }) {
  const lost = useSlow(!online, 600);
  return (
    <header className="bar">
      <Wordmark />
      {showCode && <CodeLetters code={code} size="s" />}
      <Menu label="Room menu" items={items} />
      {lost && (
        <p className="bar-note" role="status">
          <ArrowPathIcon className="icon-xs spin" aria-hidden="true" /> Reconnecting. Your seat is held for 20 seconds.
        </p>
      )}
    </header>
  );
}

const ORDER = { lobby: 0, assign: 1, record: 2, watch: 3, cheer: 3, closed: 4 } as const;

/** Going forward comes in from the right. Going back comes in from the left. */
export function PhasePane({ phase, children }: { phase: Room["phase"]; children: ReactNode }) {
  const at = ORDER[phase];
  const before = useRef(at);
  const from = at === before.current ? 0 : at > before.current ? 44 : -44;
  useEffect(() => {
    before.current = at;
  }, [at]);
  return (
    <motion.div key={at} className="pane" initial={{ opacity: 0, x: from }} animate={{ opacity: 1, x: 0 }} transition={spring}>
      {children}
    </motion.div>
  );
}

/** A page inside a page: opened from the right, returned to from the left. */
export function Slide({ from, className, children }: { from: "right" | "left" | "none"; className?: string; children: ReactNode }) {
  const x = from === "right" ? 44 : from === "left" ? -44 : 0;
  return (
    <motion.div className={className} initial={from === "none" ? false : { opacity: 0, x }} animate={{ opacity: 1, x: 0 }} transition={spring}>
      {children}
    </motion.div>
  );
}

/** A brief light over something another Player just changed. */
export function Flash({ value }: { value: string | null }) {
  const first = useRef(value);
  if (first.current === value) return null;
  first.current = undefined as never;
  return <motion.span key={value ?? "none"} className="flash" aria-hidden="true" initial={{ opacity: 0.45 }} animate={{ opacity: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} />;
}

const MODES = [
  { id: "together", label: "Together" },
  { id: "inTurns", label: "In Turns" },
] as const;

export function modeMenu(room: Room, send: Send): MenuItem["choices"] {
  return MODES.map((m) => ({
    id: m.id,
    label: m.label,
    checked: room.recordingMode === m.id,
    onSelect: () => send({ type: "setRecordingMode", mode: m.id }),
  }));
}

export function ModePicker({ room, send }: { room: Room; send: Send }) {
  return (
    <div className="mode">
      <Segmented
        label="Recording Mode"
        value={room.recordingMode}
        options={[...MODES]}
        onChange={(mode) => send({ type: "setRecordingMode", mode })}
      />
      <p className="muted small">
        {room.recordingMode === "inTurns" ? "One line at a time, in story order." : "Everyone records their own lines at once."}
      </p>
    </div>
  );
}

export function PlayerRow({
  room,
  youId,
  onRemove,
}: {
  room: Room;
  youId?: string;
  onRemove?: (playerId: string) => void;
}) {
  const { undoable } = useToasts();
  /** On their way out, until Undo runs out. */
  const [leaving, setLeaving] = useState<string[]>([]);
  const here = useRef(room.players);
  here.current = room.players;
  function remove({ id, name }: Room["players"][number]) {
    const settle = () => setLeaving((ids) => ids.filter((other) => other !== id));
    setLeaving((ids) => [...ids, id]);
    undoable(
      `Removing ${name}`,
      () => {
        settle();
        if (here.current.some((p) => p.id === id)) onRemove?.(id);
      },
      settle,
    );
  }
  const empty = Math.max(0, 2 - room.players.length);
  return (
    <motion.ul className="players" variants={cascade} initial="hidden" animate="shown" aria-label="Players">
      {room.players.map((p) => (
        <motion.li key={p.id} layout className={`player${leaving.includes(p.id) ? " is-leaving" : ""}`} variants={cascadeItem}>
          <Avatar look={lookOf(p.id)} />
          <span>
            <b>{p.name}</b>
            <small>{[p.id === youId && "You", p.isHost && "Host"].filter(Boolean).join(", ") || "Player"}</small>
          </span>
          {p.cheers > 0 && (
            <span className="cheer-count" title="Cheers">
              <HandThumbUpIcon className="icon-xs" aria-label="Cheers" />
              <Odometer value={p.cheers} />
            </span>
          )}
          {onRemove && !p.isHost && p.id !== youId && !leaving.includes(p.id) && (
            <button type="button" className="player-remove" aria-label={`Remove ${p.name}`} onClick={() => remove(p)}>
              Remove
            </button>
          )}
        </motion.li>
      ))}
      {Array.from({ length: empty }, (_, i) => (
        <li key={`seat-${i}`} className="player is-seat">
          Waiting for a friend
        </li>
      ))}
    </motion.ul>
  );
}

/** How far along everyone is. Rows slide to their new place as people finish. */
export function RoundProgress({ room }: { room: Room }) {
  const turn = room.recordingMode === "inTurns" ? assignedLines(room)[room.turnCursor] : null;
  const turnRole = turn && room.clip?.roles.find((r) => r.id === turn.roleId);
  const rows = room.players
    .map((p) => {
      const total = linesFor(room, p.id).length;
      const saved = Object.keys(room.takes[p.id] ?? {}).length;
      return { p, total, saved, done: Boolean(room.done[p.id]) || (total > 0 && saved === total), now: turn ? room.assignments[turn.roleId] === p.id : false };
    })
    .sort((a, b) => Number(b.now) - Number(a.now) || Number(a.total === 0) - Number(b.total === 0) || b.saved / (b.total || 1) - a.saved / (a.total || 1));
  return (
    <ul className="progress" aria-label="Recording progress">
      {rows.map(({ p, total, saved, done, now }) => (
        <motion.li key={p.id} layout transition={spring} className={now ? "is-now" : undefined}>
          <Avatar look={lookOf(p.id)} />
          <span className="grow">
            <b>{p.name}</b>
            <small>{total === 0 ? "Watching this Round" : now && turnRole ? `Recording ${turnRole.name} now` : done ? "All lines recorded" : "Recording"}</small>
          </span>
          {total > 0 && (
            <>
              {/* Having a Role is the first step, so nobody starts from an empty bar. */}
              <Meter value={(saved + 1) / (total + 1)} label={`${p.name}: ${saved} of ${total} lines`} live={!done} />
              <span className="tally">
                <Odometer value={saved} /> of {total}
              </span>
            </>
          )}
        </motion.li>
      ))}
    </ul>
  );
}

/** Say out loud what other people just changed, so it isn't missed. */
export function useRoomNews(room: Room | null, youId: string | null) {
  const { toast } = useToasts();
  const last = useRef<Room | null>(null);
  useEffect(() => {
    const was = last.current;
    last.current = room;
    if (!room || !was || room.phase === "closed") return;
    const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? "A Player";
    for (const p of room.players) {
      if (p.id !== youId && !was.players.some((q) => q.id === p.id)) toast({ text: `${p.name} joined`, tone: "good" });
    }
    for (const s of room.submittedClips) {
      if (s.playerId !== youId && !was.submittedClips.some((q) => q.clip.id === s.clip.id)) {
        toast({ text: `${name(s.playerId)} submitted “${s.clip.title}”` });
      }
    }
    if (was.phase !== "lobby" && was.phase !== "cheer" && room.phase === "lobby") {
      toast({ text: "The Round was cancelled. Pick another Clip." });
    }
  }, [room, youId, toast]);
}

/** Cancel with a few seconds to change your mind. It only fires if the Round hasn't moved on. */
export function useCancelRound(room: Room | null, send: Send) {
  const { undoable, toast } = useToasts();
  const live = useRef(room);
  live.current = room;
  return () => {
    const from = live.current;
    if (!from?.clip) return;
    undoable("Cancelling this Round for everyone", () => {
      const now = live.current;
      if (now?.clip?.id === from.clip!.id && now.phase === from.phase) send({ type: "cancelDub" });
      else if (now?.phase !== "lobby" && now?.phase !== "closed") toast({ text: "The Round moved on, so it wasn't cancelled." });
    });
  };
}

/** Closing can't be undone, so the Host types the Room Code first. */
export function CloseRoomSheet({ open, code, onClose, send }: { open: boolean; code: string; onClose: () => void; send: Send }) {
  const [typed, setTyped] = useState("");
  useEffect(() => {
    if (open) setTyped("");
  }, [open]);
  const match = typed === code;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Close this Room?"
      footer={
        <Button look="main" block disabled={!match} type="submit" form="close-room">
          Close Room
        </Button>
      }
    >
      <form
        id="close-room"
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!match) return;
          onClose();
          send({ type: "closeRoom" });
        }}
      >
        <p>Everyone is sent out, and submitted Clips and Cheers go with it. This can't be undone.</p>
        <ConfirmField word={code} verb="close it" value={typed} onChange={(text) => setTyped(cleanRoomCode(text))} matches={match} autoCapitalize="characters" />
      </form>
    </Sheet>
  );
}

export function HostKeyForm({ intro, action, onSaved }: { intro: string; action: string; onSaved: (key: string) => void }) {
  const [key, setKey] = useState("");
  // Host keys are read out in groups, so ignore any spaces that come with them.
  const clean = key.replace(/\s+/g, "");
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (clean) onSaved(clean);
      }}
    >
      <p>{intro}</p>
      <label>
        Host key
        <input className="code" value={key} onChange={(e) => setKey(e.target.value)} autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} />
      </label>
      <Button look="main" type="submit" icon={KeyIcon} disabled={!clean}>
        {action}
      </Button>
    </form>
  );
}

/** A page with one message: errors, prompts, endings. */
export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="notice">
      <Wordmark />
      <h1>{title}</h1>
      {children}
    </main>
  );
}

/** The shape of a Room while it opens. */
export function RoomSkeleton({ label }: { label: string }) {
  return (
    <main aria-busy="true" aria-label={label}>
      <header className="bar">
        <Wordmark />
        <span className="bone bone-code" />
        <span className="bone bone-dot" />
      </header>
      <div className="players">
        <span className="bone bone-player" />
        <span className="bone bone-player" />
      </div>
      <span className="bone bone-title" />
      <div className="shelf-row">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="clip-card is-skeleton">
            <span className="clip-art" />
            <span className="bone" />
            <span className="bone bone-short" />
          </span>
        ))}
      </div>
    </main>
  );
}

/** The last thing people see: what they made and who got the Cheers. */
export function Recap({ room, children }: { room: Room; children: ReactNode }) {
  const ranked = [...room.players].sort((a, b) => b.cheers - a.cheers);
  const most = ranked[0]?.cheers ?? 0;
  const cheered = most > 0;
  const who = room.closed?.leftPlayerName;
  return (
    <Notice title={room.lastDub ? "That's a wrap" : "Room closed"}>
      <p className="muted">
        {who ? `${who} left, which closes the Room.` : "The Host closed the Room."}
        {room.lastDub ? ` Your last Dub was “${room.lastDub.clip.title}”.` : ""}
      </p>
      {cheered && (
        <motion.ol className="podium" variants={cascade} initial="hidden" animate="shown">
          {ranked.map((p) => (
            <motion.li key={p.id} variants={cascadeItem} className={p.cheers === most ? "is-top" : undefined}>
              <Avatar look={lookOf(p.id)} />
              <b className="grow">{p.name}</b>
              <HandThumbUpIcon className="icon-s" aria-label="Cheers" />
              <Odometer value={p.cheers} />
            </motion.li>
          ))}
        </motion.ol>
      )}
      <div className="row">{children}</div>
    </Notice>
  );
}
