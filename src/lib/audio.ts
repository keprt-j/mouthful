"use client";

/** Pick a recording format the browser supports; Opus in WebM where possible. */
export function recordingMimeType(): string {
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  return options.find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) ?? "";
}

export async function openMic(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
}

export interface Recorder {
  stop: () => Promise<Blob>;
}

export function startRecording(stream: MediaStream): Recorder {
  const mimeType = recordingMimeType();
  const rec = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 48000 } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start();
  return {
    stop: () =>
      new Promise((resolve) => {
        rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType }));
        rec.stop();
      }),
  };
}

/**
 * Microphone delay test: play three beeps, record them, and measure how late
 * each beep shows up in the recording. Returns the median delay in ms.
 */
export async function measureMicDelay(stream: MediaStream, onBeep?: (n: number) => void): Promise<number> {
  const ctx = new AudioContext();
  const recorder = startRecording(stream);
  const started = performance.now();
  const beepTimes: number[] = [];
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 500));
    beepTimes.push(performance.now() - started);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 1000;
    gain.gain.value = 0.4;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
    onBeep?.(i + 1);
  }
  await new Promise((r) => setTimeout(r, 600));
  const blob = await recorder.stop();
  const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
  await ctx.close();

  const data = buffer.getChannelData(0);
  const rate = buffer.sampleRate;
  const window = Math.floor(rate * 0.005);
  const energy: number[] = [];
  for (let i = 0; i + window <= data.length; i += window) {
    let sum = 0;
    for (let j = 0; j < window; j++) sum += data[i + j] * data[i + j];
    energy.push(Math.sqrt(sum / window));
  }
  const peak = Math.max(...energy);
  const delays: number[] = [];
  for (const t of beepTimes) {
    const from = Math.floor(t / 5);
    const to = Math.min(energy.length, from + 100); // look up to 500 ms ahead
    const hit = energy.slice(from, to).findIndex((e) => e > peak * 0.5);
    if (hit >= 0) delays.push(hit * 5);
  }
  if (!delays.length) return 0;
  delays.sort((a, b) => a - b);
  return delays[Math.floor(delays.length / 2)];
}

export async function uploadTake(code: string, playerId: string, lineId: string, blob: Blob, playerKey: string): Promise<string> {
  const res = await fetch(`/api/rooms/${code}/takes?player=${playerId}&line=${lineId}`, {
    method: "POST",
    headers: { "content-type": blob.type || "audio/webm", "x-player-key": playerKey },
    body: blob,
  });
  if (!res.ok) throw new Error("Upload failed");
  return (await res.json()).url;
}
