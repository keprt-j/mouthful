"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const MetaBalls = dynamic(() => import("./MetaBalls"), { ssr: false });

/** Voices as liquid: red and amber drops that run together behind the name. They follow the pointer. */
export function HomeBalls() {
  const [tones, setTones] = useState<{ lip: string; lamp: string } | null>(null);
  useEffect(() => {
    const css = getComputedStyle(document.documentElement);
    setTones({ lip: css.getPropertyValue("--lip").trim(), lamp: css.getPropertyValue("--lamp").trim() });
  }, []);
  return (
    <div className="home-balls" aria-hidden="true">
      {tones && <MetaBalls color={tones.lip} cursorBallColor={tones.lamp} enableTransparency motion="drift" speed={0.24} animationSize={15} ballCount={22} clumpFactor={0.8} cursorBallSize={1.8} />}
    </div>
  );
}
