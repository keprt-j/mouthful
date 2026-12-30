"use client";

import { ArrowPathIcon, CheckIcon, SwatchIcon } from "@heroicons/react/24/solid";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { savePersona } from "@/lib/account";
import { NAME_MAX, NAME_MIN, nameFits, nameLength, tidyName, type Persona } from "@/lib/accountName";
import { sameAvatar, shuffleColors, shuffleShape } from "@/lib/avatarLook";
import { Avatar } from "./Avatar";
import { AvatarStudio } from "./AvatarStudio";
import { ActionButton, Button } from "./ui/Button";
import { Odometer } from "./ui/bits";
import { settle } from "./ui/motionPresets";
import { useToasts } from "./ui/Toasts";

let ruler: CanvasRenderingContext2D | null = null;

/** How wide this text is, in ems, so a row of W's fits as well as a row of i's. */
function fit(text: string) {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return undefined;
  ruler.font = `500 100px ${getComputedStyle(document.body).getPropertyValue("--font-display") || "serif"}, serif`;
  return { "--ems": Math.max(4, ruler.measureText(text).width / 100).toFixed(2) } as React.CSSProperties;
}

/** A name set large. With `roll`, its letters turn over one after another, so a change can't be missed. */
export function BigName({ name, roll }: { name: string; roll?: boolean }) {
  return (
    <h2 className="big-name" style={fit(name)}>
      <span className="sr-only">{name}</span>
      <span aria-hidden="true">
        {roll
          ? [...name].map((letter, i) => (
              <span key={i} className="big-name-slot">
                <motion.span initial={{ y: "105%", rotate: 8 }} animate={{ y: 0, rotate: 0 }} transition={{ ...settle, delay: i * 0.028 }}>
                  {letter === " " ? "\u00a0" : letter}
                </motion.span>
              </span>
            ))
          : name}
      </span>
    </h2>
  );
}

/** Type a name, shape an avatar, and see both as they'll look before saving. */
export function PersonaForm({
  start,
  saveLabel,
  onSaved,
  onCancel,
}: {
  start: Persona;
  saveLabel: string;
  onSaved: (persona: Persona) => void;
  onCancel?: () => void;
}) {
  const { toast } = useToasts();
  const [name, setName] = useState(start.name);
  const [look, setLook] = useState(start.look);
  const [avatar, setAvatar] = useState(start.avatar);
  const [shaping, setShaping] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // On a phone, focus would throw the keyboard over a page they haven't read yet.
    if (window.matchMedia("(hover: hover)").matches || onCancel) input.current?.select();
  }, [onCancel]);
  const ok = nameFits(name);
  const count = nameLength(name);

  return (
    <form
      className="persona"
      onSubmit={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === "Escape" && onCancel) onCancel();
      }}
    >
      <button type="button" className="persona-look" onClick={() => setShaping(true)} aria-label="Customize avatar" tabIndex={-1} aria-hidden="true">
        <Avatar look={look} avatar={avatar} />
      </button>
      <div className="persona-body">
        <input
          ref={input}
          className="big-name"
          style={fit(name)}
          aria-label="Your name"
          aria-describedby="name-rule"
          aria-invalid={!ok}
          value={name}
          maxLength={NAME_MAX * 2}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => setName(tidyName)}
          autoComplete="nickname"
          spellCheck={false}
          enterKeyHint="done"
        />
        <p id="name-rule" className={`name-rule${ok ? " is-ok" : ""}`}>
          <span className="name-rule-tick">
            {ok && (
              <motion.span initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={settle}>
                <CheckIcon className="icon-xs" aria-hidden="true" />
              </motion.span>
            )}
          </span>
          {NAME_MIN} to {NAME_MAX} characters
          <span className="name-count">
            <Odometer value={count} />/{NAME_MAX}
          </span>
        </p>
      </div>
      <div className="persona-tools row">
        <Button icon={SwatchIcon} onClick={() => setShaping(true)}>
          Customize avatar
        </Button>
        <Button look="plain" icon={ArrowPathIcon} aria-label="Shuffle avatar" onClick={() => (avatar ? setAvatar({ ...shuffleShape(), colors: shuffleColors() }) : setLook(Math.floor(Math.random() * 0xffffffff)))}>
          Shuffle
        </Button>
      </div>
      <AvatarStudio
        open={shaping}
        look={look}
        avatar={avatar}
        doneLabel="Use this avatar"
        onClose={() => setShaping(false)}
        onDone={(next) => {
          if (next) setAvatar(next);
          setShaping(false);
        }}
      />
      <div className="persona-actions">
        <ActionButton
          type="submit"
          disabled={!ok}
          busyLabel="Saving"
          onAction={async () => {
            const next: Persona = { name: tidyName(name), look, ...(avatar && { avatar }) };
            if (onCancel && next.name === start.name && next.look === start.look && sameAvatar(avatar, start.avatar)) {
              onCancel();
              return false;
            }
            try {
              await savePersona(next);
            } catch (err) {
              toast({ text: err instanceof Error ? err.message : "Couldn't save your name. Try again.", tone: "bad" });
              return false;
            }
            // Long enough to see the check.
            window.setTimeout(() => onSaved(next), 420);
          }}
        >
          {saveLabel}
        </ActionButton>
        {onCancel && (
          <Button look="plain" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
