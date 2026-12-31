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
        <h2>Kept Dubs and your voice</h2>
        <p>Anyone in a Room who is signed in can keep its last Dub. That stores the recordings and names of everyone who voiced it, and only the people who kept it can open it. If your voice is in one, you can remove it from the <a href="/account">account page</a>, without signing in, in the browser you recorded with. Clearing that browser's data loses this option.</p>
        <h2>The Workshop</h2>
        <p>A Clip you publish is public, along with the name and avatar you picked for your account. Browsing the Workshop loads preview pictures from YouTube. For a Video file Clip we keep the link you gave, the file's size and fingerprint, and one small picture from the video, but never the video. Downloading one takes you to Google Drive or Dropbox, which have their own privacy rules. If you report a Clip, we store the report with your account. Reviewers see the report, and the Clip's maker never sees who sent it.</p>
        <h2>Messages to us</h2>
        <p>The <a href="/contact">contact form</a> stores what you write, and your email address if you give one. Only reviewers can read it. We delete it once it's dealt with.</p>
        <h2>Deleting</h2>
        <p>Deleting a Dub removes the recordings once nobody else has kept it. Deleting your account, from the menu on the account page, removes your scripts, the Clips you published, the reports you sent, and the Dubs only you kept. Copies other people added from the Workshop stay with them.</p>
        <p>
          <a href="/rules">Rules</a>
        </p>
      </section>
    </main>
  );
}
