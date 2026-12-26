"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { storeHostKey } from "@/lib/mediaSession";

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createRoom() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/rooms", { method: "POST" });
      if (!res.ok) throw new Error();
      const { code, hostKey } = await res.json();
      storeHostKey(code, hostKey);
      router.push(`/screen/${code}?name=${encodeURIComponent(name || "Host")}`);
    } catch {
      setError("Couldn't create a Room. Check your connection and try again.");
      setBusy(false);
    }
  }

  function joinRoom() {
    router.push(`/play/${code.toUpperCase()}?name=${encodeURIComponent(name || "Player")}`);
  }

  return (
    <main>
      <h1>Mute Point</h1>
      <p>Hear the line, then voice it.</p>

      <label className="stack">
        Your name
        <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="Sam" autoComplete="nickname" />
      </label>

      <button onClick={createRoom} disabled={busy}>
        {busy ? "Creating Room…" : "Create a Room"}
      </button>
      <p className="muted">Opens the Host Screen here. Friends join with the Room Code.</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 4) joinRoom();
        }}
      >
        <input
          aria-label="Room Code"
          value={code}
          maxLength={4}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
          placeholder="CODE"
          autoCapitalize="characters"
          autoComplete="off"
        />
        <button disabled={code.length !== 4}>Join Room</button>
      </form>
    </main>
  );
}
