"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Action, Room } from "@/game/types";

type Hello =
  | { type: "hostScreen"; code: string; name: string }
  | { type: "join"; code: string; name: string; hostKey?: string };

export interface RoomConnection {
  room: Room | null;
  youId: string | null;
  error: string | null;
  send: (action: Action) => void;
  clearError: () => void;
}

/** Connect to a Room over the WebSocket service and keep the latest state. */
export function useRoom(hello: Hello | null): RoomConnection {
  const [room, setRoom] = useState<Room | null>(null);
  const [youId, setYouId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const helloKey = hello ? JSON.stringify(hello) : null;

  useEffect(() => {
    if (!helloKey) return;
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${location.host}/ws`);
    wsRef.current = ws;
    ws.onopen = () => ws.send(helloKey);
    ws.onmessage = (e) => {
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      if (msg.type === "state") {
        setRoom(msg.room);
        setYouId(msg.youId);
      } else if (msg.type === "error") {
        setError(msg.error);
      }
    };
    ws.onclose = () => {
      setRoom((r) => (r && r.phase !== "closed" ? { ...r, phase: "closed", closed: { reason: "disconnected" } } : r));
    };
    return () => ws.close();
  }, [helloKey]);

  const send = useCallback((action: Action) => {
    wsRef.current?.send(JSON.stringify({ type: "action", action }));
  }, []);

  return { room, youId, error, send, clearError: () => setError(null) };
}
