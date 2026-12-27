import { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, Quality, type AudioSample, type VideoSample } from "mediabunny";
import { joined, keptParts } from "./cutMath";
import type { Span } from "./timelineMath";

/**
 * Keep only these pieces of a video or a music track, back to back, as an MP4.
 * One piece is copied without re-encoding where it can be. Several are re-encoded.
 */
export async function cutMedia(file: Blob, pieces: Span[], onProgress?: (done: number) => void): Promise<Blob> {
  const parts = joined(pieces);
  const from = parts[0].startMs;
  // The converter hands over samples timed from the start of the first piece.
  const kept = parts.map((p) => ({ startMs: p.startMs - from, endMs: p.endMs - from }));
  const spanOf = (s: AudioSample | VideoSample) => ({ startMs: s.timestamp * 1000, endMs: (s.timestamp + s.duration) * 1000 });

  const video = (sample: VideoSample) =>
    keptParts(spanOf(sample), kept).map((part) => {
      const copy = sample.clone();
      copy.setTimestamp(part.atMs / 1000);
      copy.setDuration((part.endMs - part.startMs) / 1000);
      return copy;
    });

  const audio = (sample: AudioSample) => {
    const span = spanOf(sample);
    const frame = (ms: number) => Math.max(0, Math.min(sample.numberOfFrames, Math.round(((ms - span.startMs) / 1000) * sample.sampleRate)));
    return keptParts(span, kept).flatMap((part) => {
      const [a, b] = [frame(part.startMs), frame(part.endMs)];
      if (b <= a) return [];
      const copy = sample.trim(a, b);
      copy.setTimestamp(part.atMs / 1000);
      return [copy];
    });
  };

  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const target = new BufferTarget();
  const track = await input.getPrimaryVideoTrack();
  // A little above the source, because re-encoding loses some. The cap keeps 5 minutes under the Room's upload limit.
  const stats = track ? await track.computePacketStats(300) : null;
  const bitrate = Math.round(Math.max(1_500_000, Math.min(5_000_000, (stats?.averageBitrate ?? 0) * 1.6)));
  // Above 30 frames a second Chrome's encoder on a Mac runs to twice the bitrate it was given.
  const frameRate = (stats?.averagePacketRate ?? 0) > 31 ? { frameRate: 30 } : {};
  const conversion = await Conversion.init({
    input,
    output: new Output({ format: new Mp4OutputFormat(), target }),
    tracks: "primary",
    trim: { start: from / 1000, end: parts.at(-1)!.endMs / 1000 },
    ...(parts.length > 1 ? { video: { process: video, quality: new Quality({ bitrate }), ...frameRate }, audio: { process: audio } } : {}),
    showWarnings: false,
  });
  const lost = conversion.discardedTracks.some((d) => d.reason.endsWith("_codec"));
  if (!conversion.isValid || lost) throw new Error("This browser can't cut that file. Try Chrome, or an MP4.");
  if (onProgress) conversion.onProgress = (done) => onProgress(done);
  await conversion.execute();
  if (!target.buffer) throw new Error("Couldn't cut that file. Try again.");
  return new Blob([target.buffer], { type: track ? "video/mp4" : "audio/mp4" });
}
