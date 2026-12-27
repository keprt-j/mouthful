import Link from "next/link";

/** Mouthful is one word. Large, it is cut through the letters with a fine line down each cut. */
export function Wordmark({ size = "sm" }: { size?: "sm" | "lg" }) {
  return (
    <Link href="/" className={`wordmark wordmark-${size}`} aria-label="Mouthful, back to start">
      {size === "sm" ? (
        "Mouthful"
      ) : (
        <>
          <span className="wordmark-size">Mouthful</span>
          <span className="wordmark-cut" aria-hidden="true">Mouthful</span>
          <span className="wordmark-cut" aria-hidden="true">Mouthful</span>
          <span className="wordmark-cut" aria-hidden="true">Mouthful</span>
          <span className="wordmark-line" aria-hidden="true" />
          <span className="wordmark-line" aria-hidden="true" />
        </>
      )}
    </Link>
  );
}
