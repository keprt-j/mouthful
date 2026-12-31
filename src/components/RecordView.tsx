"use client";

import { ArrowPathIcon, CheckIcon, ForwardIcon, MicrophoneIcon, SpeakerWaveIcon, StopIcon } from "@heroicons/react/24/solid";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { assignedLines, currentLine, linesFor } from "@/game/room";
import type { Action, Clip, Line, Room, Take } from "@/game/types";
import { measureMicDelay, openMic, startRecording, uploadTake, type Recorder } from "@/lib/audio";
import { shouldHearOriginal } from "@/lib/clipWindow";
import { levelFromAnalyser, loadClipAudio, peaksForRange, writeLevelAt } from "@/lib/waveform";
import { isYoutubeClipUrl } from "@/lib/youtubeClip";
import { ClipPicture, type ClipClock } from "./ClipPicture";
import { RoundProgress } from "./RoomParts";
import { Button, Spinner, useSlow } from "./ui/Button";
import { Face, Fold, Meter, Odometer } from "./ui/bits";
import { settle, spring } from "./ui/motionPresets";
import { useToasts } from "./ui/Toasts";
import { Waveform } from "./Waveform";

function DelaySlider({ value, onChange }: { value: number; onChange: (ms: number) => void }) {
  return (
    <Fold summary="Advanced">
      <label>
        <span className="split">
          Mic delay <output>{value} ms</output>
        </span>
        <input type="range" min={-200} max={600} step={5} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      </label>
      <p className="muted small">Raise it if your voice lands late in the Dub. Lower it if it lands early.</p>
    </Fold>
  );
}

export function MicCheck({
  stream,
  setStream,
  onDone,
}: {
  stream: MediaStream | null;
  setStream: (s: MediaStream) => void;
  onDone: (ms: number) => void;
}) {
  const [beeps, setBeeps] = useState(0);
  const [step, setStep] = useState<"asking" | "beeping" | "ready" | "failed">("asking");
  const [measured, setMeasured] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const ran = useRef(-1);

  useEffect(() => {
    if (ran.current === attempt) return;
    ran.current = attempt;
    void (async () => {
      setBeeps(0);
      setStep("asking");
      try {
        const mic = stream ?? (await openMic());
        setStream(mic);
        setStep("beeping");
        const ms = await measureMicDelay(mic, setBeeps);
        setMeasured(Math.max(-200, Math.min(600, Math.round(ms))));
        setStep("ready");
      } catch {
        setStep("failed");
      }
    })();
  }, [stream, setStream, attempt]);

  const words = {
    asking: ["Let's hear your mic", "Your browser may ask for permission. Choose Allow."],
    beeping: ["Listening for three beeps", "This lines your voice up with the picture. Turn your sound on."],
    ready: ["Your mic is ready", "Your voice will line up with the picture."],
    failed: ["Couldn't use the mic", "Allow microphone access for this page, then try again."],
  }[step];

  return (
    <section className="panel mic">
      <motion.span
        className={`mic-badge is-${step}`}
        key={`${step}-${beeps}`}
        initial={{ scale: step === "beeping" ? 1.18 : 0.85 }}
        animate={{ scale: 1 }}
        transition={settle}
      >
        {step === "ready" ? <CheckIcon className="icon-l" aria-hidden="true" /> : <MicrophoneIcon className="icon-l" aria-hidden="true" />}
      </motion.span>
      <div role="status">
        <h2>{words[0]}</h2>
        <p className="muted">{words[1]}</p>
      </div>
      <span className="beeps" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <i key={n} className={step === "ready" || beeps >= n ? "is-on" : undefined} />
        ))}
      </span>
      {step === "failed" ? (
        <Button look="main" icon={ArrowPathIcon} onClick={() => setAttempt((n) => n + 1)} block>
          Try again
        </Button>
      ) : (
        <Button look="main" disabled={step !== "ready"} onClick={() => onDone(measured)} block>
          Start voicing
        </Button>
      )}
      <div className="mic-more" style={{ visibility: step === "ready" ? "visible" : "hidden" }}>
        <DelaySlider value={measured} onChange={setMeasured} />
      </div>
    </section>
  );
}

