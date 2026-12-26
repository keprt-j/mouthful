"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  send: (action: Action) => void;
  clearError: () => void;
}

function seatKey(code: string) {
  return `playerKey:${code}`;
}

/** Connect to a Room and reclaim the same seat after a refresh or brief drop. */
export function useRoom(hello: Hello | null): RoomConnection {
  const [room, setRoom] = useState<Room | null>(null);
  const [youId, setYouId] = useState<string | null>(null);
  const [playerKey, setPlayerKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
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
            setRoom(msg.room);
            setYouId(msg.youId);
          });
        } else if (msg.type === "error") {
          setError(msg.error);
          if (/No Room|seat is gone|already joined|Host key/i.test(msg.error)) closed = true;
        }
      };
      ws.onclose = () => {
        if (closed) return;
        setRoom((r) => {
          if (r?.phase === "closed") return r;
          const wait = Math.min(4000, 300 * 2 ** attempt);
          attempt += 1;
          retry = window.setTimeout(connect, wait);
          return r;
        });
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
    wsRef.current?.send(JSON.stringify({ type: "action", action }));
  }, []);

  return { room, youId, playerKey, error, send, clearError: () => setError(null) };
}
