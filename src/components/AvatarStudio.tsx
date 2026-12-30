"use client";

import { ArrowsRightLeftIcon, ArrowUturnLeftIcon, ArrowUturnRightIcon, ExclamationTriangleIcon } from "@heroicons/react/24/solid";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { colorName, fromLook, holdPoint, hsvToRgb, REACH, readHex, sameAvatar, shuffleColors, shuffleShape, toHex, toHsv, tooDark, type CustomAvatar, type Hsv, type Point } from "@/lib/avatarLook";
import { Avatar } from "./Avatar";
import { ActionButton, Button } from "./ui/Button";
import { Fold, Odometer, Segmented } from "./ui/bits";
import { settle } from "./ui/motionPresets";
import { Sheet } from "./ui/Sheet";
import { IconButton, ShuffleButton } from "./ui/Tip";

type Tone = 0 | 1;
type Three = CustomAvatar["points"];
const TONES = ["Main", "Accent"] as const;

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Shape an avatar by hand: three points on a plane, and two colors on a wheel. */
export function AvatarStudio({
  open,
  look,
  avatar,
  doneLabel,
  saves,
  onDone,
  onClose,
}: {
  open: boolean;
  look: number;
  avatar?: CustomAvatar;
  doneLabel: string;
  /** `onDone` goes to the server, so the button waits and shows a check. Return false to stay open. */
  saves?: boolean;
  /** Null when nothing changed. */
  onDone: (avatar: CustomAvatar | null) => Promise<boolean | void> | void;
  onClose: () => void;
}) {
  // The footer sits outside the body, so the body hands its result up through this.
  const finish = useRef<() => Promise<boolean | void> | void>(() => {});
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Your avatar"
      wide
      footer={
        <>
          <span className="studio-history" ref={setSlot} />
          <span className="grow" />
          <Button look="plain" onClick={onClose}>
            Cancel
          </Button>
          {saves ? (
            <ActionButton busyLabel="Saving" onAction={() => finish.current()}>
              {doneLabel}
            </ActionButton>
          ) : (
            <Button look="main" onClick={() => void finish.current()}>
              {doneLabel}
            </Button>
          )}
        </>
      }
    >
      <Studio look={look} avatar={avatar} finish={finish} slot={slot} onDone={onDone} />
    </Sheet>
  );
}

/** Past and future versions. A drag is one step, however many moves it took. */
function useHistory(first: () => CustomAvatar) {
  const [state, setState] = useState(() => {
    const now = first();
    return { past: [] as CustomAvatar[], now, kept: now, next: [] as CustomAvatar[] };
  });
  return {
    now: state.now,
    canUndo: state.past.length > 0,
    canRedo: state.next.length > 0,
    /** Show a change that is still under way. */
    move: (change: (a: CustomAvatar) => CustomAvatar) => setState((s) => ({ ...s, now: change(s.now) })),
    keep: () => setState((s) => (sameAvatar(s.now, s.kept) ? s : { past: [...s.past.slice(-49), s.kept], now: s.now, kept: s.now, next: [] })),
    set: (change: (a: CustomAvatar) => CustomAvatar) =>
      setState((s) => {
        const now = change(s.now);
        return sameAvatar(now, s.kept) ? { ...s, now } : { past: [...s.past.slice(-49), s.kept], now, kept: now, next: [] };
      }),
    undo: () => setState((s) => (s.past.length ? { past: s.past.slice(0, -1), now: s.past.at(-1)!, kept: s.past.at(-1)!, next: [s.kept, ...s.next] } : s)),
    redo: () => setState((s) => (s.next.length ? { past: [...s.past, s.kept], now: s.next[0], kept: s.next[0], next: s.next.slice(1) } : s)),
  };
}