export function RecordView({
  room,
  clip,
  youId,
  playerKey,
  send,
  stream,
  delayMs,
  setDelayMs,
}: {
  room: Room;
  clip: Clip;
  youId: string;
  playerKey: string;
  send: (action: Action) => void;
  stream: MediaStream;
  delayMs: number;
  setDelayMs: (n: number) => void;
}) {
  const clockRef = useRef<ClipClock | null>(null);
  const recButton = useRef<HTMLButtonElement>(null);
  const recorder = useRef<Recorder | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const saving = useRef(false);
  const capturing = useRef(false);
  const heardLines = useRef(new Set<string>());
  const [mode, setMode] = useState<"listen" | "ready" | "recording" | "saving">("ready");
  const playheadRef = useRef(0);
  const [original, setOriginal] = useState<number[]>([]);
  const [live, setLive] = useState<number[] | null>(null);
  const liveRef = useRef<number[] | null>(null);
  const livePaint = useRef(0);
  const [savedWaves, setSavedWaves] = useState<Record<string, number[]>>({});
  const { toast } = useToasts();
  const latest = useRef({ room, savedWaves });
  latest.current = { room, savedWaves };
  const replaced = useRef<{ take: Take; wave?: number[] } | null>(null);
  const slowSave = useSlow(mode === "saving");

  const mine = linesFor(room, youId);
  const line = currentLine(room, youId);
  const hasTake = line ? Boolean(room.takes[youId]?.[line.id]) : false;
  const lineIndex = line ? mine.findIndex((l) => l.id === line.id) : 0;
  const role = line ? clip.roles.find((r) => r.id === line.roleId) : undefined;

  useEffect(() => {
    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const node = ctx.createAnalyser();
    node.fftSize = 2048;
    source.connect(node);
    audioCtx.current = ctx;
    analyser.current = node;
    void ctx.resume();
    return () => {
      source.disconnect();
      void ctx.close();
    };
  }, [stream]);

  useEffect(() => {
    if (!line) return;
    setLive(savedWaves[line.id] ?? null);
    // Restore the take wave for this line only. savedWaves is read at switch time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line?.id]);

  useEffect(() => {
    if (!line) return;
    if (isYoutubeClipUrl(clip.videoUrl)) {
      setOriginal([]);
      return;
    }
    let gone = false;
    loadClipAudio(clip.videoUrl)
      .then((buffer) => {
        if (!gone) setOriginal(peaksForRange(buffer.getChannelData(0), buffer.sampleRate, line.startMs, line.endMs));
      })
      .catch(() => {
        if (!gone) setOriginal([]);
      });
    return () => {
      gone = true;
    };
    // Every Room update brings a new line object. Only a different line needs new peaks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip.videoUrl, line?.id]);

  async function playLineWindow(target: Line, muted: boolean) {
    const clock = clockRef.current;
    if (!clock) return false;
    await clock.ready();
    clock.setMuted(muted);
    clock.setVolume(muted ? 0 : 1);
    return clock.playWindow(target.startMs, target.endMs);
  }

  useEffect(() => {
    if (!line) return;
    let gone = false;
    void (async () => {
      const clock = clockRef.current;
      await clock?.ready();
      await clock?.seekTo(line.startMs);
      if (gone) return;
      if (!shouldHearOriginal(heardLines.current.has(line.id), hasTake) || isYoutubeClipUrl(clip.videoUrl)) {
        setMode("ready");
        return;
      }
      setMode("listen");
      const played = await playLineWindow(line, false);
      if (played && !gone) heardLines.current.add(line.id);
      if (!gone) setMode("ready");
    })();
    return () => {
      gone = true;
      clockRef.current?.pause();
    };
    // Hear the original sample once. Record again never plays it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line?.id]);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const ms = clockRef.current?.getCurrentMs() ?? 0;
      playheadRef.current = line ? Math.max(0, Math.min(1, (ms - line.startMs) / Math.max(1, line.endMs - line.startMs))) : 0;
      if (capturing.current && analyser.current) {
        const t = line ? (ms - line.startMs) / Math.max(1, line.endMs - line.startMs) : 0;
        const level = levelFromAnalyser(analyser.current);
        // Drawn bigger than the real level, so a quiet voice still visibly lands.
        recButton.current?.style.setProperty("--level", Math.min(1, level * 1.8).toFixed(3));
        const next = writeLevelAt(liveRef.current ?? Array.from({ length: original.length || 64 }, () => 0), t, level);
        liveRef.current = next;
        // The waveform reads the ref. React only needs a slower copy for the rest of the booth.
        if (performance.now() - livePaint.current > 50) {
          livePaint.current = performance.now();
          setLive(next);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, line?.id, original.length]);

  function hearLineOnce(target: Line) {
    if (!shouldHearOriginal(heardLines.current.has(target.id), hasTake)) return;
    setMode("listen");
    void playLineWindow(target, false).then((played) => {
      if (played) heardLines.current.add(target.id);
      setMode("ready");
    });
  }

  async function startTake() {
    if (!line) return;
    const old = room.takes[youId]?.[line.id];
    saving.current = false;
    try {
      recorder.current = startRecording(stream);
    } catch {
      toast({ text: "Couldn't start recording. Check microphone access, then reload the page.", tone: "bad" });
      return;
    }
    replaced.current = old ? { take: old, wave: savedWaves[line.id] } : null;
    if (old) send({ type: "redoLine" });
    capturing.current = true;
    const blank = Array.from({ length: original.length || 64 }, () => 0);
    liveRef.current = blank;
    setLive(blank);
    setMode("recording");
    void audioCtx.current?.resume();
    try {
      await playLineWindow(line, true);
    } catch {
      // The Take is still worth keeping if the picture failed.
    }
    if (capturing.current) await finishTake();
  }

  /** Put an earlier Take back. Only possible while its line is still the Current Line. */
  function restore({ take, wave }: { take: Take; wave?: number[] }) {
    if (currentLine(latest.current.room, youId)?.id !== take.lineId) {
      toast({ text: "That line is finished, so its new Take stays." });
      return;
    }
    send({ type: "submitTake", lineId: take.lineId, url: take.url, delayMs: take.delayMs });
    if (wave) setSavedWaves((prev) => ({ ...prev, [take.lineId]: wave }));
  }

  async function finishTake() {
    if (!line || !recorder.current || saving.current) return;
    saving.current = true;
    capturing.current = false;
    recButton.current?.style.setProperty("--level", "0");
    setMode("saving");
    clockRef.current?.pause();
    const blob = await recorder.current.stop();
    recorder.current = null;
    const peaks = liveRef.current;
    if (peaks?.length) setSavedWaves((prev) => ({ ...prev, [line.id]: peaks }));
    try {
      const url = await uploadTake(room.code, youId, line.id, blob, playerKey);
      send({ type: "submitTake", lineId: line.id, url, delayMs });
      const old = replaced.current;
      if (old) toast({ text: "New Take saved", tone: "good", ms: 6000, action: { label: "Use the old one", run: () => restore(old) } });
    } catch {
      const old = replaced.current;
      if (old) restore(old);
      toast({ text: old ? "That Take didn't upload, so your last one is back." : "That Take didn't upload. Record the line again.", tone: "bad" });
    }
    setMode("ready");
  }

  if (room.done[youId] || mine.length === 0 || !line) {
    const [title, text] =
      mine.length === 0
        ? ["You're watching this one", "No Role this Round. The Dub plays on the Host Screen when everyone finishes."]
        : room.done[youId]
          ? ["Your lines are in", "The Dub plays on the Host Screen when everyone finishes."]
          : room.recordingMode === "inTurns"
            ? ["Your turn is coming", "This page switches to your line when it's time."]
            : ["Finishing up", "Saving your last line."];
    return (
      <section className="stack">
        <h1>{title}</h1>
        <p className="muted">{text}</p>
        <RoundProgress room={room} />
      </section>
    );
  }

  const playhead = mode === "listen" || mode === "recording" ? playheadRef.current : hasTake ? 1 : 0;
  const inTurns = room.recordingMode === "inTurns";
  const story = assignedLines(room);
  const at = inTurns ? story.findIndex((l) => l.id === line.id) : lineIndex;
  const total = inTurns ? story.length : mine.length;
  const last = !inTurns && lineIndex === mine.length - 1;
  const takeWave = mode === "recording" ? live : (savedWaves[line.id] ?? live);
  const canHear = shouldHearOriginal(heardLines.current.has(line.id), hasTake);
  const canMove = hasTake && mode !== "recording" && mode !== "saving";
  const recLabel = mode === "recording" ? "Recording. Stop" : mode === "saving" ? "Saving" : mode === "listen" ? "Listen first" : hasTake ? "Record again" : "Record";

  return (
    <section className="booth">
      <div className="booth-top">
        {/* The mic check already counts as the first step. */}
        <Meter value={(at + 1 + (hasTake ? 1 : 0)) / (total + 1)} label={`Line ${at + 1} of ${total}`} />
        <span className="tally">
          Line <Odometer value={at + 1} /> of {total}
        </span>
      </div>
      <ClipPicture ref={clockRef} clip={clip} />
      <motion.div key={line.id} className="booth-line" initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={spring}>
        <span className="booth-role">
          <Face name={role?.name ?? ""} src={role?.portrait} color={role?.color} />
          {role?.name}
        </span>
        <p>{line.text}</p>
      </motion.div>
      <Waveform original={original} live={takeWave} playhead={playhead} playheadRef={playheadRef} moving={mode === "listen" || mode === "recording"} />
      <div className="dock booth-dock">
        <button type="button" className="side-btn" onClick={() => hearLineOnce(line)} disabled={!canHear || mode !== "ready"}>
          <SpeakerWaveIcon className="icon-m" aria-hidden="true" />
          Hear it
        </button>
        <span className="rec-slot">
          <button
            ref={recButton}
            type="button"
            className={`rec is-${mode}`}
            aria-label={recLabel}
            onClick={() => void (mode === "recording" ? finishTake() : startTake())}
            disabled={mode === "listen" || mode === "saving"}
          >
            <span className="rec-core">
              {slowSave ? (
                <Spinner />
              ) : mode === "recording" ? (
                <StopIcon className="icon-l" aria-hidden="true" />
              ) : (
                <MicrophoneIcon className="icon-l" aria-hidden="true" />
              )}
            </span>
          </button>
          <span className="rec-label" aria-hidden="true">
            {recLabel}
          </span>
        </span>
        <button
          type="button"
          className={`side-btn${canMove ? " is-ready" : ""}`}
          onClick={() => send({ type: last ? "finishRecording" : "nextLine" })}
          disabled={!canMove}
        >
          {last ? <CheckIcon className="icon-m" aria-hidden="true" /> : <ForwardIcon className="icon-m" aria-hidden="true" />}
          {last ? "Done" : "Next"}
        </button>
      </div>
      <DelaySlider value={delayMs} onChange={setDelayMs} />
      <RoundProgress room={room} />
    </section>
  );
}
