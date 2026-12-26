"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function createRoom() {
    setBusy(true);
    const res = await fetch("/api/rooms", { method: "POST" });
    const { code, hostKey } = await res.json();
    sessionStorage.setItem(`hostKey:${code}`, hostKey);
    router.push(`/screen/${code}?name=${encodeURIComponent(name || "Host")}`);
  }

  function joinRoom() {
    router.push(`/play/${code.toUpperCase()}?name=${encodeURIComponent(name || "Player")}`);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-8 px-6 py-12">
      <header>
        <h1 className="text-6xl font-black tracking-tight">
          Mute <span className="text-[var(--accent)]">Point</span>
        </h1>
        <p className="mt-3 text-lg text-[var(--muted)]">
          Dub a scene with your friends. Everyone records, nobody hears, then you watch it together.
        </p>
      </header>

      <section className="panel flex flex-col gap-4 p-6">
        <label className="flex flex-col gap-2">
          <span className="text-sm text-[var(--muted)]">Your name</span>
          <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sam" />
        </label>

        <button className="btn btn-primary text-lg" onClick={createRoom} disabled={busy}>
          Create a Room on this screen
        </button>
        <p className="text-sm text-[var(--muted)]">
          Open this on the TV, laptop, or screen you&apos;ll share. Players join from their own phones or computers.
        </p>

        <hr className="border-white/10" />

        <div className="flex gap-2">
          <input
            className="w-32 text-center text-xl uppercase tracking-[0.3em]"
            value={code}
            maxLength={4}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="CODE"
          />
          <button className="btn flex-1" onClick={joinRoom} disabled={code.length !== 4}>
            Join a Room
          </button>
        </div>
      </section>

      <p className="text-center text-sm text-[var(--muted)]">
        Starter scenes are original. Bring your own video with the Clip editor inside a Room.
      </p>
    </main>
  );
}
