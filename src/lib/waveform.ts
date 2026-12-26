const cache = new Map<string, Promise<AudioBuffer>>();

/** Decode a Clip's audio once per URL. */
export function loadClipAudio(url: string): Promise<AudioBuffer> {
  let pending = cache.get(url);
  if (!pending) {
    pending = (async () => {
      const ctx = new AudioContext();
      try {
        return await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      } finally {
        await ctx.close();
      }
    })();
    cache.set(url, pending);
  }
  return pending;
}

/** Peak envelope for one line, normalised to 0–1. */
export function peaksForRange(
  samples: Float32Array,
  sampleRate: number,
  startMs: number,
  endMs: number,
  buckets = 128,
): number[] {
  const start = Math.max(0, Math.floor((startMs / 1000) * sampleRate));
  const end = Math.min(samples.length, Math.ceil((endMs / 1000) * sampleRate));
  const span = Math.max(1, end - start);
  const peaks: number[] = [];
  for (let i = 0; i < buckets; i++) {
    const from = start + Math.floor((i / buckets) * span);
    const to = start + Math.floor(((i + 1) / buckets) * span);
    let peak = 0;
    for (let j = from; j < to; j++) peak = Math.max(peak, Math.abs(samples[j] ?? 0));
    peaks.push(peak);
  }
  const max = Math.max(...peaks, 0.001);
  return peaks.map((p) => p / max);
}

export function peaksFromAnalyser(analyser: AnalyserNode, buckets = 128): number[] {
  const data = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(data);
  const peaks: number[] = [];
  const span = data.length / buckets;
  for (let i = 0; i < buckets; i++) {
    const from = Math.floor(i * span);
    const to = Math.floor((i + 1) * span);
    let peak = 0;
    for (let j = from; j < to; j++) peak = Math.max(peak, Math.abs((data[j] ?? 128) - 128) / 128);
    peaks.push(peak);
  }
  return peaks;
}

/** Instantaneous mic level, 0–1, for matching against the original line. */
export function levelFromAnalyser(analyser: AnalyserNode): number {
  const data = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(data);
  let peak = 0;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs((data[i] ?? 128) - 128) / 128);
  return peak;
}

/** Write a live level into the take envelope at time t (0–1). */
export function writeLevelAt(peaks: number[], t: number, level: number): number[] {
  const next = peaks.slice();
  const i = Math.max(0, Math.min(next.length - 1, Math.floor(Math.max(0, Math.min(1, t)) * next.length)));
  next[i] = Math.max(next[i] ?? 0, Math.max(0, Math.min(1, level)));
  return next;
}
