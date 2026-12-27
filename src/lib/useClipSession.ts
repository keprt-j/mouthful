"use client";

import { useEffect, useRef, useState } from "react";
import type { Clip, Room } from "@/game/types";
import { ClipSession, resolveClip, SCREEN_ID } from "@/lib/clipPeer";
import type { RoomConnection } from "@/lib/useRoom";

export function useClipSession(
  room: Room | null,
  youId: string | null,
  isScreen: boolean,
  sendSignal: RoomConnection["sendSignal"],
  onSignal: RoomConnection["onSignal"],
) {
  const sessionRef = useRef<ClipSession | null>(null);
  const [, setTick] = useState(0);
  const selfId = isScreen ? SCREEN_ID : youId;

  useEffect(() => {
    if (!selfId) return;
    const session = new ClipSession(selfId, (to, payload) => sendSignal(to, payload));
    session.onChange = () => setTick((n) => n + 1);
    sessionRef.current = session;
    const stop = onSignal((from, payload) => session.handleSignal(from, payload));
    return () => {
      stop();
      session.close();
      sessionRef.current = null;
    };
  }, [selfId, sendSignal, onSignal]);

  useEffect(() => {
    if (room) sessionRef.current?.sync(room);
  }, [room]);

  const session = sessionRef.current;
  return {
    session,
    error: session?.error ?? null,
    resolve: (clip: Clip | null | undefined) => (clip ? resolveClip(clip) : null),
    ready: (clip: Clip | null | undefined) => session?.ready(clip) ?? (!clip || !clip.videoUrl.startsWith("peer:")),
    everyoneHas: (clip: Clip | null | undefined) =>
      session?.everyoneHas(clip) ?? (!clip || !clip.videoUrl.startsWith("peer:")),
    resend: (clipId: string) => session?.resend(clipId),
  };
}