function Studio({
  look,
  avatar,
  finish,
  slot,
  onDone,
}: {
  slot: HTMLElement | null;
  look: number;
  avatar?: CustomAvatar;
  finish: React.RefObject<() => Promise<boolean | void> | void>;
  onDone: (avatar: CustomAvatar | null) => Promise<boolean | void> | void;
}) {
  const history = useHistory(() => avatar ?? fromLook(look, token("--lip"), token("--lamp")));
  const now = history.now;
  const [first] = useState(now);
  const [point, setPoint] = useState(0);
  const [tone, setTone] = useState<Tone>(0);
  const [tab, setTab] = useState<"shape" | "color">("shape");
  const [direct, setDirect] = useState(false);
  finish.current = () => onDone(sameAvatar(now, first) ? null : now);

  const keys = useRef(history);
  keys.current = history;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z" || (e.target as HTMLElement).matches("input:not([type=range])")) return;
      e.preventDefault();
      setDirect(false);
      if (e.shiftKey) keys.current.redo();
      else keys.current.undo();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const withPoint = (a: CustomAvatar, i: number, p: Partial<Point>): CustomAvatar => ({ ...a, points: a.points.map((q, j) => (j === i ? { ...q, ...p } : q)) as Three });
  const withColor = (a: CustomAvatar, t: Tone, c: string): CustomAvatar => ({ ...a, colors: (t === 0 ? [c, a.colors[1]] : [a.colors[0], c]) as CustomAvatar["colors"] });
  const step = (run: () => void) => () => {
    setDirect(false);
    run();
  };
  const drag = {
    begin: () => setDirect(true),
    end: () => {
      setDirect(false);
      history.keep();
    },
  };

  const slider = (label: string, value: number, min: number, max: number, onMove: (n: number) => void, unit = "") => (
    <label className="studio-slider">
      <span className="split">
        {label}
        <output>
          <Odometer value={value} />
          {unit}
        </output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onPointerDown={drag.begin}
        onChange={(e) => onMove(Number(e.target.value))}
        onPointerUp={drag.end}
        onPointerCancel={drag.end}
        onKeyUp={history.keep}
        onBlur={history.keep}
      />
    </label>
  );

  const dark = now.colors.findIndex(tooDark);

  return (
    <div className="studio" data-tab={tab}>
      <div className="studio-bar">
        <div className="studio-tabs">
          <Segmented
            label="What to change"
            value={tab}
            onChange={setTab}
            options={[
              { id: "shape", label: "Shape" },
              { id: "color", label: "Colors" },
            ]}
          />
        </div>
      </div>
      {slot &&
        createPortal(
          <>
            <IconButton label="Undo" icon={ArrowUturnLeftIcon} disabled={!history.canUndo} onClick={step(history.undo)} />
            <IconButton label="Redo" icon={ArrowUturnRightIcon} disabled={!history.canRedo} onClick={step(history.redo)} />
          </>,
          slot,
        )}

      <section className="studio-side studio-shape" aria-label="Shape">
        <div className="split">
          <h3>Shape</h3>
          <ShuffleButton label="Shuffle shape" onShuffle={step(() => history.set((a) => ({ ...a, ...shuffleShape() })))} />
        </div>
        <Plane
          look={look}
          avatar={now}
          direct={direct}
          chosen={point}
          onChoose={setPoint}
          onMove={(i, at) => history.move((a) => withPoint(a, i, at))}
          onNudge={(i, at) => step(() => history.set((a) => withPoint(a, i, at)))()}
          drag={drag}
        />
        <p className="muted small">Drag the three points, or press anywhere to move the nearest one.</p>
        <div className="studio-row">
          <span className="studio-label">Point {point + 1}</span>
          <Segmented
            label={`Color of point ${point + 1}`}
            value={String(now.points[point].tone)}
            onChange={(t) => step(() => history.set((a) => withPoint(a, point, { tone: Number(t) as Tone })))()}
            options={TONES.map((label, t) => ({ id: String(t), label, swatch: now.colors[t] }))}
          />
        </div>
        {slider("Fullness", now.fullness, 0, 100, (fullness) => history.move((a) => ({ ...a, fullness })))}
        <Fold summary="Fine-tune the shape">
          <div className="stack studio-fold">
            {slider("Blend", now.blend, 0, 100, (blend) => history.move((a) => ({ ...a, blend })))}
            <p className="muted small">More blend melts the points into one soft shape. Less keeps them apart.</p>
            {slider(`Point ${point + 1} across`, Math.round(now.points[point].x), 50 - REACH, 50 + REACH, (x) => history.move((a) => withPoint(a, point, holdPoint(x, a.points[point].y))))}
            {slider(`Point ${point + 1} down`, Math.round(now.points[point].y), 50 - REACH, 50 + REACH, (y) => history.move((a) => withPoint(a, point, holdPoint(a.points[point].x, y))))}
          </div>
        </Fold>
      </section>

      <section className="studio-side studio-color" aria-label="Colors">
        <div className="split">
          <h3>Colors</h3>
          <span className="studio-peek">
            <Avatar look={look} avatar={now} size={64} direct={direct} />
          </span>
          <ShuffleButton label="Shuffle colors" onShuffle={step(() => history.set((a) => ({ ...a, colors: shuffleColors() })))} />
        </div>
        <ColorPicker
          colors={now.colors}
          tone={tone}
          onChoose={setTone}
          onMove={(t, c) => history.move((a) => withColor(a, t, c))}
          onSet={(t, c) => step(() => history.set((a) => withColor(a, t, c)))()}
          drag={drag}
          slider={slider}
        >
          <div className="studio-row">
            <Segmented
              label="Color to change"
              value={String(tone)}
              onChange={(t) => setTone(Number(t) as Tone)}
              options={TONES.map((label, t) => ({ id: String(t), label, swatch: now.colors[t] }))}
            />
            <IconButton label="Swap colors" icon={ArrowsRightLeftIcon} onClick={step(() => history.set((a) => ({ ...a, colors: [a.colors[1], a.colors[0]] })))} />
          </div>
        </ColorPicker>
        <p className="studio-warn small" role="status">
          {dark >= 0 && (
            <>
              <ExclamationTriangleIcon className="icon-xs" aria-hidden="true" />
              {TONES[dark]} is hard to see on the dark background. Try more brightness.
            </>
          )}
        </p>
      </section>
    </div>
  );
}

