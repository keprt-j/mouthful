// Drives one full Round through the WebSocket service with fake Takes.
import WebSocket from "ws";
import fs from "node:fs";

const base = "http://localhost:3000";
const { code, hostKey } = await (await fetch(`${base}/api/rooms`, { method: "POST" })).json();
const clip = JSON.parse(fs.readFileSync("public/clips/tos-bridge/clip.json", "utf8"));

function client(hello) {
  const ws = new WebSocket("ws://localhost:3000/ws");
  const c = { ws, state: null, youId: null, playerKey: hello.playerKey ?? crypto.randomUUID(), waiters: [] };
  ws.on("open", () => ws.send(JSON.stringify(hello.type === "join" ? { ...hello, playerKey: c.playerKey } : hello)));
  ws.on("message", (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.type === "error") throw new Error(m.error);
    if (m.type === "welcome") {
      c.youId = m.playerId;
      c.playerKey = m.playerKey;
    }
    if (m.room) c.state = m.room;
    if (m.youId) c.youId = m.youId;
    c.waiters.splice(0).forEach((w) => w());
  });
  c.until = (pred) =>
    new Promise((res) => {
      const check = () => (c.state && pred(c.state) ? res() : c.waiters.push(check));
      check();
    });
  c.act = (action) => ws.send(JSON.stringify({ type: "action", action }));
  return c;
}

const screen = client({ type: "hostScreen", code, hostKey });
await screen.until(() => true);
const host = client({ type: "join", code, name: "Host", hostKey });
await host.until((r) => r.players.length === 1);
const pal = client({ type: "join", code, name: "Pal" });
await screen.until((r) => r.players.length === 2);

host.act({ type: "pickClip", clip });
await host.until((r) => r.phase === "assign");
host.act({ type: "startRecording" });
await host.until((r) => r.phase === "record");

for (const c of [host, pal]) {
  const lines = clip.lines.filter((l) => c.state.assignments[l.roleId] === c.youId);
  for (const line of lines) {
    const res = await fetch(`${base}/api/rooms/${code}/takes?player=${c.youId}&line=${line.id}`, {
      method: "POST",
      headers: { "content-type": "audio/webm", "x-player-key": c.playerKey },
      body: Buffer.from("fake"),
    });
    if (!res.ok) throw new Error(`upload failed: ${res.status} ${await res.text()}`);
    const { url } = await res.json();
    c.act({ type: "submitTake", lineId: line.id, url, delayMs: 30 });
    await c.until((r) => r.takes[c.youId]?.[line.id]);
    c.act({ type: "nextLine" });
  }
  // Moving on from the last line finishes the Player; Done is the other way to finish.
  await c.until((r) => r.done[c.youId] || r.phase !== "record");
}
await screen.until((r) => r.phase === "watch");
const takeCount = Object.values(screen.state.takes).flatMap(Object.values).length;
console.log("watch reached; takes:", takeCount, "of", clip.lines.length);
pal.act({ type: "cheer", targetId: host.youId });
screen.act({ type: "dubEnded" });
await screen.until((r) => r.phase === "lobby");
console.log("back in lobby; cheers:", screen.state.players.map((p) => `${p.name}=${p.cheers}`).join(" "));
if (!screen.state.lastDub?.id) throw new Error("The finished Dub has no id to keep it under");
const keep = await fetch(`${base}/api/rooms/${code}/keep`, { method: "POST", headers: { "x-player-key": host.playerKey } });
if (![401, 503].includes(keep.status)) throw new Error(`keeping a Dub signed out gave ${keep.status}`);
console.log("a Dub can't be kept signed out");
const palKey = pal.playerKey;
const palId = pal.youId;
pal.ws.close();
await new Promise((r) => setTimeout(r, 400));
if (screen.state.phase === "closed") throw new Error("Room closed during reconnect grace");
const pal2 = client({ type: "join", code, name: "Pal", playerKey: palKey });
await pal2.until((r) => r.players.some((p) => p.id === palId));
console.log("reconnected Pal as", pal2.youId);
pal2.ws.close();
await new Promise((r) => setTimeout(r, 21000));
await screen.until((r) => r.players.length === 1);
if (screen.state.phase === "closed") throw new Error("Room closed when a Player left");
console.log("Room stays open after Pal leaves");
host.act({ type: "closeRoom" });
await screen.until((r) => r.phase === "closed");
console.log("closed by the Host");
process.exit(0);
