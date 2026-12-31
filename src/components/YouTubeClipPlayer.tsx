"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useRef } from "react";
import { sampleEnded, sampleHoldMs, samplePlayed } from "@/lib/clipWindow";
import { youtubeClipMs } from "@/lib/youtubeClip";

export interface YouTubeClipPlayerHandle {
  getCurrentMs(): number;
  seekTo(ms: number): Promise<void>;
  play(): Promise<void>;
  playFrom(ms: number): Promise<void>;
  playWindow(startMs: number, endMs: number): Promise<boolean>;
  pause(): void;
  mute(): void;
  unMute(): void;
  setVolume(unit: number): void;
  getDurationMs(): number;
  ready(): Promise<void>;
}

type Props = {
  videoId: string;
  /** Clip-local 0 is this many ms into the YouTube video. */
  sourceStartMs?: number;
  /** When set, reaching this Clip length pauses and calls onEnded. */
  durationMs?: number;
  controls?: boolean;
  muted?: boolean;
  onReady?: (info: { durationMs: number; title: string }) => void;
  onEnded?: () => void;
  onError?: (message: string) => void;
};

interface YTPlayer {
  destroy(): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  mute(): void;
  unMute(): void;
  setVolume(n: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getVideoData(): { title?: string };
}

declare global {
  interface Window {
    YT?: {
      Player: new (el: HTMLElement | string, opts: Record<string, unknown>) => YTPlayer;
      PlayerState: { ENDED: number; PLAYING: number };
      get?: (id: string) => YTPlayer | undefined;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiLoading: Promise<void> | null = null;

function loadApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (apiLoading) return apiLoading;
  apiLoading = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    if (!document.querySelector("script[src='https://www.youtube.com/iframe_api']")) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(script);
    }
    if (window.YT?.Player) resolve();
  });
  return apiLoading;
}

function waitFor(ok: () => boolean, ms: number): Promise<boolean> {
  const started = performance.now();
  return new Promise((resolve) => {
    const tick = () => {
      if (ok()) return resolve(true);
      if (performance.now() - started > ms) return resolve(false);
      requestAnimationFrame(tick);
    };
    tick();
  });
}

function playing(p: YTPlayer): boolean {
  return p.getPlayerState() === window.YT?.PlayerState.PLAYING;
}

