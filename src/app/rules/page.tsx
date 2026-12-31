import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({ title: "Rules", text: "What stays, what goes, and where to report a problem.", path: "/rules" });

export default function RulesPage() {
  return (
    <main className="notice doc">
      <p>
        <a href="/">Mouthful</a>
      </p>
      <h1>Rules</h1>
      <p className="muted">A short note on what stays, what goes, and where to report a problem.</p>
      <section className="stack">
        <h2>What you bring</h2>
        <p>Only use a video you have the right to use. A YouTube Clip plays from YouTube. A video file is uploaded to the Room for that game. A Video file Clip in the Workshop is a link to a file you keep yourself.</p>
        <h2>When a Room closes</h2>
        <p>The Room's copy of a video, and everyone's Takes, are deleted when the Room closes. The one exception is a Dub that someone in the Room keeps in their account, which saves the Takes but not the video file.</p>
        <h2>Keeping a Dub</h2>
        <p>A Dub you download or keep contains the other Players' voices. Ask them before you share it. Do it before the Room closes, because it cannot be made again after that. Anyone can take their voice out of a kept Dub, but not out of a video that was already downloaded.</p>
        <h2>Leaving and being removed</h2>
        <p>Leaving does not close the Room. The Host can remove a Player, and that Player cannot rejoin that Room.</p>
        <h2>The Workshop</h2>
        <p>Anyone can see a Clip you publish and add their own copy. Publish only scripts you made. If you link to a video file, keep it the same file you published. Sexual content, graphic violence, hate, harassment and spam are not allowed.</p>
        <p>If a Clip breaks these rules, open it and press Report. A Clip reported by three players is hidden until we review it. We can take Clips down and stop an account from publishing.</p>
        <h2>Take something down</h2>
        <p>
          If something here is yours and shouldn't be, or you want your voice or data removed, <a href="/contact">send us a private message</a>. You don't need an account.
        </p>
        <h2>Report a problem</h2>
        <p>
          Open an issue on{" "}
          <a href="https://github.com/keprt-j/mouthful/issues">the Mouthful GitHub page</a>. Say what happened and the Room Code if you have it. Do not post anyone's recording there.
        </p>
        <p>
          <a href="/privacy">Privacy</a>
        </p>
      </section>
    </main>
  );
}
