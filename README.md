# Mouthful

A free browser party game: friends dub a muted scene with their own voices, then watch the result together. One screen hosts the Room; Players join from a phone or computer with a Room Code.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000 on the screen everyone will watch and create a Room. Players open the join link on their own devices. To play from the host computer too, use **Play on this device**. The Host key stays in this browser, not in the Play URL.

The Starter Set ships with the game so a Room can play immediately. After you join, **Make a Clip** there from a video file or a YouTube link, or submit one from My Clips. Submitted Clips wait until the Host begins one.

- A **Video file** Clip is uploaded to the Room, and the Room's copy is deleted when the Room ends. Your own copy stays in My Clips if you keep it. Download it to get a normal video with your script inside; choosing that file again brings back every Role and line.
- A **YouTube** Clip saves only your script. Everyone plays the video in YouTube's player, so the Clip stops working if the video is taken down.

My Clips live in the browser. Clearing its data deletes them, so download the ones you want to keep.

The **Workshop** is where people find Clips others published, and add them to My Clips. Anyone can browse. Publishing needs an Account. A YouTube Clip is listed as its script. A Video file Clip also has a link to the file on its maker's Google Drive or Dropbox, because Mouthful does not host the video.

Phones on the same Wi-Fi can reach the dev server at `http://<your-computer's-LAN-IP>:3000`. Microphone access on phones needs HTTPS, so for real phone testing put the server behind an HTTPS tunnel.

## Scripts

- `npm run dev` runs Next.js and the Room server together.
- `npm test` runs the Room engine and subtitle parser tests.
- `npm run typecheck` checks types.
- `npm run clips` is a legacy placeholder builder and refuses to overwrite the Starter Set.
- `node scripts/smoke.mjs` plays one full Round through the server with fake Takes.

## Put it online (Railway)

Mouthful stays on free plans. See [ADR 0009](docs/adr/0009-free-always.md) and [the hosting note](docs/research/free-always-hosting.md).

`railway.json` holds the settings. In Railway, make a project from the GitHub repo, stay on the Free plan, then use Settings, Networking, Generate Domain, and redeploy once so link previews use that address. The Free plan keeps the `*.up.railway.app` address. A custom domain on this server needs a paid Railway plan.

- Keep one replica. Rooms live in that server's memory.
- Attach a volume to the service and mount it at `/app/.data`. Room videos, Takes, and open Rooms are stored there, so a deploy does not wipe them. On the Free plan that volume is 0.5 GB.
- The Free plan sleeps after 5 to 10 minutes with nobody connected. An open Room keeps it awake, because the server pings every device.
- When the Free plan's monthly $5 of usage is gone, Railway stops the service until the next cycle. It does not charge a card on Free.
- With the volume attached, a deploy keeps open Rooms. Players reconnect on their own. Without the volume, a deploy still ends every open Room.
- Railway provides HTTPS, which phones need for the microphone.
- Keep Supabase on Free as well. A free project pauses after a week of low activity. Rooms still work while accounts and the Workshop do not.

## Workshop

Run `supabase/migrations/20261231120000_workshop_review.sql` in Supabase's SQL editor. Until then a production server keeps the Workshop and the contact form closed, and `npm run dev` holds them in memory. `20261231040000_workshop.sql` belongs to an earlier version, and a new project doesn't need it. To let someone review reports and read messages from the contact form, set `workshop_reviewer` to `true` in that user's `app_metadata`.

## Project layout

- `src/game/` holds the Room rules as a pure reducer, plus Clip types and the subtitle parser.
- `server/index.ts` is the Next.js server plus the WebSocket Room service.
- `src/app/screen/[code]` is the Host Screen; `src/app/play/[code]` is the Player view. `src/app/clips` is the Clip editor and My Clips. `src/app/workshop` is the Workshop, and `src/app/contact` is the contact form.
- `docs/` holds the research, design plan, and decision records. `GLOSSARY.md` defines the game's terms.

## Prototype limits

- Rooms live in memory and Takes on local disk, so this runs on one machine. `docs/adr/0007-one-server-on-railway.md` explains why.
- A dropped socket has 20 seconds to reconnect to the same seat. After that, that Player leaves and the Room stays open.
- The Host can remove a Player without closing the Room. A Room holds at most 8 uploaded videos, and 160 MB of those videos together. One uploaded video is at most 40 MB. Too many wrong Room Codes from one address are refused for a few minutes.
- A downloaded Clip that gets re-encoded, as some chat apps do, loses its script and becomes an ordinary video.
- A YouTube Clip plays in YouTube's player. Videos that disable embedding will not start. There is no original waveform and no Dub download.
- The Dub download records playback in real time, so it takes as long as the Clip.
