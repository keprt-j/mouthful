# Research: How browser party games run public lobbies, and whether Supabase can do it for Off Script

Researched 2026-12-26. Claims cite their sources inline. Unless a claim is marked **[secondary]** or **[inferred]**, the source is primary: the game's own site, its shipped client JavaScript, its live HTTP API responses (fetched with `curl` that day), or the vendor's official docs and pricing pages. **[inferred]** means I read it out of minified client code or response shapes, so it's my interpretation of what the code does, not a documented fact. Live numbers like player counts and room lists are snapshots from that day.

Nothing here required logging in or joining a real room. I only made read-only requests: room lists, the "activity" counters, the room-lookup endpoints, and the static JS bundles.

---

## 0. What "krillion puffer party" means

There are two names here, and they belong to one product:

- **Krillion** (https://krillion.io) is a daily "rare-answer" trivia game. Its FAQ says it's made by one person, a pseudonymous 23-year-old CS grad called "kp" (https://krillion.io/faq).
- **Puffer Party** (https://krillion.io/party) is Krillion's real-time multiplayer mode. The page calls it "Krillion's multiplayer category game. Name an answer and pass the puffer before it pops. Play with friends or join a public room." It's a hot-potato game, and the FAQ says it's openly inspired by JKLM's BombParty: "The idea was to make it something like hot potato, and I also took inspiration from JKLM's BombParty" (https://krillion.io/faq).

**Watch out for clones.** A search for "puffer party" mostly returns SEO copycat sites: `pufferparty.org`, `pufferparty.net`, `pufferpartykrillion.com`, `onekrillion.com`, `krillion-game.org`, `krillionplay.online` and others. The real developer's FAQ warns that "other people are claiming to be me" and that a "copycat clone" has been credited as the creator (https://krillion.io/faq). Everything below comes from `krillion.io` and `party.krillion.io` only.

---

## 1. Krillion: Puffer Party

Sources: the page HTML and Next.js chunks from https://krillion.io/party and https://krillion.io/party/PYHK. I'm citing chunk files by name, from the `/_next/static/chunks/` path on that deploy (`dpl_GaeB6r7NF68y87vqFufKnWaUvTRJ`). The live API is `https://party.krillion.io`.

### Stack

- **Site:** Next.js on Vercel. The response headers include `server: Vercel` and `x-nextjs-prerender`.
- **Auth:** Firebase Auth from Firebase project `krillion-io`. Guests get **anonymous Firebase users**; the client exports `anonymousIdToken`, and the token is sent to the party server. Players can link a Google account later (`linkWithPopup`) (chunk `2tysoqq-bslbl.js`).
- **Realtime:** a separate **party server at `https://party.krillion.io`**, reached over a **plain WebSocket**: `wss://party.krillion.io/rooms/{code}/ws?key={playerKey}&token={guestToken}`. The server URL is hardcoded as `let u="https://party.krillion.io"` (chunk `1eq8s8zmm90oc.js`).
- **Hosting:** `party.krillion.io` is a CNAME to `party-origin.krillionparty.com`, and both are proxied by Cloudflare (`server: cloudflare`, plus a custom `x-party-kept: hit|miss` header). The actual origin is hidden behind Cloudflare, so I **couldn't verify** whether it's a Cloudflare Worker or Durable Object, PartyKit, or a VPS.
- **It moved off Vercel serverless [inferred].** The client still contains a fallback path that called Next.js API routes on Vercel, including `/api/party/rooms`, `/api/party/{code}/join`, `/api/party/{code}/act`, and a Server-Sent Events stream at `/api/party/{code}/stream`. Today `GET https://krillion.io/api/party/rooms` returns **HTTP 410** with `"This page is out of date. Reload to keep playing."` My reading is that the game first ran on Vercel functions with SSE and then moved to a dedicated WebSocket server. That's the same constraint Off Script has.

### Rooms, codes, and quick play

All of these come from the constants exported in chunk `1eq8s8zmm90oc.js`:

- **Room codes:** 4 letters from the 24-letter alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ`, which drops I and O (`ROOM_CODE_LENGTH: 4`, `ROOM_CODE_ALPHABET`). Every room page lives at `/party/{CODE}`.
- **Room size:** default `maxPlayers: 6`, hard limit `MAX_PLAYERS: 16`, `MIN_PLAYERS_TO_START: 2`.
- **Visibility:** rooms are **public by default** (`DEFAULT_SETTINGS.isPrivate: false`). The client refuses a visibility change from anyone else with "Only the host can change room visibility."
- **Public room list:** `GET https://party.krillion.io/rooms` returns pages of 50 (`PUBLIC_ROOM_PAGE_SIZE: 50`) with a `nextCursor`. Each entry looks like `{code, hostName, players, maxPlayers, phase: lobby|countdown|round|over, queue?, rated?, rating?, lobbySince?}`. On the day I checked, the first page held 25 lobbies, 8 countdowns, 8 rounds in progress, and 9 finished games, so rooms that have already started are still listed.
- **Live counter:** `GET /activity` returned `{"players":8812,"rooms":3063}` with `cache-control: public, max-age=10`.
- **Quick play:** this is a server-side `POST /quick-play`. It has buckets defined in `QUICK_PLAY_TABLES`: `duel` (exactly 2 players), `trio` (exactly 3), `party` (4–6, waiting up to 15 s to fill), and `crowd` (8–10, waiting up to 20 s). The default bucket is `party`. Quick-play rooms carry a `rating` that starts at 1200 and a `rated` flag, which suggests Elo-style ranked play.
- **Client-side fallback** used with the old API: filter the list to rooms in `lobby` that aren't full, sort by player count from highest to lowest, try joining the top 3, and create a new room if all of them fail.
- **Joining:** `POST /rooms/{code}/join` with a guest token. Without a token the server returns `{"code":"guest-token"}`. The client can also be told to complete a **Cloudflare Turnstile** challenge (`VERIFICATION_NEEDED`; the client loads `challenges.cloudflare.com/turnstile`).
- **One seat per browser:** the browser stores a `playerKey` for its seat and refreshes a seat lease every 4 s (`SEAT_HOLD_REFRESH_MS: 4000`). A `seated-elsewhere` error stops the same player from sitting in two rooms or tabs at once.
- **Idle rooms** close after 30 minutes (`ROOM_IDLE_TIMEOUT_MS: 1800000`). The client sends a presence ping every 15 s (`PRESENCE_PING_MS: 15000`).
- **Late joiners and spectators:** someone who joins mid-game sees "spectating this game…" or "you're in next game · watching…", and eliminated players see "you're out · watching…" (room chunk `0rkmlxrlpt_4t.js` / `0umsvp7dgnf_g.js`). There is also an auto-join-next-game toggle (`type:"auto-join"`).

### Protocol and who is authoritative

- **Server-authoritative [inferred from protocol].** Clients send intents (`act`: `submit`, `typing`, `start`, `settings`, `leave`, `chat`, `report`, `moderate`, `again`, `auto-join`, `chat-enabled`), each with a client id (`cid`). The server replies with `ack {ok, error, submit:{accepted, why}}`.
- **State sync:** the server pushes either `snap` (the full room) or `patch` (a diff against a `base` version). If the client's version doesn't match the patch's base, it sends `sync` and gets a fresh snapshot.
- **Lifecycle messages:** `gone` (room closed or `paused`), `removed` (kicked or banned), and `ping`/`pong`. Close codes 4401, 4403, 4404, and 4410 mean, respectively, reauthenticate, refused, not found, and gone. The client reconnects with backoff and pings again when the tab becomes visible.
- **Timers are absolute deadlines.** The server sends timestamps like `answerEndsAt` and `previewEndsAt` instead of a broadcast tick every second, and clients render the countdown locally. The FAQ confirms the hidden fuse is shared by the room and set on the server (https://krillion.io/faq).
- **Anti-cheat telemetry [inferred].** Each answer is sent with an `input` report built from `beforeinput` events: the number of single typed characters, the gaps in milliseconds between keystrokes (up to 60 samples), and how many times text was pasted or dropped. That looks like bot and paste detection.

### Host, moderation, and safety

- **Host controls:** the host can **Remove** a player ("They can join again with a new seat") or **Ban from room** ("They will be removed and this browser cannot rejoin"). Banned players see "The host removed or banned you from this room."
- **Chat controls:** the host can mute a player's chat for the whole room. Anyone can "Mute for me", and chat can be switched off.
- **Reports** have fixed categories: harassment, sexual-content, hate, personal-info ("Personal information or unsafe contact"), spam, cheating, and other. The client tells the reporter that "The message and recent room context will be" sent for review.
- **Site admins** have "Take host" and "Manage sanctions" buttons, so there's a staff layer above room hosts.
- **Names** must be 2–16 characters of letters, digits, spaces, or `_ . ' -`, and runs of whitespace are collapsed (`normalizeName`). Chat messages are capped at 160 characters.
- **Host leaving:** the room demo code reassigns the host to whoever is in seat 0 after the host leaves (`isHost: 0 === seat`) **[inferred]**. I couldn't see the live server's logic.

---

## 2. JKLM.fun (BombParty, PopSauce)

Sources: https://jklm.fun/ (`central.js`), the room page `https://jklm.fun/{CODE}` (`/room/room.js`), the FAQ at https://jklm.fun/faq, and the live API.

### Stack

- **Servers:** Express behind Cloudflare (`x-powered-by: Express`, `server: cloudflare`). The site is by Sparklin Labs, whose founder streams as Elisée (https://jklm.fun/faq; footer links to http://sparklinlabs.com/).
- **Networking:** **Socket.IO** over WebSocket only (`io({transports:['websocket']})` in `central.js`). There are two tiers:
  1. A central site at `jklm.fun` that serves the lobby and API: `GET /api/rooms`, `POST /api/startRoom`, and `POST /api/joinRoom`.
  2. **Room "nodes"**. `POST /api/joinRoom {"roomCode":"HHHM"}` answers with `{"url":"https://phoenix.jklm.fun"}`, and the client then opens a Socket.IO connection straight to that node (`room.js`, `onPostJoinRoomResult`). All 25 public rooms I looked up pointed at `phoenix.jklm.fun`. Unknown codes return `{"errorCode":"noSuchRoom"}`.
- **Server-authoritative.** Each game runs in an iframe loaded from the node (`${nodeUrl}/games/${gameId}`), and the client receives roles from the server (`setSelfRoles`). The FAQ says BombParty dictionaries are private and kept server-side to stop cheating.
- **Rooms move between nodes.** The server can send `willTransferRoom` ("This room is about to be transfered to another server") and `nodeWillRestart` (a countdown warning before an update). Rooms are migrated between nodes rather than tied to one process (`room.js`).

### Rooms and lobby

- **Creating a room:** `POST /api/startRoom {name, isPublic, gameId, creatorUserToken}` returns a `roomCode`, and the room lives at `https://jklm.fun/{CODE}`. Codes are 4 letters (from the live data).
- **Public list:** `GET /api/rooms` returns `{publicRooms:[{roomCode, name, isPublic, gameId, playerCount, chatMode, beta, details}], stats:{rooms, playerCount}}`. The client sorts by player count, pins beta rooms first, and filters by text. On the day I checked there were 243 rooms, 364 players, and 80 public rooms.
- **No quick-play button.** The public list is the matchmaking.
- **Private rooms:** the client hides the code as `●●●●` and shows a 🔒 icon. The leader can flip public/private from inside the room (`setRoomPublic`).
- **Capacity:** BombParty allows up to 16 players, PopSauce up to 100, and Master of the Grid up to 83 (https://jklm.fun/faq). Extra people watch the room and chat while a game runs [inferred from the UI].
- **Leadership:** roles are `leader` (👑), `moderator`, `staff`, `creator`, `bot`, and `banned`. The leader can hand leadership to someone else (`setUserLeader`, "You won't be the leader of this room anymore"). I didn't verify what happens automatically when the leader disconnects.
- **Identity:** there are no accounts. Players are guests or log in through Discord or Twitch OAuth implicit grant, and the avatar is a client-compressed JPEG of at most 10 KB (`central.js`; FAQ: "There are no JKLM.FUN accounts"). The server rejects a second connection with the same user token (`userTokenInUse`).

### Moderation

- **Ban and unban:** leaders and moderators can ban or unban players (`setUserBanned`). Banned users get `banned` ("Sorry, you're banned from this room"), and the chat messages they already sent are replaced with "(deleted)".
- **Chat modes:** `enabled`, `disabled`, or `noGuests`, which means only Discord or Twitch users can chat.
- **Server chat rate limit:** `chatRateLimited` ("Not so fast!") disables the input for 3 s. Under heavy load, `chatCrowded` stops join/leave messages from being sent.
- **Word filter:** a per-user, client-side list of words to filter from chat.
- **reCAPTCHA v3** is loaded on room pages.

---

## 3. Jackbox (jackbox.tv), for comparison

Sources: the controller bundle `https://jackbox.tv/ELhbekNQ.js`, served from S3 and CloudFront, and the ecast API.

- **Architecture.** The game runs on the **host's machine**, a PC, console, or streaming PC, and connects as role `host` with a host token. Phones connect to Jackbox's relay server, **ecast**, at `wss://ecast.jackboxgames.com/api/v2/rooms/{code}/play` (subprotocol `ecast-v0`). Audience members connect to `/api/v2/audience/{code}/play`. The roles are `host`, `player`, `audience`, and `moderator`; moderators need a password.
  - **ecast is a relay with server-side "entities" and ACLs**, not a host for the game logic. The entity types include `object`, `text`, `number`, `doodle`, `image`, `artifact`, and **audience CRDT counters** (`audience/g-counter`, `pn-counter`, `count-group`, `text-ring`). The host owns the entities and players write to the ones they're allowed to.
  - This is exactly Off Script's "Host Screen is the brain" model.
- **Rooms.** `GET https://ecast.jackboxgames.com/api/v2/rooms/{code}` returns room info: `appTag, audienceEnabled, locked, full, maxPlayers, minPlayers, moderationEnabled, passwordRequired, twitchLocked, locale, keepalive`. A missing room returns `{"ok":false,"error":"no such room"}`. The host can `room/lock` (no late joins once the game starts), `room/unlock`, `room/set-password`, `room/start-audience`, `room/migrate`, and `room/exit`.
- **Error codes** include room locked (2009), room full (2010), Twitch login required (2015), password required (2017), and **"text did not pass text filters" (2021)**, which means the server filters text.
- **Reconnection:** players get an `id` and `secret` in `client/welcome` and reuse them to reconnect.
- **Kicking:** `client/kick` and `client/kicked` carry a `banned` flag.
- **Moderation UI:** there are `/moderator` routes on jackbox.tv. With moderation enabled, a separate person approves or rejects player content.
- **No public lobby.** Jackbox lists no public rooms. Codes are shared out of band, usually on stream, and audience mode lets crowds beyond the player cap take part.

---

## 4. skribbl.io and Gartic Phone, briefly

**skribbl.io** (https://skribbl.io, `js/game.js`):

- **Servers:** Express plus nginx, with Socket.IO.
- **Play is quick play:** `POST https://skribbl.io/api/play` with `lang=…` returns a **game server URL**. When I called it, it returned `https://server3.skribbl.io:5001`, so a central matchmaker assigns you to a shard by language. Private rooms are created with `create:1` and shared by link (`?{id}`).
- **Custom rooms** hold up to 20 players, according to the changelog on the homepage dated 9 Nov 2022: "Ability to kick and ban any player as a room owner · Votekick, Mute and Report naughty players · Invite your friends to public rooms · Increased player count in custom rooms to 20".
- **Report reasons:** "Inappropriate Messages / Drawings", "Spam", and "Botting / Cheating".
- **Server-side throttles** show up in client strings: "Spam detected! You're sending messages too quickly", "You are joining rooms too quickly!", "You are on a kick cooldown!", and "You have been kicked too many times!". There's also a chat filter setting.

**Gartic Phone:** **Not verified.** Cloudflare's bot protection blocked every `curl` request to garticphone.com with a 403. As far as I know, it's invite-link only with no public lobby browser, but I couldn't confirm that from a primary source this session.

---

## 5. Patterns across these games

| | Krillion Puffer Party | JKLM | Jackbox | skribbl |
|---|---|---|---|---|
| Transport | Raw WebSocket (earlier: Vercel + SSE) | Socket.IO WS | Raw WS (`ecast-v0`) | Socket.IO |
| Authority | Server | Server (room nodes) | **Host machine**, server relays | Server |
| Public list | Yes, paginated 50, cached ~10 s | Yes, single list | No | No (quick play only) |
| Quick play | Server matchmaker, size buckets, rated | No | No | Yes (by language) |
| Codes | 4 letters, no I/O | 4 letters | 4 letters | Link id |
| Guest identity | Firebase anonymous + optional Google | Guest + Discord/Twitch | Name only (+Twitch lock) | Name only |
| Anti-abuse | Turnstile, seat lease, input telemetry | reCAPTCHA v3, chat rate limit | Server text filters, password, moderator role | Join/kick throttles, votekick |
| Host tools | Remove, ban (this browser), mute, visibility | Ban, mod, leader transfer, chat mode | Kick/ban, lock, password, moderator | Kick, ban, votekick |

What they have in common:

1. **A central HTTP API handles lobby work and a WebSocket handles the room.** Create, join, quick play, and the room list are plain HTTP requests, often cached for a few seconds. Only after joining does the client open a WebSocket to the room.
2. **Codes are 4 characters** with confusable letters removed. The room URL is just the code.
3. **Seats are tied to a browser.** The client keeps a per-browser seat key or secret and uses it to reconnect. A ban removes the seat and blocks that browser, not the person behind it.
4. **Lists include rooms already in progress and show their phase.** Late joiners watch until the next game starts.
5. **Moderation has layers:** "mute for me", host kick or ban or room mute, reports with fixed categories, and site staff above room hosts.
6. **Timers are deadlines, not ticks**, which keeps message counts down.

---

## 6. Supabase for Off Script

### Which Realtime primitive fits which job

| Need | Fit | Why |
|---|---|---|
| Room state (phase, prompt, deadlines, results) | **Broadcast** on a private channel `room:{code}` | Low-latency fan-out. The host sends authoritative events, and the payload can be up to 256 KB on Free. Replay lets a client that reconnects catch up on stored messages, but only on private channels (https://supabase.com/docs/guides/realtime/broadcast). |
| Player → host inputs | **Broadcast** on a separate channel `room:{code}:inbox` that only the host subscribes to | Each broadcast is billed as 1 sent + 1 per subscriber (https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages). Keeping inputs off the room-wide channel stops them fanning out to every phone. |
| Who is connected; host heartbeat in the room | **Presence** | Presence is designed for "slow-changing state such as online/offline status", and the docs warn against calling `track()` frequently (https://supabase.com/docs/guides/realtime/presence). Free allows 20 presence messages/s for the whole project and 5 presence calls per client per 30 s (https://supabase.com/docs/guides/realtime/limits). |
| Public room list | **Plain REST/RPC query, polled every 10–15 s and cached at the Vercel edge.** Not Postgres Changes. | Postgres Changes runs an authorization check for every subscriber on every change, on a single thread, and each delivery counts as a message (https://supabase.com/docs/guides/realtime/postgres-changes). Hundreds of idle lobby browsers would use up both the connection cap and the message quota. Krillion and JKLM both poll their room lists. |
| Durable records (rooms, players, bans, reports) | Postgres + RLS | |

### Free-tier numbers (Supabase docs and pricing page, 2026-12-26)

| Item | Free plan limit | Source |
|---|---|---|
| Realtime concurrent connections | **200** | https://supabase.com/docs/guides/realtime/limits |
| Realtime messages per second | **100** (whole project; covers every message sent or delivered) | same |
| Channel joins per second | 100 | same |
| Channels per connection | 100 | same |
| Presence messages per second | 20 | same |
| Broadcast payload | **256 KB** (Pro: 3,000 KB) | same |
| Postgres Changes payload | 1,024 KB | same |
| Replay retention | 72 h, up to 100 messages per request | same |
| Realtime messages per month | **2 million**, with no overage on Free | https://supabase.com/docs/guides/realtime/pricing |
| Peak connections per month | 200 | same |
| Database size | **500 MB** per project | https://supabase.com/docs/guides/platform/billing-on-supabase |
| Storage size | **1 GB** | same; https://supabase.com/pricing |
| Max upload file size | **50 MB** | https://supabase.com/docs/guides/storage/uploads/file-limits |
| Egress | **5 GB + 5 GB cached**. Egress counts Database, Auth, Storage, Functions, *and Realtime* traffic. | https://supabase.com/pricing; https://supabase.com/docs/guides/storage/serving/bandwidth; https://supabase.com/docs/guides/platform/manage-your-usage/egress |
| Monthly active users | 50,000 (anonymous users count) | https://supabase.com/docs/guides/platform/billing-on-supabase |
| Edge Function invocations | 500,000/month; 2 s CPU per call; 150 s wall clock on Free | billing page; https://supabase.com/docs/guides/functions/limits |
| Projects | 2 active free projects | billing page |
| **Pausing** | "Free projects are paused after 1 week of inactivity." A paused project can be restored from the dashboard within 1 year. Paid projects never pause. | https://supabase.com/pricing; https://supabase.com/docs/guides/platform/upgrading |
| Anonymous sign-ins | IP-based limit of **30 per hour** (configurable). CAPTCHA or Turnstile recommended. Anonymous users are **never auto-deleted**. | https://supabase.com/docs/guides/auth/auth-anonymous |
| Cron | `pg_cron`; schedules from every second to once a year; at most 8 concurrent jobs recommended | https://supabase.com/docs/guides/cron |

**Rough capacity for Off Script.** These are my own estimates, not Supabase's.

- **Concurrent rooms:** a full room is 1 Host Screen + 8 phones = 9 connections, so 200 connections fit about **22 full rooms**, and fewer if lobby browsers also hold sockets. Keep the lobby browser on HTTP.
- **Messages per game:** assume about 300 host broadcasts × 9 recipients + 8 players × 50 inputs × 2 + presence, which comes to about **4,000 messages per game**. That puts 2 M/month at about **500 games a month** (around 16 a day). The 100 messages/s cap is the tighter limit for bursts: 20 rooms that each broadcast once per second to 9 clients is already about 180 events/s. **Send deadlines, not ticks**, and batch state changes.
- **Audio is what actually costs.** At the brief's 1–5 MB per Take, 8 players × 5 rounds × 3 MB = 120 MB uploaded per game. If only the Host Screen downloads it, that's 120 MB of egress, so 5 GB covers about **40 games a month**, and 1 GB of storage fills after 8 games unless Takes are deleted.
  - **The fix is to record Opus.** `MediaRecorder` with `audio/webm;codecs=opus`, or AAC in MP4 on Safari, at 32–48 kbps makes a 20 s Take about 80–120 KB. That's 25–40 times smaller, and it brings egress to roughly **1,000+ games a month**.
  - **Delete Takes after the game** with a pg_cron job or Storage lifecycle cleanup.
  - **Serve source video clips from Vercel or another static CDN**, never from Supabase Storage. Even 50 MB clips would use up 5 GB of egress after about 100 plays.
- **Remote public play multiplies egress.** If remote players each play the dub on their own device instead of watching one TV, every Take is downloaded N times. That's another reason to use Opus. Alternatively, put Takes in **Cloudflare R2**: 10 GB-month free, 1 M Class A and 10 M Class B operations a month, and **free egress** (https://developers.cloudflare.com/r2/pricing/). Vercel functions would mint presigned upload and download URLs.

### Host-authoritative vs. database-authoritative

- **Host Screen authoritative (recommended).** The Host Screen browser runs the state machine, validates player inputs, and broadcasts state. It's the Jackbox model.
  - **Pros:** no server code; works within Realtime limits; the Host Screen is already the TV, so it's present for the whole session.
  - **Cons:**
    1. **The host can cheat.** In a friends room that doesn't matter. In a public room, a malicious host could rig votes. Votes are unranked and low-stakes, so this is acceptable as long as there are no persistent ratings.
    2. **The room dies when the host disappears.** A phone can't become the TV, so automatic host migration doesn't make sense.
    3. **Players can forge broadcasts** on a public channel. Use private channels whose RLS policies only let the host insert on `room:{code}` (https://supabase.com/docs/guides/realtime/authorization). Players can only write to `room:{code}:inbox`.
- **Postgres functions (RPC) as the authority** for things that must hold, called with `supabase.rpc()`. Examples: `create_room`, `join_room` (capacity, bans, name validation, rate limit), `cast_vote` (one vote per player per round, enforced with a unique constraint), and `report_player`. Vote tallies stay correct even with a dishonest host. Each RPC can broadcast its result with `realtime.send()` (https://supabase.com/docs/guides/realtime/broadcast).
- **Edge Functions** suit occasional work like moderation webhooks or minting R2 URLs. They don't suit a per-tick game loop: Free allows 2 s CPU, a 150 s wall clock, and 500 k invocations a month, and there are no long-lived sockets.

**Recommendation:** use a hybrid. The Host Screen drives flow and timers. Postgres RPCs own joins, bans, votes, and reports.

### Public room list, anonymous auth, and RLS (sketch)

```sql
create table rooms (
  code text primary key check (code ~ '^[A-HJ-NP-Z]{4}$'),
  host_id uuid not null references auth.users,
  is_public boolean not null default false,
  phase text not null default 'lobby',     -- lobby | playing | voting | over
  player_count int not null default 0,
  max_players int not null default 8 check (max_players between 2 and 8),
  title text,                              -- filtered, host-chosen
  last_heartbeat timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index rooms_public_idx on rooms (last_heartbeat desc) where is_public;

create table room_players (
  room_code text references rooms on delete cascade,
  user_id uuid references auth.users,
  name text not null check (char_length(name) between 2 and 16),
  joined_at timestamptz default now(),
  primary key (room_code, user_id)
);
create table room_bans (room_code text references rooms on delete cascade, user_id uuid, primary key (room_code, user_id));

alter table rooms enable row level security;
create policy "public rooms are listed" on rooms for select
  using (is_public and last_heartbeat > now() - interval '90 seconds');
create policy "host updates own room" on rooms for update using (host_id = auth.uid());

-- create_room() also inserts the host into room_players, so the host passes the member checks below.
-- Realtime: members join room:{code}; only the host sends on it.
-- room:{code}:inbox is the reverse: members send, only the host reads.
create policy "members join room channel" on realtime.messages for select to authenticated
  using (exists (select 1 from room_players p
                 where realtime.topic() = 'room:' || p.room_code and p.user_id = auth.uid()));
create policy "host sends on room channel" on realtime.messages for insert to authenticated
  with check (exists (select 1 from rooms r
                      where realtime.topic() = 'room:' || r.code and r.host_id = auth.uid()));
create policy "host reads inbox" on realtime.messages for select to authenticated
  using (exists (select 1 from rooms r
                 where realtime.topic() = 'room:' || r.code || ':inbox' and r.host_id = auth.uid()));
create policy "members send to inbox" on realtime.messages for insert to authenticated
  with check (realtime.messages.extension = 'broadcast'
              and exists (select 1 from room_players p
                          where realtime.topic() = 'room:' || p.room_code || ':inbox' and p.user_id = auth.uid()));

select cron.schedule('reap-rooms', '* * * * *',
  $$delete from rooms where last_heartbeat < now() - interval '3 minutes'$$);
select cron.schedule('reap-anon-users', '0 4 * * *',
  $$delete from auth.users where is_anonymous and created_at < now() - interval '30 days'$$);
```

How the pieces fit:

- **Guests:** everyone calls `supabase.auth.signInAnonymously()` with Turnstile turned on. Anonymous users get the `authenticated` role and an `is_anonymous` JWT claim (https://supabase.com/docs/guides/auth/auth-anonymous).
- **Channels:** turn off "Allow public access to channels" so every join is checked against `realtime.messages` RLS (https://supabase.com/docs/guides/realtime/settings).
- **Room list:** the lobby page calls a Vercel route, `/api/rooms`, that queries `rooms` and responds with `Cache-Control: s-maxage=5`. The list is then served from Vercel's CDN, and Supabase sees only a handful of queries a minute no matter how many people are browsing. This copies Krillion's `max-age=10`.
- **Heartbeat:** the Host Screen updates `last_heartbeat` every 30 s and on every phase change, and pg_cron removes stale rooms.

---

## 7. Alternatives, briefly

| Option | Free tier (primary source) | Fit for Off Script |
|---|---|---|
| **Cloudflare Durable Objects** (+ PartyServer / PartyKit) | Workers Free: **100,000 requests/day**. Incoming WebSocket messages are billed at 20:1 and outgoing ones are free. **13,000 GB-s/day** of duration. SQLite storage 5 GB, 5 M row reads/day, 100 k row writes/day. Hibernatable WebSockets don't accrue duration while idle (https://developers.cloudflare.com/durable-objects/platform/pricing/). | **Strongest technical fit.** You get one server-authoritative object per room that's naturally keyed by room code, with no connection cap and almost no per-message cost. Pairs with R2 for audio, which has free egress. The cost is writing and deploying your own server code, and there's no Postgres or dashboard. A rough budget without hibernation: 128 MB × 1,200 s = 150 GB-s per 20-minute game, so about 85 games a day. |
| **PartyKit** | Joined Cloudflare in April 2024 (https://www.partykit.io/ blog list). Managed free tier: "Storage gets cleared every 24 hours, up to 10 live projects", or deploy to your own Cloudflare account and pay only Cloudflare usage (https://www.partykit.io/). | Nicer developer experience on top of Durable Objects. Prefer deploying to your own Cloudflare account. |
| **Liveblocks** | Free: **500 monthly active rooms**, **10 simultaneous connections per room**, 1 GB realtime data, 10 MB per room (https://liveblocks.io/pricing). | Built for document collaboration. Ten connections per room is exactly 8 players + host + 1, so there's no room for an audience. 500 rooms a month is a hard ceiling. Poor fit. |
| **Ably** | Free: **500 MAU**, 500 concurrent connections, 500 concurrent channels, 500 msg/s (https://ably.com/pricing, structured data on the page). | Very good infrastructure, but a cap of 500 monthly users doesn't work for public anonymous play. |
| **Colyseus on a VPS or Fly.io** | Colyseus is open source and has authoritative rooms, `maxClients` with automatic locking, seat reservation and reconnection, and a built-in **Lobby Room** with realtime listing (https://docs.colyseus.io/room, https://docs.colyseus.io/matchmaker/lobby). Fly.io's answer to "Is there a free tier?" is that the cheapest always-on machine (shared-cpu-1x, 256 MB) is **$2.19 per 30 days** plus egress at $0.02/GB (https://fly.io/docs/about/pricing/). | Closest to what JKLM and Krillion run: a dedicated Node room server. Costs about $2–4 a month, needs no per-message accounting, and never pauses. You'd still want a database for bans and reports, which could be Supabase. |

---

## 8. Recommendation for Off Script

### Lobby design

1. **Two ways to join.**
   - **Private (default):** the Host Screen creates a room and shows a 4-letter code from `ABCDEFGHJKLMNPQRSTUVWXYZ` (no I or O, like Krillion) plus a QR code. Phones go to `offscript.app/ABCD`.
   - **Public:** the host ticks "List publicly". The room then appears in the public list with its title, host name, `players/max`, and phase (Lobby or "In progress · join next round").
2. **Public list.** A `/play` page polls a cached Vercel `/api/rooms` every 10 s. It shows rooms whose heartbeat is under 90 s old, sorted with joinable lobbies first and then by player count from highest to lowest, 50 per page. No WebSocket opens until the player picks a room.
3. **Quick play** is one RPC, `quick_join(name)`. It picks the public lobby with the most players that still has a free seat (Krillion's fallback algorithm), takes a row lock to avoid races, and returns "no rooms — host one?" if nothing fits. Phones can't create rooms because Off Script needs a Host Screen. Skip size buckets and ratings at launch.
4. **Late joining.** Players can join during the Lobby phase. During a round they join as spectators and get a seat next round, like Krillion's "you're in next game · watching…". An audience role can come later.
5. **Host leaving.** The Host Screen is the room, so there's **no migration to a phone**.
   - On a Presence leave, or when heartbeats stop for 20 s, phones show "Waiting for the host…".
   - The Host Screen saves a small state snapshot to `rooms.state` (jsonb) at every phase change and keeps its host credentials in localStorage. A reload rejoins as host and resumes from the snapshot, and Broadcast Replay fills in anything missed.
   - If the host is gone for 3 minutes, pg_cron deletes the room and phones see "This room closed" (Krillion's `gone`).
   - Optionally, let the host hand the Host Screen to another *desktop* browser with a one-time link.
6. **Reconnecting phones.** Anonymous auth gives each phone a stable `auth.uid()` for as long as its browser storage survives, which acts as the seat key. Rejoining the same code restores the seat. One seat per uid per room is enforced by the primary key.

### Moderation for public rooms

- **Identity:** anonymous guests, with Turnstile on sign-in. Supabase's limit of 30 anonymous sign-ins per IP per hour stays in place. Optional Discord or Google linking comes later.
- **Names:** apply Krillion's `normalizeName` rule (2–16 characters, letters, numbers, and `_ . ' -`) plus a server-side blocklist inside `join_room`. Room titles in public rooms get the same filter, or are generated as "{host}'s room" like JKLM.
- **Host tools:** **Remove**, which lets the player rejoin, and **Ban**, which inserts the uid into `room_bans` and so blocks that browser, matching Krillion's wording. The host can also lock the room, make it private, and toggle "Text chat off".
- **Player tools:** "Mute for me" hides a player's Takes on your device only. **Report** uses Krillion's categories (harassment, sexual content, hate, personal info, spam, cheating, other), saves the reported Take ID and room context, and keeps that Take out of the post-game cleanup for review.
- **Voice is the new risk.** None of the reference games accept user audio, and it can't be text-filtered.
  - Public rooms show a content warning and an 18+/13+ gate.
  - Takes are visible only to room members, under Storage RLS on a `takes/{room}/{uid}/…` path.
  - Takes are deleted when the game ends.
  - Repeat-reported uids get a site-wide ban table that `join_room` checks.
  - **Launch without free-text chat**, or with preset reactions only. That removes a whole moderation surface.
- **Rate limits:** every RPC first checks a small `rate_limits(uid, action, window)` table, which gives you JKLM's and skribbl's "joining rooms too quickly" behaviour. Votes can only be sent while the voting phase is open.

### Can Supabase do this on the free tier?

**Yes, for a small fan project**, roughly up to 20 concurrent full rooms and a few hundred games a month, as long as you stick to these rules:

1. Don't use Realtime for the lobby list.
2. Send deadlines instead of ticks.
3. Keep player inputs on a host-only inbox channel.
4. Record Takes as Opus and delete them after the game.
5. Serve video clips from somewhere other than Supabase.

**Key risks:**

1. **Project pausing after a week of inactivity.** A quiet fan game will eventually go offline until someone restores it in the dashboard. I didn't verify which kinds of activity reset the timer. The only certain fix is Pro at $25/month.
2. **Hard ceilings with no overage on Free:** 200 concurrent connections, 100 messages/s, and 2 M messages/month. One popular stream or Reddit post would exceed them, and Realtime would refuse joins (`too_many_connections`) or disconnect clients (`tenant_events`) instead of billing you.
3. **Egress of 5 GB + 5 GB cached** across audio, Realtime, and API traffic. This is the first limit to break if Takes stay at 1–5 MB.
4. **The Host Screen is trusted.** It's fine for unranked fun. Votes go through RPCs so a dishonest host can't rig them.
5. **Anonymous users pile up** in `auth.users`, which eats into the 500 MB database limit. The cron job above handles it.

**If you outgrow it,** the most natural next step is the pattern Krillion and JKLM already use: a dedicated room server. That would be **Cloudflare Durable Objects with PartyServer, with Takes in R2**, which has a generous free tier, a per-room authoritative server, and free audio egress. Alternatively, Colyseus on a $2–4/month Fly.io machine. Supabase can stay as the database for bans and reports.

---

## Unverified or open items

- What runs behind `party.krillion.io`. It's proxied by Cloudflare and the origin is hidden.
- Krillion's and JKLM's live **host or leader migration** when the host disconnects. I only saw demo code (Krillion) and manual transfer (JKLM).
- **Gartic Phone:** Cloudflare blocked every request, so nothing in section 4 about it is verified.
- **Jackbox:** whether Jackbox does audience caps or server-side text filtering for every game. I only know that the error codes and entity types exist in the controller bundle.
- **Supabase pausing:** which kinds of traffic count as "activity" and keep a Free project awake.
- **Egress figures:** Supabase's own pages disagree. The pricing page says "5 GB egress + 5 GB cached egress", the billing page says 5 GB, and the bandwidth page says 10 GB (5 GB cached + 5 GB uncached).
- **Vercel Hobby:** bandwidth and function limits for serving video clips weren't checked.
- **Liveblocks:** the monthly update quota for the free plan couldn't be cleanly attributed to a plan column from the pricing page.
