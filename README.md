# Mute Point

A free browser party game: friends dub a muted scene with their own voices, then watch the result together. One screen hosts the Room; Players join from a phone or computer with a Room Code.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000 on the screen everyone will watch and create a Room. Players open the join link on their own devices. To play from the host computer too, use **Play on this device**.

Phones on the same Wi-Fi can reach the dev server at `http://<your-computer's-LAN-IP>:3000`. Microphone access on phones needs HTTPS, so for real phone testing put the server behind an HTTPS tunnel.

## Scripts

- `npm run dev` runs Next.js and the Room server together.
- `npm test` runs the Room engine and subtitle parser tests.
- `npm run typecheck` checks types.
- `npm run clips` rebuilds the Starter Set videos (macOS only; uses `say` and `ffmpeg`).
- `node scripts/smoke.mjs` plays one full Round through the server with fake Takes.

## Project layout

- `src/game/` holds the Room rules as a pure reducer, plus Clip types and the subtitle parser.
- `server/index.ts` is the Next.js server plus the WebSocket Room service.
- `src/app/screen/[code]` is the Host Screen; `src/app/play/[code]` is the Player view and Clip editor.
- `docs/` holds the research, design plan, and decision records. `GLOSSARY.md` defines the game's terms.

## Prototype limits

- Rooms live in memory and Takes on local disk, so this runs on one machine. `docs/adr/0003-supabase-for-rooms-and-takes.md` describes the planned Supabase setup for Vercel.
- Any disconnect closes the Room.
- The Dub download records playback in real time, so it takes as long as the Clip.