interface Drag {
  begin: () => void;
  end: () => void;
}

/** Where a pointer is inside a square, from 0 to 100. */
function spot(e: React.PointerEvent<HTMLElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  return { x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 };
}

/** Follows the finger inside the circle, and gives a little past its edge. */
function stretch(x: number, y: number) {
  const far = Math.hypot(x - 50, y - 50);
  if (far <= REACH) return { x, y };
  const past = far - REACH;
  const k = (REACH + 8 * (1 - 1 / (past * 0.08 + 1))) / far;
  return { x: 50 + (x - 50) * k, y: 50 + (y - 50) * k };
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

function Plane({
  look,
  avatar,
  direct,
  chosen,
  onChoose,
  onMove,
  onNudge,
  drag,
}: {
  look: number;
  avatar: CustomAvatar;
  direct: boolean;
  chosen: number;
  onChoose: (i: number) => void;
  onMove: (i: number, at: { x: number; y: number }) => void;
  onNudge: (i: number, at: { x: number; y: number }) => void;
  drag: Drag;
}) {
  const held = useRef<{ i: number; dx: number; dy: number } | null>(null);
  const [past, setPast] = useState<{ i: number; x: number; y: number } | null>(null);

  const follow = (x: number, y: number) => {
    const h = held.current;
    if (!h) return;
    const at = holdPoint(x - h.dx, y - h.dy);
    onMove(h.i, at);
    setPast({ i: h.i, ...stretch(x - h.dx, y - h.dy) });
  };
  const drop = () => {
    if (!held.current) return;
    held.current = null;
    setPast(null);
    drag.end();
  };

  return (
    <div
      className="studio-plane"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const at = spot(e);
        const gap = (p: Point) => Math.hypot(p.x - at.x, p.y - at.y);
        const grabbed = (e.target as HTMLElement).closest<HTMLElement>("[data-point]");
        const i = grabbed ? Number(grabbed.dataset.point) : avatar.points.reduce((best, p, j) => (gap(p) < gap(avatar.points[best]) ? j : best), 0);
        e.currentTarget.setPointerCapture(e.pointerId);
        onChoose(i);
        drag.begin();
        held.current = grabbed ? { i, dx: at.x - avatar.points[i].x, dy: at.y - avatar.points[i].y } : { i, dx: 0, dy: 0 };
        follow(at.x, at.y);
      }}
      onPointerMove={(e) => {
        if (!held.current) return;
        const at = spot(e);
        follow(at.x, at.y);
      }}
      onPointerUp={drop}
      onPointerCancel={drop}
      onLostPointerCapture={(e) => e.target === e.currentTarget && drop()}
    >
      <span className="studio-reach" style={{ inset: `${50 - REACH}%` }} aria-hidden="true" />
      <Avatar look={look} avatar={avatar} direct={direct} whole />
      {avatar.points.map((p, i) => {
        const at = past?.i === i ? past : p;
        return (
          <motion.button
            key={i}
            type="button"
            data-point={i}
            className={`studio-point${past?.i === i ? " is-held" : ""}`}
            style={{ "--tone": avatar.colors[p.tone] } as React.CSSProperties}
            aria-pressed={chosen === i}
            aria-label={`Point ${i + 1}, ${TONES[p.tone].toLowerCase()} color. Arrow keys move it.`}
            initial={false}
            animate={{ left: `${at.x}%`, top: `${at.y}%` }}
            transition={direct ? { duration: 0 } : settle}
            onFocus={() => onChoose(i)}
            onClick={() => onChoose(i)}
            onKeyDown={(e) => {
              const by = ARROWS[e.key];
              if (!by) return;
              e.preventDefault();
              const n = e.shiftKey ? 6 : 2;
              onNudge(i, holdPoint(p.x + by[0] * n, p.y + by[1] * n));
            }}
          >
            <span>{i + 1}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

const WHEEL = 240;
/** Hue goes clockwise from the top, and color gets stronger toward the rim. */
const onWheel = ({ h, s }: Hsv) => ({ x: 50 + Math.sin((h * Math.PI) / 180) * s * 50, y: 50 - Math.cos((h * Math.PI) / 180) * s * 50 });

function ColorPicker({
  colors,
  tone,
  onChoose,
  onMove,
  onSet,
  drag,
  slider,
  children,
}: {
  colors: CustomAvatar["colors"];
  tone: Tone;
  onChoose: (t: Tone) => void;
  onMove: (t: Tone, c: string) => void;
  onSet: (t: Tone, c: string) => void;
  drag: Drag;
  slider: (label: string, value: number, min: number, max: number, onMove: (n: number) => void, unit?: string) => React.ReactNode;
  children: React.ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const held = useRef<Tone | null>(null);
  // Gray and black forget their hue, so remember the one that was picked.
  const [memory, setMemory] = useState<Partial<Record<Tone, Hsv>>>({});
  const [typed, setTyped] = useState<string | null>(null);
  const hsvOf = (t: Tone): Hsv => {
    const m = memory[t];
    return m && toHex(m) === colors[t] ? m : toHsv(colors[t]);
  };
  const hsv = hsvOf(tone);
  const light = Math.round(hsv.v * 50) / 50;

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const image = ctx.createImageData(WHEEL, WHEEL);
    for (let y = 0; y < WHEEL; y++) {
      for (let x = 0; x < WHEEL; x++) {
        const dx = (x + 0.5) / (WHEEL / 2) - 1;
        const dy = (y + 0.5) / (WHEEL / 2) - 1;
        const far = Math.hypot(dx, dy);
        const edge = Math.min(1, Math.max(0, (1 - far) * (WHEEL / 2)));
        if (!edge) continue;
        const h = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
        const [r, g, b] = hsvToRgb({ h, s: Math.min(1, far), v: light });
        image.data.set([r, g, b, edge * 255], (y * WHEEL + x) * 4);
      }
    }
    ctx.putImageData(image, 0, 0);
  }, [light]);

  const change = (t: Tone, next: Hsv, how = onMove) => {
    setMemory((m) => ({ ...m, [t]: next }));
    setTyped(null);
    how(t, toHex(next));
  };
  const follow = (e: React.PointerEvent<HTMLElement>) => {
    const t = held.current;
    if (t === null) return;
    const at = spot(e);
    const dx = at.x - 50;
    const dy = at.y - 50;
    const was = hsvOf(t);
    // Picking on a black wheel would show nothing, so lift it back into view.
    change(t, { h: ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360, s: Math.min(1, Math.hypot(dx, dy) / 50), v: was.v < 0.15 ? 0.9 : was.v });
  };
  const drop = () => {
    if (held.current === null) return;
    held.current = null;
    drag.end();
  };

  const bad = typed !== null && !readHex(typed);

  return (
    <>
      <div
        className="studio-wheel"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const grabbed = (e.target as HTMLElement).closest<HTMLElement>("[data-tone]");
          const t = grabbed ? (Number(grabbed.dataset.tone) as Tone) : tone;
          e.currentTarget.setPointerCapture(e.pointerId);
          held.current = t;
          onChoose(t);
          drag.begin();
          if (!grabbed) follow(e);
        }}
        onPointerMove={follow}
        onPointerUp={drop}
        onPointerCancel={drop}
        onLostPointerCapture={(e) => e.target === e.currentTarget && drop()}
      >
        <canvas ref={canvas} width={WHEEL} height={WHEEL} aria-hidden="true" />
        {([0, 1] as Tone[]).map((t) => {
          const at = onWheel(hsvOf(t));
          return (
            <button
              key={t}
              type="button"
              data-tone={t}
              className="studio-point studio-pin"
              style={{ left: `${at.x}%`, top: `${at.y}%`, "--tone": colors[t] } as React.CSSProperties}
              aria-pressed={tone === t}
              aria-label={`${TONES[t]} color, ${colorName(colors[t])}. Left and right change the hue, up and down the strength.`}
              onClick={() => onChoose(t)}
              onKeyDown={(e) => {
                const by = ARROWS[e.key];
                if (!by) return;
                e.preventDefault();
                onChoose(t);
                const was = hsvOf(t);
                const n = e.shiftKey ? 3 : 1;
                change(t, { ...was, h: (was.h + by[0] * 5 * n + 360) % 360, s: Math.min(1, Math.max(0, was.s - by[1] * 0.05 * n)) }, onSet);
              }}
            >
              <span>{TONES[t][0]}</span>
            </button>
          );
        })}
      </div>
      {children}
      {slider("Brightness", Math.round(hsv.v * 100), 0, 100, (v) => change(tone, { ...hsv, v: v / 100 }), "%")}
      <Fold summary="Fine-tune the color">
        <div className="stack studio-fold">
          {slider("Hue", Math.round(hsv.h) % 360, 0, 359, (h) => change(tone, { ...hsv, h }), "°")}
          {slider("Strength", Math.round(hsv.s * 100), 0, 100, (s) => change(tone, { ...hsv, s: s / 100 }), "%")}
          <label>
            Color code
            <input
              className="code"
              value={typed ?? colors[tone]}
              maxLength={8}
              aria-invalid={bad}
              aria-describedby={bad ? "studio-code" : undefined}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => {
                setTyped(e.target.value);
                const hex = readHex(e.target.value);
                if (hex && e.target.value.replace("#", "").trim().length === 6) onMove(tone, hex);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              onBlur={() => {
                const hex = typed === null ? null : readHex(typed);
                if (hex) onSet(tone, hex);
                else drag.end();
                setTyped(null);
              }}
            />
          </label>
          {bad && (
            <p id="studio-code" className="error small">
              Use six digits or letters A to F, like #e23b3b.
            </p>
          )}
        </div>
      </Fold>
    </>
  );
}
