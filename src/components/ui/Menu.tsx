"use client";

import { CheckIcon, ChevronRightIcon, EllipsisHorizontalIcon } from "@heroicons/react/24/solid";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { aimingAt, type Point } from "@/lib/menuAim";
import type { IconType } from "./Button";
import { leaveFast, spring } from "./motionPresets";
import { IconButton } from "./Tip";

export interface MenuItem {
  id: string;
  label: string;
  icon: IconType;
  danger?: boolean;
  onSelect?: () => void;
  choices?: { id: string; label: string; checked: boolean; onSelect: () => void }[];
}

/** Room menu. It grows out of its button, and the cursor may cut the corner on its way to a submenu. */
export function Menu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const trail = useRef<Point[]>([]);
  const wait = useRef<number | undefined>(undefined);

  const close = () => {
    window.clearTimeout(wait.current);
    setOpen(false);
    setSub(null);
  };

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function hover(item: MenuItem, e: React.PointerEvent) {
    if (e.pointerType !== "mouse") return;
    window.clearTimeout(wait.current);
    const next = item.choices ? item.id : null;
    if (next === sub) return;
    const from = trail.current[0];
    const box = subRef.current?.getBoundingClientRect();
    const aiming = sub && from && box && aimingAt(from, { x: e.clientX, y: e.clientY }, box);
    if (aiming) wait.current = window.setTimeout(() => setSub(next), 280);
    else setSub(next);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open) return;
    const stops = [...(root.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const at = stops.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape" || e.key === "Tab") {
      close();
      if (e.key === "Escape") root.current?.querySelector<HTMLElement>("button")?.focus();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      stops[(at + step + stops.length) % stops.length]?.focus();
    }
  }

  return (
    <div className="menu-root" ref={root} onKeyDown={onKeyDown}>
      <IconButton
        label={label}
        icon={EllipsisHorizontalIcon}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      />
      <AnimatePresence>
        {open && (
          <motion.div
            className="menu"
            role="menu"
            aria-label={label}
            style={{ transformOrigin: "calc(100% - 22px) -8px" }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92, transition: leaveFast }}
            transition={spring}
            onPointerMove={(e) => {
              trail.current = [...trail.current, { x: e.clientX, y: e.clientY }].slice(-4);
            }}
          >
            {items.map((item) => (
              <div key={item.id} className="menu-row" onPointerEnter={(e) => hover(item, e)}>
                <button
                  type="button"
                  role="menuitem"
                  className={`menu-item${item.danger ? " is-danger" : ""}`}
                  aria-haspopup={item.choices ? "menu" : undefined}
                  aria-expanded={item.choices ? sub === item.id : undefined}
                  onClick={() => {
                    // Hovering may already have opened it, so a click only ever opens.
                    if (item.choices) return setSub(item.id);
                    close();
                    item.onSelect?.();
                  }}
                >
                  <item.icon className="icon-s" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.choices && <ChevronRightIcon className="icon-xs menu-chevron" aria-hidden="true" />}
                </button>
                <AnimatePresence>
                  {item.choices && sub === item.id && (
                    <motion.div
                      ref={subRef}
                      className="submenu"
                      role="menu"
                      aria-label={item.label}
                      style={{ transformOrigin: "100% 20px" }}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, transition: leaveFast }}
                      transition={spring}
                      onPointerEnter={() => window.clearTimeout(wait.current)}
                    >
                      {item.choices.map((choice) => (
                        <button
                          key={choice.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={choice.checked}
                          className="menu-item"
                          onClick={() => {
                            choice.onSelect();
                            close();
                          }}
                        >
                          {choice.checked ? <CheckIcon className="icon-s" aria-hidden="true" /> : <span className="icon-s" />}
                          <span>{choice.label}</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
