"use client";

import { useRef, useState } from "react";
import { cuesToClipParts, parseSubtitles } from "@/game/subtitles";
import type { Clip, Role } from "@/game/types";
import { createIndexedDbClipLibrary, publishLibraryClip } from "@/lib/clipLibrary";
import { trimVideo } from "@/lib/trimVideo";

const ROLE_COLORS = ["#1f8a84", "#e0a100", "#b42318", "#c46b2c", "#3b5bdb", "#0b7285", "#9c36b5", "#2b8a3e"];

/** Room-only Clip editor: load a video, trim, mark lines, grab portraits, save to My Clips. */
export function ClipEditor({
  code,
  hostKey,
  onReady,
  onCancel,
}: {
  code: string;
  hostKey: string;
  onReady: (clip: Clip) => void;
  onCancel: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const [title, setTitle] = useState("My Clip");
  const [roles, setRoles] = useState<Role[]>([{ id: "r1", name: "Role 1", color: ROLE_COLORS[0] }]);
  const [lines, setLines] = useState<Clip["lines"]>([]);
  const [markStart, setMarkStart] = useState<number | null>(null);
  const [stem, setStem] = useState<File | null>(null);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stemRef = useRef<HTMLAudioElement>(null);

  function loadVideo(f: File) {
    setFile(f);
    setUrl(URL.createObjectURL(f));
  }

  async function importSubs(f: File) {
    const { roles: r, lines: l } = cuesToClipParts(parseSubtitles(await f.text()));
    if (r.length) setRoles(r.map((role, i) => ({ ...role, color: role.color || ROLE_COLORS[i % ROLE_COLORS.length] })));
    setLines(l);
  }

  function mark() {
    const ms = Math.round((videoRef.current?.currentTime ?? 0) * 1000);
    if (markStart === null) return setMarkStart(ms);
    const startMs = Math.min(markStart, ms);
    const endMs = Math.max(markStart, ms);
    setLines((ls) =>
      [...ls, { id: `l${Date.now()}`, roleId: roles[0].id, startMs, endMs, text: "" }].sort((a, b) => a.startMs - b.startMs),
    );
    setMarkStart(null);
  }

  async function grabPortrait(roleId: string) {
    const v = videoRef.current;
    if (!v) return;
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const side = Math.min(v.videoWidth, v.videoHeight);
    const sx = (v.videoWidth - side) / 2;
    const sy = (v.videoHeight - side) / 2;
    ctx.drawImage(v, sx, sy, side, side, 0, 0, 96, 96);
    const portrait = canvas.toDataURL("image/jpeg", 0.72);
    setRoles((rs) => rs.map((r) => (r.id === roleId ? { ...r, portrait } : r)));
  }

  function testPlay() {
    const v = videoRef.current;
    if (!v) return;
    const end = trimEnd ?? durationMs;
    v.currentTime = trimStart / 1000;
    void v.play();
    if (stem && stemRef.current) {
      stemRef.current.currentTime = trimStart / 1000;
      void stemRef.current.play().catch(() => {});
    }
    const id = window.setInterval(() => {
      const ms = v.currentTime * 1000;
      const inLine = lines.some((l) => ms >= l.startMs && ms <= l.endMs);
      v.muted = Boolean(stem);
      v.volume = stem ? 0 : inLine ? 0 : 1;
      if (v.paused || ms >= end) {
        v.pause();
        stemRef.current?.pause();
        window.clearInterval(id);
      }
    }, 50);
  }

  async function finish(saveOnly: boolean) {
    if (!file || !lines.length) return;
    if (lines.some((l) => !l.text.trim())) {
      setStatus("Every line needs the words being said.");
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const end = trimEnd ?? durationMs;
      const trimmed = trimStart > 0 || (trimEnd !== null && trimEnd < durationMs);
      const video = trimmed ? await trimVideo(file, trimStart, end) : file;
      const shift = trimmed ? trimStart : 0;
      const clipDuration = trimmed ? end - trimStart : durationMs;
      const clip: Clip = {
        id: `mine-${Date.now()}`,
        title: title.trim() || "My Clip",
        durationMs: clipDuration,
        videoUrl: "",
        backing: stem ? { kind: "stem", url: "" } : { kind: "duck" },
        roles,
        lines: lines
          .filter((l) => l.startMs >= trimStart && l.endMs <= end)
          .map((l) => ({ ...l, startMs: l.startMs - shift, endMs: l.endMs - shift, text: l.text.trim() })),
        roomOnly: true,
      };
      if (!clip.lines.length) throw new Error("No lines in the trimmed range.");
      const library = createIndexedDbClipLibrary();
      await library.save({ clip, video, stem: stem ?? undefined });
      if (saveOnly) {
        setStatus("Saved to My Clips on this device.");
        setBusy(false);
        return;
      }
      const published = await publishLibraryClip(code, hostKey, { clip, video, stem: stem ?? undefined });
      onReady(published);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not save this Clip.");
    }
    setBusy(false);
  }

  return (
    <section className="stack">
      <h2>Clip editor</h2>
      <p className="muted">
        Use a video you have the right to play. Saved Clips stay on this device. Movie and streamer rips are not part of the
        Starter Set.
      </p>
      {!url ? (
        <label>
          Choose a video (up to 5 minutes)
          <input type="file" accept="video/*" onChange={(e) => e.target.files?.[0] && loadVideo(e.target.files[0])} />
        </label>
      ) : (
        <>
          <video
            ref={videoRef}
            src={url}
            controls
            playsInline
            onLoadedMetadata={(e) => {
              const d = Math.round(e.currentTarget.duration * 1000);
              setDurationMs(d);
              if (d > 5 * 60 * 1000) {
                alert("Room-only Clips can be up to 5 minutes.");
                setUrl(null);
              }
            }}
          />
          {stem && <audio ref={stemRef} src={URL.createObjectURL(stem)} preload="auto" />}
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="row">
            <button type="button" onClick={() => setTrimStart(Math.round((videoRef.current?.currentTime ?? 0) * 1000))}>
              Trim start: {(trimStart / 1000).toFixed(1)} s
            </button>
            <button type="button" onClick={() => setTrimEnd(Math.round((videoRef.current?.currentTime ?? 0) * 1000))}>
              Trim end: {trimEnd === null ? "end of Clip" : `${(trimEnd / 1000).toFixed(1)} s`}
            </button>
          </div>
          <label>
            Import SRT or VTT subtitles
            <input type="file" accept=".srt,.vtt" onChange={(e) => e.target.files?.[0] && void importSubs(e.target.files[0])} />
          </label>
          {roles.map((r, i) => (
            <div key={r.id} className="row">
              {r.portrait && <img src={r.portrait} alt="" width={40} height={40} />}
              <input
                className="grow"
                value={r.name}
                onChange={(e) => setRoles(roles.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
              />
              <button type="button" onClick={() => void grabPortrait(r.id)}>
                Grab portrait
              </button>
            </div>
          ))}
          {roles.length < 8 && (
            <button
              type="button"
              onClick={() =>
                setRoles([
                  ...roles,
                  { id: `r${roles.length + 1}`, name: `Role ${roles.length + 1}`, color: ROLE_COLORS[roles.length % ROLE_COLORS.length] },
                ])
              }
            >
              Add Role
            </button>
          )}
          <button type="button" onClick={mark}>
            {markStart === null ? "Mark line start" : `Mark line end (started at ${(markStart / 1000).toFixed(1)} s)`}
          </button>
          <ul className="stack">
            {lines.map((l, i) => (
              <li key={l.id} className="stack">
                <div className="row">
                  <span>
                    {(l.startMs / 1000).toFixed(1)}–{(l.endMs / 1000).toFixed(1)} s
                  </span>
                  <select value={l.roleId} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, roleId: e.target.value } : x)))}>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                    Remove
                  </button>
                </div>
                <input
                  value={l.text}
                  placeholder="What the line says"
                  onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
                />
              </li>
            ))}
          </ul>
          <button type="button" onClick={testPlay} disabled={!lines.length}>
            Test-play the Clip
          </button>
          <label>
            {stem ? `Music track: ${stem.name}` : "Optional music-only track"}
            <input type="file" accept="audio/*" onChange={(e) => setStem(e.target.files?.[0] ?? null)} />
          </label>
        </>
      )}
      {status && <p>{status}</p>}
      <div className="row">
        <button type="button" onClick={onCancel}>
          Back
        </button>
        <button type="button" onClick={() => void finish(true)} disabled={!file || !lines.length || busy}>
          {busy ? "Saving…" : "Save to My Clips"}
        </button>
        <button type="button" onClick={() => void finish(false)} disabled={!file || !lines.length || busy}>
          {busy ? "Uploading…" : "Use this Clip"}
        </button>
      </div>
    </section>
  );
}
