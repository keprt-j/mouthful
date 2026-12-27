/** One voice sample: the original line's timed slice of the Clip. */
export type SampleWindow = { startMs: number; endMs: number };

/** True once playback has reached the end of this sample. */
export function sampleEnded(nowMs: number, window: SampleWindow, slackMs = 80): boolean {
  return nowMs >= window.endMs - slackMs;
}

/**
 * Wall-clock cap for one sample. Shorter than the Clip, so a stuck clock
 * cannot let the rest of the video play.
 */
export function sampleHoldMs(window: SampleWindow): number {
  return Math.max(80, window.endMs - window.startMs + 150);
}

/** True if the playhead actually moved through this sample, not just sat on the start frame. */
export function samplePlayed(nowMs: number, window: SampleWindow): boolean {
  return sampleEnded(nowMs, window) || nowMs > window.startMs + 80;
}

/** Hear the original only before the first Take of this sample. */
export function shouldHearOriginal(heard: boolean, hasTake: boolean): boolean {
  return !heard && !hasTake;
}
