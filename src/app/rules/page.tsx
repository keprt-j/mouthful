import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Rules" };

export default function RulesPage() {
  return (
    <main className="notice">
      <p>
        <Link href="/">Mouthful</Link>
      </p>
      <h1>Rules</h1>
      <p className="muted">A short note on what stays, what goes, and where to report a problem.</p>
      <section className="stack">
        <h2>What you bring</h2>
        <p>Only use a video you have the right to use. A YouTube Clip plays from YouTube. A video file is uploaded to the Room for that game.</p>
        <h2>When a Room closes</h2>
        <p>The Room's copy of a video, and everyone's Takes, are deleted when the Room closes. They are not kept for later.</p>
        <h2>A downloaded Dub</h2>
        <p>A saved Dub contains the other Players' voices. Ask them before you share it. Save it before the Room closes, because it cannot be made again after that.</p>
        <h2>Leaving and being removed</h2>
        <p>Leaving does not close the Room. The Host can remove a Player, and that Player cannot rejoin that Room.</p>
        <h2>Report a problem</h2>
        <p>
          Open an issue on{" "}
          <a href="https://github.com/keprt-j/mouthful/issues">the Mouthful GitHub page</a>. Say what happened and the Room Code if you have it. Do not post anyone's recording there.
        </p>
        <p>
          <Link href="/privacy">Privacy</Link>
        </p>
      </section>
    </main>
  );
}
