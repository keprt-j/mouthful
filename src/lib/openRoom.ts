import { storeHostKey } from "./mediaSession";

/** Create a Room, remember its Host key here, and return the Host Screen address. */
export async function openRoom(name: string): Promise<string> {
  const res = await fetch("/api/rooms", { method: "POST" });
  if (!res.ok) throw new Error("Couldn't create a Room. Check your connection and try again.");
  const { code, hostKey } = (await res.json()) as { code: string; hostKey: string };
  storeHostKey(code, hostKey);
  return `/screen/${code}?name=${encodeURIComponent(name.trim() || "Host")}`;
}
