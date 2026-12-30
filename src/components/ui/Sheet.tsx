"use client";

import { XMarkIcon } from "@heroicons/react/24/solid";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { leaveFast, spring } from "./motionPresets";
import { IconButton } from "./Tip";

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), select, textarea, summary, [tabindex="0"]';

let lastPress = { x: 0, y: 0 };
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", (e) => (lastPress = { x: e.clientX, y: e.clientY }), { capture: true, passive: true });
}

/** Where the last press landed, so what it opens can grow from there. */
export const pressOrigin = () => ({ ...lastPress });

/** On wide screens the panel starts small and part way back to the press. On phones it rises from the edge. */
function fromPress() {
  if (window.innerWidth <= 720) return { y: 80 };
  return { scale: 0.8, x: (lastPress.x - window.innerWidth / 2) * 0.35, y: (lastPress.y - window.innerHeight / 2) * 0.35 };
}

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** The content brings its own entrance (a card growing into the page), so the panel only fades. */
  shared?: boolean;
  /** Room for two columns of controls. */
  wide?: boolean;
}

/** A panel over a dimmed page. Drag the top down, or flick it, to close. */
export function Sheet(props: SheetProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(<AnimatePresence>{props.open && <Panel key="sheet" {...props} />}</AnimatePresence>, document.body);
}

function Panel({ onClose, title, children, footer, shared, wide }: SheetProps) {
  const drag = useDragControls();
  const panel = useRef<HTMLDivElement>(null);
  const [start] = useState(fromPress);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close.current();
      }
      if (e.key !== "Tab" || !panel.current) return;
      const stops = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!stops.length) return;
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    // The panel and the dim page behind it fade as one, so neither shows through the other.
    <motion.div className="sheet-root" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: leaveFast }} transition={{ duration: 0.16 }}>
      <div className="scrim" onClick={onClose} />
      <motion.div
        ref={panel}
        className={wide ? "sheet sheet-wide" : "sheet"}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        initial={shared ? false : start}
        animate={{ x: 0, y: 0, scale: 1 }}
        exit={{ y: 120, transition: leaveFast }}
        transition={spring}
        drag="y"
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.12, bottom: 1 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 130 || info.velocity.y > 550) onClose();
        }}
      >
        <div className="sheet-head" onPointerDown={(e) => !(e.target as HTMLElement).closest("button") && drag.start(e)}>
          <span className="sheet-grip" aria-hidden="true" />
          <h2>{title}</h2>
          <IconButton label="Close" icon={XMarkIcon} onClick={onClose} />
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </motion.div>
    </motion.div>
  );
}
