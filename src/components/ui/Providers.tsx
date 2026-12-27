"use client";

import { MotionConfig } from "motion/react";
import { spring } from "./motionPresets";
import { ToastProvider } from "./Toasts";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={spring}>
      <ToastProvider>{children}</ToastProvider>
    </MotionConfig>
  );
}
