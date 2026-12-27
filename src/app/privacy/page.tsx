import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <main className="notice">
      <p>
        <Link href="/">Mouthful</Link>
      </p>
      <h1>Privacy</h1>
      <p className="muted">What Mouthful stores, where it sits, and how long it stays.</p>
      <section className="stack">
        <h2>In your browser</h2>
        <p>Your name, and the Clips in My Clips, stay in this browser until you delete them or clear the site's data. A Clip made from a video file keeps that video here. A YouTube Clip keeps the link and the script, not the video.</p>
        <h2>During a Room</h2>
        <p>The server keeps the Room, the names in it, the Takes, and any video file uploaded to that Room. Those files are deleted when the Room closes. A Room also closes after 45 minutes with nothing happening.</p>
        <h2>Addresses</h2>
        <p>The server uses the visitor's address to slow down Room Code guessing, and to keep a removed Player from walking back into that Room. The address is not shown to other Players.</p>
        <h2>No accounts</h2>
        <p>Mouthful has no accounts and does not ask for an email. There are no ads on the site.</p>
        <p>
          <Link href="/rules">Rules</Link>
        </p>
      </section>
    </main>
  );
}
