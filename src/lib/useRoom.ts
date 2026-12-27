"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apply } from "@/game/room";
import type { Action, Room } from "@/game/types";
import { rememberMediaKey } from "@/lib/mediaSession";

type Hello =
  | { type: "hostScreen"; code: string; name: string; hostKey: string }
  | { type: "join"; code: string; name: string; hostKey?: string; playerKey?: string };

export interface RoomConnection {
  room: Room | null;
  youId: string | null;
  playerKey: string | null;
  error: string | null;
  /** False while the socket is down and retrying. */
  online: boolean;
  send: (action: Action) => void;
  sendSignal: (to: string, payload: unknown) => void;
  onSignal: (handler: (from: string, payload: unknown) => void) => () => void;
  clearError: () => void;
}

/** Safe to show before the server answers: small, reversible, and settled by the next state message. */
const PREDICTED = new Set<Action["type"]>(["assignRole", "autoAssign", "setRecordingMode", "suggestClip", "cheer"]);

function seatKey(code: string) {
  return `playerKey:${code}`;
}

/** Connect to a Room and reclaim the same seat after a refresh or brief drop. */
export function useRoom(hello: Hello | null): RoomConnection {
  const [room, setRoom] = useState<Room | null>(null);
  const [youId, setYouId] = useState<string | null>(null);
  const [playerKey, setPlayerKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const youRef = useRef<string | null>(null);
  youRef.current = youId;
  const wsRef = useRef<WebSocket | null>(null);
  const signalHandlers = useRef(new Set<(from: string, payload: unknown) => void>());
  const helloKey = hello ? JSON.stringify(hello) : null;

  useEffect(() => {
    if (!helloKey) return;
    const helloMsg = JSON.parse(helloKey) as Hello;
    let closed = false;
    let retry: number | undefined;
    let attempt = 0;

    const connect = () => {
      const proto = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${proto}://${location.host}/ws`);
      wsRef.current = ws;
      ws.onopen = () => {
        attempt = 0;
        setOnline(true);
        if (helloMsg.type === "join") {
          let stored = sessionStorage.getItem(seatKey(helloMsg.code));
          if (!stored) {
            stored = crypto.randomUUID();
            sessionStorage.setItem(seatKey(helloMsg.code), stored);
          }
          ws.send(JSON.stringify({ ...helloMsg, playerKey: stored }));
        } else {
          void rememberMediaKey(helloMsg.code, helloMsg.hostKey);
          ws.send(JSON.stringify(helloMsg));
        }
      };
      ws.onmessage = (e) => {
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        if (msg.type === "welcome" && helloMsg.type === "join") {
          sessionStorage.setItem(seatKey(helloMsg.code), msg.playerKey);
          setPlayerKey(msg.playerKey);
          setYouId(msg.playerId);
          void rememberMediaKey(helloMsg.code, msg.playerKey).then(() => {
            setRoom((r) => r);
          });
        } else if (msg.type === "state") {
          const key = helloMsg.type === "hostScreen" ? helloMsg.hostKey : sessionStorage.getItem(seatKey(helloMsg.code)) || "";
          void rememberMediaKey(helloMsg.code, key).then(() => {
            if (msg.room?.phase === "closed") closed = true;
            setRoom(msg.room);
            setYouId(msg.youId);
          });
        } else if (msg.type === "error") {
          setError(msg.error);
          if (/No Room|seat is gone|already joined|Host key|removed you|Too many tries/i.test(msg.error)) closed = true;
        } else if (msg.type === "signal" && typeof msg.from === "string") {
          for (const handler of signalHandlers.current) handler(msg.from, msg.payload);
        }
      };
      ws.onclose = () => {
        if (closed) return;
        setOnline(false);
        const wait = Math.min(4000, 300 * 2 ** attempt);
        attempt += 1;
        retry = window.setTimeout(connect, wait);
      };
    };

    connect();
    return () => {
      closed = true;
      window.clearTimeout(retry);
      wsRef.current?.close();
    };
  }, [helloKey]);

  const send = useCallback((action: Action) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      setError("You're offline for a moment. Try that again once you're reconnected.");
      return;
    }
    wsRef.current.send(JSON.stringify({ type: "action", action }));
    const you = youRef.current;
    if (!you || !PREDICTED.has(action.type)) return;
    setRoom((r) => {
      if (!r) return r;
      const next = apply(r, you, action);
      return next.ok ? next.room : r;
    });
  }, []);

  const sendSignal = useCallback((to: string, payload: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: "signal", to, payload }));
  }, []);

  const onSignal = useCallback((handler: (from: string, payload: unknown) => void) => {
    signalHandlers.current.add(handler);
    return () => {
      signalHandlers.current.delete(handler);
    };
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { room, youId, playerKey, error, online, send, sendSignal, onSignal, clearError };
}
