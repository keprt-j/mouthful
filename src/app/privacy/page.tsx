import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({ title: "Privacy", text: "What Mouthful stores, where it sits, and how long it stays.", path: "/privacy" });

export default function PrivacyPage() {
  return (
    <main className="notice doc">
      <p>
        <a href="/">Mouthful</a>
      </p>
      <h1>Privacy</h1>
      <p className="muted">What Mouthful stores, where it sits, and how long it stays.</p>
      <section className="stack">
        <h2>In your browser</h2>
        <p>Your name, and the Clips in My Clips, stay in this browser until you delete them or clear the site's data. A Clip made from a video file keeps that video here. A YouTube Clip keeps the link and the script, not the video.</p>
        <h2>During a Room</h2>
        <p>The server keeps the Room, the names in it, the Takes, and any video file uploaded to that Room. Those files are deleted when the Room closes, unless someone in it keeps the Dub, as described below. A Room also closes after 45 minutes with nothing happening.</p>
        <h2>Addresses</h2>
        <p>The server uses the visitor's address to slow down Room Code guessing, and to keep a removed Player from walking back into that Room. The address is not shown to other Players.</p>
        <h2>If you sign in</h2>
        <p>You never need an account to play. If you sign in with Google or Discord, they share your name, email address and profile picture with us. We show none of those to anyone else, and you pick the name and avatar your account uses. Accounts are stored with Supabase. An account holds the scripts of your Clips and the Dubs you keep. It never holds your video files. There are no ads on the site.</p>
        <h2>The Workshop</h2>
        <p>Anyone can browse the Workshop. If you publish a Clip, other people see its Script, the name you picked, the language and the age rating. A YouTube Clip stays on YouTube. A Video file Clip is only a link to a file you keep somewhere else. Reports and upvotes are stored so a listing can be hidden or ranked. They are not shown as a list of who did them.</p>
        <h2>Kept Dubs and your voice</h2>
        <p>Anyone in a Room who is signed in can keep its last Dub. That stores the recordings and names of everyone who voiced it, and only the people who kept it can open it. If your voice is in one, you can remove it from the <a href="/account">account page</a>, without signing in, in the browser you recorded with. Clearing that browser's data loses this option.</p>
        <h2>Deleting</h2>
        <p>Deleting a Dub removes the recordings once nobody else has kept it. Deleting your account, from the menu on the account page, removes your scripts and the Dubs only you kept.</p>
        <p>
          <a href="/rules">Rules</a>
        </p>
      </section>
    </main>
  );
}
