"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import type { Clip } from "@/game/types";
import { sampleEnded, sampleHoldMs, samplePlayed } from "@/lib/clipWindow";
import { youtubeVideoId } from "@/lib/youtubeClip";
import { YouTubeClipPlayer, type YouTubeClipPlayerHandle } from "./YouTubeClipPlayer";

export interface ClipClock {
  getCurrentMs(): number;
  seekTo(ms: number): Promise<void>;
  play(): Promise<void>;
  playFrom(ms: number): Promise<void>;
  /** Play only [startMs, endMs], then pause. Resolves true if that sample actually played. */
  playWindow(startMs: number, endMs: number): Promise<boolean>;
  pause(): void;
  setMuted(muted: boolean): void;
  setVolume(volume: number): void;
  ready(): Promise<void>;
}

type Props = {
  clip: Clip;
  controls?: boolean;
  muted?: boolean;
  onReady?: () => void;
  onEnded?: () => void;
  onError?: (message: string) => void;
};

function seekVideo(video: HTMLVideoElement, startMs: number) {
  const target = startMs / 1000;
  if (Math.abs(video.currentTime - target) < 0.05) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const done = () => {
      video.removeEventListener("seeked", done);
      resolve();
    };
    video.addEventListener("seeked", done);
    video.currentTime = target;
    window.setTimeout(done, 400);
  });
}

export const ClipPicture = forwardRef<ClipClock, Props>(function ClipPicture(
  { clip, controls = false, muted = false, onReady, onEnded, onError },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const ytRef = useRef<YouTubeClipPlayerHandle>(null);
  const windowGen = useRef(0);
  const videoId = youtubeVideoId(clip.videoUrl);

  useImperativeHandle(ref, () => {
    const nowMs = () => (videoId ? (ytRef.current?.getCurrentMs() ?? 0) : (videoRef.current?.currentTime ?? 0) * 1000);
    const innerPause = () => {
      if (videoId) ytRef.current?.pause();
      else videoRef.current?.pause();
    };
    const pause = () => {
      windowGen.current += 1;
      innerPause();
    };
    const playFrom = async (ms: number) => {
      if (videoId) {
        await ytRef.current?.playFrom(ms);
        return;
      }
      const v = videoRef.current;
      if (!v) return;
      v.currentTime = ms / 1000;
      await v.play();
    };
    const playWindow = async (startMs: number, endMs: number) => {
      const gen = ++windowGen.current;
      innerPause();
      try {
        await playFrom(startMs);
      } catch {
        return false;
      }
      if (windowGen.current !== gen) return false;
      const window = { startMs, endMs };
      const deadline = performance.now() + sampleHoldMs(window);
      return await new Promise<boolean>((resolve) => {
        const tick = () => {
          if (windowGen.current !== gen) return resolve(false);
          const ms = nowMs();
          if (sampleEnded(ms, window) || performance.now() >= deadline) {
            if (windowGen.current === gen) {
              windowGen.current += 1;
              innerPause();
            }
            const played = samplePlayed(ms, window);
            return resolve(played);
          }
          requestAnimationFrame(tick);
        };
        tick();
      });
    };

    if (videoId) {
      return {
        getCurrentMs: nowMs,
        seekTo: (ms) => ytRef.current?.seekTo(ms) ?? Promise.resolve(),
        play: () => ytRef.current?.play() ?? Promise.resolve(),
        playFrom,
        playWindow: (startMs, endMs) => ytRef.current?.playWindow(startMs, endMs) ?? Promise.resolve(false),
        pause,
        setMuted: (value) => {
          if (value) ytRef.current?.mute();
          else ytRef.current?.unMute();
        },
        setVolume: (volume) => ytRef.current?.setVolume(volume),
        ready: () => ytRef.current?.ready() ?? Promise.resolve(),
      };
    }
    return {
      getCurrentMs: nowMs,
      seekTo: (ms) => (videoRef.current ? seekVideo(videoRef.current, ms) : Promise.resolve()),
      async play() {
        await videoRef.current?.play();
      },
      playFrom,
      playWindow,
      pause,
      setMuted: (value) => {
        if (videoRef.current) videoRef.current.muted = value;
      },
      setVolume: (volume) => {
        if (videoRef.current) videoRef.current.volume = volume;
      },
      ready: () => {
        const v = videoRef.current;
        if (!v || v.readyState >= 1) return Promise.resolve();
        return new Promise((resolve) => v.addEventListener("loadedmetadata", () => resolve(), { once: true }));
      },
    };
  }, [videoId]);

  if (videoId) {
    return (
      <div className="picture-frame">
        <YouTubeClipPlayer
          ref={ytRef}
          videoId={videoId}
          sourceStartMs={clip.sourceStartMs}
          durationMs={clip.durationMs}
          controls={controls}
          muted={muted}
          onReady={() => onReady?.()}
          onEnded={onEnded}
          onError={onError}
        />
      </div>
    );
  }

  return (
    <div className="picture-frame">
      <video
        ref={videoRef}
        src={clip.videoUrl}
        poster={clip.videoUrl.startsWith("/clips/") ? clip.videoUrl.replace(/video\.mp4$/, "poster.jpg") : undefined}
        playsInline
        controls={controls}
        muted={muted}
        preload="auto"
        crossOrigin={clip.videoUrl.startsWith("blob:") ? undefined : "use-credentials"}
        onLoadedMetadata={() => onReady?.()}
        onEnded={onEnded}
      />
    </div>
  );
});
