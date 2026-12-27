import { ALL_FORMATS, AudioSampleSink, BlobSource, CanvasSink, Input } from "mediabunny";

export const PEAKS_PER_SECOND = 100;
const MAX_STILLS = 160;

/** What the timeline draws: small stills and the loudness of the sound. Fills in as the file is read. */
export interface Footage {
  stills: { atMs: number; image: CanvasImageSource; ratio: number }[];
  peaks: Float32Array;
  frameMs: number;
  /** Goes up whenever there is more to draw. */
  version: number;
}

/** Read a video for the timeline. Anything this browser can't decode is left blank, and editing still works. */
export async function readFootage(file: Blob, durationMs: number, onMore: (footage: Footage) => void, signal: AbortSignal): Promise<void> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const footage: Footage = { stills: [], peaks: new Float32Array(Math.ceil((durationMs / 1000) * PEAKS_PER_SECOND) + 1), frameMs: 1000 / 30, version: 0 };
  let told = 0;
  const tell = (force = false) => {
    if (signal.aborted || (!force && performance.now() - told < 200)) return;
    told = performance.now();
    footage.version += 1;
    onMore({ ...footage });
  };

  const stills = async () => {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return;
    const rate = (await track.computePacketStats(120)).averagePacketRate;
    if (rate > 0) footage.frameMs = 1000 / rate;
    const count = Math.max(1, Math.min(MAX_STILLS, Math.ceil(durationMs / 1000)));
    const first = await track.getFirstTimestamp();
    const times = Array.from({ length: count }, (_, i) => Math.max(first, (((i + 0.5) / count) * durationMs) / 1000));
    let i = 0;
    for await (const still of new CanvasSink(track, { height: 112 }).canvasesAtTimestamps(times)) {
      if (signal.aborted) return;
      if (still) footage.stills.push({ atMs: times[i] * 1000, image: still.canvas, ratio: still.canvas.width / still.canvas.height });
      i += 1;
      tell();
    }
  };

  const sound = async () => {
    const track = await input.getPrimaryAudioTrack();
    if (!track || !(await track.canDecode())) return;
    let data = new Float32Array(0);
    for await (const sample of new AudioSampleSink(track).samples()) {
      if (signal.aborted) {
        sample.close();
        return;
      }
      if (data.length < sample.numberOfFrames) data = new Float32Array(sample.numberOfFrames);
      sample.copyTo(data, { planeIndex: 0, format: "f32-planar" });
      for (let f = 0; f < sample.numberOfFrames; f += 4) {
        const slot = Math.floor((sample.timestamp + f / sample.sampleRate) * PEAKS_PER_SECOND);
        const loud = Math.abs(data[f]);
        if (slot >= 0 && slot < footage.peaks.length && loud > footage.peaks[slot]) footage.peaks[slot] = loud;
      }
      sample.close();
      tell();
    }
  };

  await Promise.allSettled([sound(), stills()]);
  tell(true);
}
