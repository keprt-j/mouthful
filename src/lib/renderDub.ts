"use client";

import type { Room } from "@/game/types";

type Dub = NonNullable<Room["lastDub"]>;

/**
 * Mix the Dub's audio offline (backing sound plus every Take, shifted by the
 * Player's mic delay), play it back with the video onto a canvas, and record
 * the result. Takes as long as the Clip.
 */
export async function renderDub(dub: Dub, onProgress?: (done: number) => void): Promise<Blob> {
  const { clip, assignments, takes } = dub;
  if (clip.videoUrl.startsWith("youtube:")) {
    throw new Error("YouTube Clips cannot be downloaded.");
  }
  const video = document.createElement("video");
  video.src = clip.videoUrl;
  if (!clip.videoUrl.startsWith("blob:")) video.crossOrigin = "use-credentials";
  video.muted = true;
  video.playsInline = true;
  await new Promise((resolve, reject) => {
    video.onloadedmetadata = resolve;
    video.onerror = reject;
  });

  const ctx = new OfflineAudioContext(2, Math.ceil((clip.durationMs / 1000 + 1) * 48000), 48000);
  const decode = async (url: string) => ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());

  // Backing sound: the uploaded stem, or the Clip's own audio.
  const backingUrl = clip.backing.kind === "stem" ? clip.backing.url : clip.videoUrl;
  try {
    const backing = await decode(backingUrl);
    const src = ctx.createBufferSource();
    src.buffer = backing;
    if (clip.backing.kind === "duck") {
      // Silence the original under every assigned line.
      const gain = ctx.createGain();
      for (const line of clip.lines) {
        if (assignments[line.roleId] == null) continue;
        gain.gain.setValueAtTime(1, Math.max(0, line.startMs / 1000 - 0.01));
        gain.gain.setValueAtTime(0, line.startMs / 1000);
        gain.gain.setValueAtTime(1, line.endMs / 1000 + 0.15);
      }
      src.connect(gain).connect(ctx.destination);
    } else {
      src.connect(ctx.destination);
    }
    src.start();
  } catch {
    // A Clip with no decodable audio still gets its Takes.
  }

  for (const take of takes) {
    const line = clip.lines.find((l) => l.id === take.lineId);
    if (!line) continue;
    try {
      const src = ctx.createBufferSource();
      src.buffer = await decode(take.url);
      src.connect(ctx.destination);
      src.start(Math.max(0, line.startMs - take.delayMs) / 1000);
    } catch {
      // Skip a Take that fails to decode rather than losing the whole Dub.
    }
  }
  const mixed = await ctx.startRendering();

  const play = new AudioContext();
  const dest = play.createMediaStreamDestination();
  const source = play.createBufferSource();
  source.buffer = mixed;
  source.connect(dest);
  source.connect(play.destination);

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth || 1280;
  canvas.height = video.videoHeight || 720;
  const g = canvas.getContext("2d")!;
  const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const mimeType = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((resolve) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType }));
  });

  rec.start();
  video.currentTime = 0;
  await video.play();
  source.start();
  await new Promise<void>((resolve) => {
    const draw = () => {
      g.drawImage(video, 0, 0, canvas.width, canvas.height);
      onProgress?.(Math.min(1, video.currentTime / Math.max(0.1, video.duration)));
      if (video.ended) resolve();
      else requestAnimationFrame(draw);
    };
    draw();
  });
  source.stop();
  rec.stop();
  const blob = await done;
  await play.close();
  return blob;
}