export const YouTubeClipPlayer = forwardRef<YouTubeClipPlayerHandle, Props>(function YouTubeClipPlayer(
  { videoId, sourceStartMs = 0, durationMs, controls = false, muted = false, onReady, onEnded, onError },
  ref,
) {
  const slotId = useId().replace(/:/g, "");
  const hostRef = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const isReady = useRef(false);
  const ended = useRef(false);
  const playToken = useRef(0);
  const windowGen = useRef(0);
  const sampleEndMs = useRef<number | null>(null);
  const onReadyRef = useRef(onReady);
  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onError);
  onReadyRef.current = onReady;
  onEndedRef.current = onEnded;
  onErrorRef.current = onError;

  function livePlayer(): YTPlayer | null {
    const found: YTPlayer[] = [];
    const seen = new Set<string>();
    const add = (id: string | undefined | null) => {
      if (!id || seen.has(id)) return;
      seen.add(id);
      try {
        const next = window.YT?.get?.(id);
        if (next && typeof next.getCurrentTime === "function") found.push(next);
      } catch {
        // Iframe may be mid-replace.
      }
    };
    add(`yt-${slotId}`);
    add(hostRef.current?.id);
    for (const el of document.querySelectorAll<HTMLElement>(".yt-frame iframe, .yt-frame [id^='yt-']")) add(el.id);
    const playingNow = found.find((p) => {
      try {
        return playing(p) || p.getCurrentTime() > 0.15;
      } catch {
        return false;
      }
    });
    const next = playingNow ?? found[0] ?? player.current;
    if (next && typeof next.getCurrentTime === "function") player.current = next;
    return next && typeof next.getCurrentTime === "function" ? next : null;
  }

  function clipMs(): number {
    const p = livePlayer();
    if (!p || typeof p.getCurrentTime !== "function") return 0;
    try {
      return youtubeClipMs(p.getCurrentTime(), sourceStartMs);
    } catch {
      return 0;
    }
  }

  function pausePlayback() {
    windowGen.current += 1;
    playToken.current += 1;
    sampleEndMs.current = null;
    livePlayer()?.pauseVideo();
  }

  async function playFrom(ms: number) {
    const p = livePlayer();
    if (!p) throw new Error("YouTube player is not ready.");
    const token = ++playToken.current;
    ended.current = false;
    p.playVideo();
    p.seekTo((sourceStartMs + ms) / 1000, true);
    if (!(await waitFor(() => playing(p) && playToken.current === token, 2500))) {
      if (playToken.current !== token) return;
      throw new Error("YouTube did not start playing.");
    }
  }

  async function playWindow(startMs: number, endMs: number): Promise<boolean> {
    const gen = ++windowGen.current;
    sampleEndMs.current = endMs;
    try {
      await playFrom(startMs);
    } catch {
      if (windowGen.current === gen) sampleEndMs.current = null;
      return false;
    }
    if (windowGen.current !== gen) return false;
    const window = { startMs, endMs };
    const deadline = performance.now() + sampleHoldMs(window);
    return await new Promise((resolve) => {
      const tick = () => {
        if (windowGen.current !== gen) return resolve(false);
        const ms = clipMs();
        if (sampleEnded(ms, window) || performance.now() >= deadline) {
          if (windowGen.current === gen) pausePlayback();
          return resolve(samplePlayed(ms, window));
        }
        requestAnimationFrame(tick);
      };
      tick();
    });
  }

  useImperativeHandle(ref, () => ({
    getCurrentMs: clipMs,
    async seekTo(ms: number) {
      const p = livePlayer();
      if (!p) return;
      const target = (sourceStartMs + ms) / 1000;
      p.seekTo(target, true);
      await waitFor(() => Math.abs(p.getCurrentTime() - target) < 0.4, 1500);
    },
    async play() {
      const p = livePlayer();
      if (!p) throw new Error("YouTube player is not ready.");
      const token = ++playToken.current;
      ended.current = false;
      p.playVideo();
      if (!(await waitFor(() => playing(p) && playToken.current === token, 2500))) {
        if (playToken.current !== token) return;
        throw new Error("YouTube did not start playing.");
      }
    },
    playFrom,
    playWindow,
    pause: pausePlayback,
    mute() {
      livePlayer()?.mute();
    },
    unMute() {
      livePlayer()?.unMute();
    },
    setVolume(unit: number) {
      livePlayer()?.setVolume(Math.round(Math.max(0, Math.min(1, unit)) * 100));
    },
    getDurationMs() {
      return Math.round((livePlayer()?.getDuration() ?? 0) * 1000);
    },
    ready() {
      return waitFor(() => isReady.current, 15000).then(() => undefined);
    },
  }));

  useEffect(() => {
    let gone = false;
    let created: YTPlayer | null = null;
    let poll = 0;
    isReady.current = false;

    const errorMessage = (code: number) => {
      if (code === 100) return "This video is no longer on YouTube.";
      if (code === 101 || code === 150) return "This video cannot be played here. The owner turned embedding off.";
      if (code === 2) return "That YouTube link is not a valid video.";
      return "YouTube could not play this video.";
    };

    void (async () => {
      await loadApi();
      if (gone || !window.YT?.Player) return;
      const host = hostRef.current;
      if (!host) return;
      created = new window.YT.Player(host, {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: {
          playsinline: 1,
          modestbranding: 1,
          rel: 0,
          fs: 0,
          controls: controls ? 1 : 0,
          origin: window.location.origin,
          start: Math.floor(sourceStartMs / 1000),
        },
        events: {
          onReady: () => {
            if (gone) return;
            player.current = created;
            isReady.current = true;
            if (muted) created?.mute();
            if (sourceStartMs > 0) created?.seekTo(sourceStartMs / 1000, true);
            onReadyRef.current?.({
              durationMs: Math.round((created?.getDuration() ?? 0) * 1000),
              title: created?.getVideoData().title ?? "",
            });
          },
          onError: (event: { data: number }) => {
            onErrorRef.current?.(errorMessage(event.data));
          },
          onStateChange: (event: { data: number }) => {
            if (event.data === window.YT?.PlayerState.ENDED && !ended.current) {
              ended.current = true;
              onEndedRef.current?.();
            }
          },
        },
      });
      player.current = created;
    })();

    const tick = () => {
      const p = livePlayer();
      const ms = clipMs();
      if (sampleEndMs.current != null && p && sampleEnded(ms, { startMs: 0, endMs: sampleEndMs.current })) {
        p.pauseVideo();
      } else if (durationMs && p && !ended.current && ms >= durationMs - 80) {
        ended.current = true;
        p.pauseVideo();
        onEndedRef.current?.();
      }
      const active = !document.hidden && p && (playing(p) || sampleEndMs.current != null);
      poll = active ? requestAnimationFrame(tick) : (window.setTimeout(tick, 200) as unknown as number);
    };
    poll = requestAnimationFrame(tick);

    return () => {
      gone = true;
      cancelAnimationFrame(poll);
      window.clearTimeout(poll);
      try {
        created?.destroy();
      } catch {
        // Player may already be gone.
      }
      player.current = null;
    };
    // Recreate only when the video or window changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, sourceStartMs, durationMs, controls, slotId]);

  return (
    <div className="yt-frame">
      <div id={`yt-${slotId}`} ref={hostRef} />
    </div>
  );
});
