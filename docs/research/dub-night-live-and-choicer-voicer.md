# Research: Dub Night Live and The Choicer Voicer

Researched 2026-12-26. Every claim cites its source inline. Unless marked **[secondary]**, the source is primary: the developer's own store page, site, devlog, or a first-party Steam/itch API. Prices, review counts, and "updated" dates are snapshots from that day and will drift.

Short source keys used below:

- **[DNL-API]** Steam appdetails API: https://store.steampowered.com/api/appdetails?appids=5099290
- **[DNL-Store]** Steam store page: https://store.steampowered.com/app/5099290/Dub_Night_Live/
- **[DNL-Site]** Official site: https://dubnightlive.com
- **[DNL-Help]** Official troubleshooting page: https://dubnightlive.com/troubleshooting/
- **[DNL-News-Hub]** Steam announcement "The New Hub Update" (2026-11-29): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1850460852994791
- **[DNL-News-Party]** Steam announcement "Find a Party Update" (2026-11-22): https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849827110438668
- **[DNL-Reviews]** Steam user reviews (they're user content, so they count as **secondary** for anything beyond the aggregate numbers): https://steamcommunity.com/app/5099290/reviews/?browsefilter=toprated&filterLanguage=english
- **[TCV-Itch]** Official itch.io page: https://yeahmaybe.itch.io/the-choicer-voicer
- **[TCV-Data]** itch.io data endpoint: https://yeahmaybe.itch.io/the-choicer-voicer/data.json
- **[TCV-Site]** Official Neocities site: https://thechoicervoicer.neocities.org/ (About: `/v2/about`, pack guides: `/v2/content_guide/...`)
- **[TCV-Devlog-*]** itch devlog posts (full URLs given where cited)

---

## 1. Dub Night Live

### Facts

| Field | Value |
|---|---|
| Developer / publisher | Dubster Games / Dubster Games [DNL-API] |
| Release date | Oct 13, 2026. Full release; nothing on the page marks it as Early Access [DNL-API], [DNL-Site] |
| Price | $2.99 USD list price. On 2026-12-26 it was $2.24 at 25% off [DNL-API] |
| Platforms | Windows and macOS, no Linux [DNL-API]. macOS arrived with the Nov 29, 2026 update, and Mac and Windows players can play together [DNL-News-Hub] |
| Steam app ID / URL | `5099290`, https://store.steampowered.com/app/5099290/Dub_Night_Live/ |
| Genres / categories | Casual, Indie. Steam categories: Single-player, Multi-player, PvP, Online PvP, Co-op, Online Co-op, Steam Achievements, Steam Workshop, Includes level editor, Steam Cloud, Mouse Only Option, Playable without Timed Input, Family Sharing [DNL-API] |
| Interface languages | 30 [DNL-API], [DNL-Site] |
| Socials | X `@dubnightlive`, YouTube `@DubNightLive`, Instagram, TikTok, Reddit `u/dubnightlive`. Press kit is a Google Drive folder linked from the site [DNL-Site] |

### Core concept and gameplay loop

The pitch: "Grab a mic and redub the internet. Dub Night Live mutes the cast of a short clip and hands the roles to you and up to 8 friends. Everyone records at once, nobody hears anyone, then the whole party watches the finished cut together." [DNL-API]. Players use their real voice. There is "No typing, no text to speech" [DNL-API].

A party round works like this:

1. **Pick a clip.** The host picks a clip or playlist from the Workshop library. Guests can REQUEST a clip or playlist, and the host accepts or declines [DNL-API], [DNL-News-Hub]. Once a clip is picked, it downloads for everyone. Seats show each player's download progress, and the game waits until everyone has the clip [DNL-News-Hub].
2. **Cast the roles (PICK ROLES).** The host drags players onto characters. One player can take several characters, and anyone without a role watches along. AUTO-CAST, SHUFFLE and KEEP LAST ROLES are available [DNL-Site].
   - **VERSUS:** if two players are put on the same role, each records it without hearing the other. Both versions play, and the party picks the winner [DNL-API], [DNL-Site].
3. **Record.**
   - By default everyone records at the same time and nobody hears anyone else [DNL-API].
   - Each line has a "karaoke" bar that fills with gold at the pace the original actor spoke it [DNL-API], [DNL-News-Party].
   - Players can listen to the original, record, retake, and go back to earlier lines [DNL-API].
   - **GUIDE VOICE** plays the original quietly in the player's headphones while they record [DNL-API].
   - **RUN-IN** plays 0.4 s of the scene before your line starts [DNL-News-Hub].
4. **Wait.** Players who finish early go to a waiting room ("STILL RECORDING"). There they have VOICE CHAT, text chat ("THE ROOM"), and a "CASINO" with 9 mini-games. Players who are still recording can't hear the waiting room [DNL-Site].
   - Each casino round lasts about a minute, and chips reset every round "so finishing first never buys you a lead" [DNL-Site].
   - The tables are Crash, The Derby, Blackjack, Lucky Roll, Higher or Lower, Coin Streak, Blind Duel, Artillery and Treasure Dig [DNL-Site].
5. **Watch and score (WATCH TOGETHER).**
   - The finished dub plays with the speaker's face on screen, and players throw emoji reactions (keys 1–5) [DNL-Site], [DNL-News-Hub].
   - The host decides whether mics stay OPEN or MUTED while watching ("MICS WHILE WATCHING") [DNL-News-Hub].
   - Then the party votes for **BEST VOICE**, and each performer gets a **DUB SCORE** "for how well they hit their cues" [DNL-API].
   - The AI disclosure says DUB SCORE "only measures timing" and that "no AI judges anyone" [DNL-Store].

The host sets these rules for a party [DNL-API], [DNL-Site]:

- **Everyone at once** or **IN TURNS**. IN TURNS is also called STORY LINE. One actor records at a time, in the characters' speaking order, and before your turn you see only the previous character's lines [DNL-Site].
- **NO PREVIEW / BLIND DUB:** nobody sees the clip until the group watch [DNL-API], [DNL-News-Party].
- GUIDE VOICE on or off, voice effects on or off, the retake limit, and pace.

**Solo mode:** you can voice every role yourself, or only the ones you pick [DNL-API].

### Multiplayer model

- **Online only.** 2 to 8 players in a party ([DNL-API]: "Online parties for 2 to 8 players"). The site's fact sheet says "1 to 8, solo or online party" [DNL-Site].
- **Ways to join:** Steam invites, invite codes, and public rooms [DNL-API].
- **Matchmaking:** FIND A PARTY lists open rooms, with rooms in your language first, then English, then everything else. QUICK MATCH joins the best open room or hosts a new one. Rooms can be switched to FRIENDS only [DNL-News-Party].
- **No local or couch play is listed.** Steam doesn't list Shared/Split Screen or Remote Play Together for this app [DNL-API].
- **No browser or phone participation (Jackbox-style).** Every player needs their own copy and their own mic. The store requires "A microphone is required to play" [DNL-API].
  - There is a separate **browser demo** at https://dubnightlive.com/demo/ [DNL-Site]. I didn't confirm whether the demo supports multiplayer.
- **No streaming or Twitch integration** is listed on the store page, site, or update posts. One top-rated review asks for Twitch voting, which suggests it doesn't exist **[secondary]** [DNL-Reviews].
- **Voice chat** is built in. It's on by default in private parties and starts muted in public rooms. There's a per-player volume control (0–200%), mute, and block. Blocks carry over from Steam blocks. Public chat goes through Steam's chat filter [DNL-News-Party], [DNL-News-Hub].
- **Robustness:**
  - "the night carries on if a guest drops out" [DNL-Site].
  - A late-arriving player "catches up with the room instead of watching alone a minute behind" [DNL-News-Hub].
  - An unreachable player shows "NO CONNECTION" [DNL-News-Hub].
- The macOS build doesn't show the Steam overlay, so Mac players invite friends through the in-game friends list or an invite code [DNL-API].

### Voice and audio tech

- **Recording:** real mic recording only, and a mic is required [DNL-API].
  - NOISE FILTER has three levels: OFF, STANDARD, and STRONG. STRONG also removes breath, hum and room noise [DNL-News-Hub].
  - There is MIC GAIN (50–200%) and HEAR MYSELF [DNL-News-Hub].
  - If the mic drops out, the game reconnects it automatically [DNL-News-Hub].
  - The mic meter reads in decibels [DNL-News-Party].
  - "MIC CHECK … record on the beeps and line your voice up by hand" is a manual way to compensate for latency [DNL-Site].
- **Voice effects:** there are 17 effects, and clip makers can stack up to 6 per line. The effects are Reverb, Echo, Muffle, Thin out, Narrow band, Grit, Robot, Squeeze, Volume, Left/right, Pitch, Bass, Treble, Nasal, Wobble, Double, and Lo-fi [DNL-Site].
  - Effects are applied "on the take the moment it is recorded" [DNL-Site].
  - PITCH goes ±12 semitones and keeps the line's length [DNL-News-Hub].
- **Clip editor ML tools (local, optional):**
  - AUTO SPLIT separates voices from music and effects "on your own computer" [DNL-API].
  - It also drafts subtitles and tags laughter and applause [DNL-Site].
  - The AI disclosure calls these "optional open-source tools that run on your own computer … send nothing to an outside service" [DNL-Store].
  - The voice-separation model is a ~2.5 GB download on first use and runs much faster on an NVIDIA GPU [DNL-API] (recommended requirements).
  - **The specific models aren't named anywhere I found.** They might be Demucs or Whisper, but that's unverified.
- **No generated voices:** "The game generates no voices" [DNL-Store].

### Content, user-generated content, and moderation

- **Every clip comes from players** via the Steam Workshop, "over 1,000" clips [DNL-API].
  - You can filter by category, language, number of roles, length and age rating. There's a weekly top 10, playlists, favorites and votes [DNL-API].
  - Store screenshots and trailers use Blender open movies (Sprite Fright, Cosmos Laundromat, Tears of Steel) under CC BY licenses [DNL-News-Hub].
- **Clip editor:**
  - Accepts videos up to **2:30** according to the Steam page [DNL-API], or **3:30** according to the site [DNL-Site]. The sources disagree, and the newer limit is unverified.
  - Imports SRT, VTT and ASS subtitles, and supports up to 8 characters with portraits grabbed from a video frame [DNL-API].
  - Translations can be added through a CSV, which comes with a ready-made AI prompt [DNL-Site].
  - You can test-play a clip and publish it to the Workshop [DNL-API].
  - There's also TRIM, undo, and REMOVE FROM WORKSHOP [DNL-News-Hub].
- **Finished dubs:**
  - Saved in MY DUBS [DNL-API].
  - DOWNLOAD & SHARE exports an MP4, with or without speaker faces [DNL-Site].
  - PUBLISH puts a dub on the Workshop/COMMUNITY feed, where every clip shows the dubs people have made of it. There's a "Dub of the Week" [DNL-News-Hub].
- **Moderation:** Steam chat filter in public rooms, mute and block, an age-rating filter on clips [DNL-API], [DNL-News-Party]. **No clip moderation process or copyright policy is described in any primary source I found.**
- **Creator program:** content creators and clip makers can apply for free keys [DNL-Site].

### Reception

- **Steam:** "Overwhelmingly Positive". 95% of 1,259 reviews are positive, and 1,210 of those reviews (also 95% positive) came in the last 30 days, so most reviews are very recent [DNL-Store], [DNL-API].
- **Themes in the top-rated English reviews [secondary, sample of about 20]** [DNL-Reviews]:
  - **Praise:** very funny with friends, good sharing tools, cheap.
  - **Criticism of generative AI use:** for code, translations, and Steam trading-card art. The most-helpful review (563 helpful votes) is a positive review that still says "get rid of AI".
  - **Accusations of copying:** "Vibe-coded AI slop, which blatantly steals the idea behind a game on itch called 'The Choicer Voicer'". Another review notes that "Dub Together" and "Dub Party" use the same store-page scenes.
  - **Bugs:** crashes when switching fullscreen/windowed, duplicate taskbar entries, and changing the Windows mic level. The Nov 29 update says it fixed the mic-level, alt-tab, and windowed-mode problems [DNL-News-Hub].
  - **Other complaints:** the language filter shows mostly Korean or Japanese clips; some want longer clips (5–6 minutes).
  - **Feature requests:** Twitch voting, more players, scrubbing the timeline.
  - One recent review says it's better than "the Choicer Voicer game I knew before which was only single player".
- **Distribution issue:** the game is not code-signed yet, so Windows 11 Smart App Control blocks it [DNL-Help].

### Tech stack

- **The engine can't be verified.** SteamDB returned HTTP 403, and no primary source names the engine.
- Hints from official sources:
  - The Windows minimum spec needs "DirectX 11 GPU with hardware H.264/VP9 decode" [DNL-API].
  - The Nov 29 fix list includes "If the game window goes blank after a crash, it reloads itself" [DNL-News-Hub].
  - The browser demo is a JavaScript module bundle whose CSP allows `wasm-unsafe-eval` and `ws:` connections ([DNL-Site] `/demo/` page source).
  - My inference, unverified: this could be a web-tech UI (Electron/CEF or similar). Treat it as a guess.
- **AI use in development:** generative AI is used to help write code, to translate the UI and store page, and to make art and sound for Steam community items [DNL-Store].
- **System requirements:** 8 GB RAM minimum, 6 GB disk, broadband [DNL-API].

---

## 2. The Choicer Voicer

### Where it's published

- **itch.io only:** https://yeahmaybe.itch.io/the-choicer-voicer [TCV-Itch].
- **It isn't on Steam.** Steam store searches for "choicer voicer", "the choicer voicer", "voicer" and "choicer" return no match (the only "choicer" hit is an unrelated adult title) (https://store.steampowered.com/api/storesearch/?term=choicer%20voicer).
- In August 2026 the developer said a Steam release was "nowhere on the horizon … a minimum of six months" away (https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1616098/answering-recent-questions).
- **Beware of fake sites.** The developer says "99% of the results are vibe-coded AI slop and scams… Only this Itch store page and my Neocities website are official" [TCV-Itch]. Web search does return many lookalike domains: choicervoicer.games, thechoicervoicer.app, choicervoicer.co, thechoicervoicer.net, choicervoicer.io, choicervoicer.org, choicer-voicer.org, choicervoicergame.com, and others. **None of them should be cited as sources.**

### Facts

| Field | Value |
|---|---|
| Developer / publisher | YeahMaybe (Pierce), solo developer [TCV-Itch], [TCV-Site] `/v2/about`. Self-published on itch |
| Contributors | Music by AzureOtsu. Art for the host character Shae by Kiophen. Studio Jimbly wrote the GLTF import code and helped with multiplayer prototypes and a custom Godot build [TCV-Site] `/v2/about`, devlog 1616098 |
| Release date | **Not stated exactly.** Built in spring 2024 (devlog 1616098). The "five-month anniversary" was Nov 28, 2024 (https://yeahmaybe.itch.io/the-choicer-voicer/devlog/841151/version-0414-released), which implies a release around late June 2024. It hit 100 copies sold by Jul 2, 2024 (https://yeahmaybe.itch.io/the-choicer-voicer/devlog/758897/100-copies-sold-and-bizarre-mic-issues) |
| Status | "In development", an early-access alpha. Latest version is 0.5.3 [TCV-Itch] |
| Price | $5.00 USD [TCV-Data]. There's a free "No Gameplay Demo" for testing your mic [TCV-Itch] |
| Platforms | Windows and Linux. No macOS, not designed for Chromebook [TCV-Itch] |
| itch rating | 4.6 out of 5 from 304 ratings [TCV-Itch] |
| Tags | casual, comedy, local-multiplayer, moddable, no-ai, party-game, voice-controlled, … [TCV-Data] |
| Socials | Bluesky `yeahmaybe.bsky.social`, X `@YeahMaybeDev` [TCV-Itch] |

### Origin

- **Inspiration:** a Dec 10, 2023 remark by streamer Vinny (Vinesauce): "Someone… who can make video games, needs to make a new Choicest Voice."
- **The Choicest Voice** is a microphone minigame "from an old Mario Party title" [TCV-Site] `/v2/about`. It's from Mario Party 6 (2004), but that comes from my own knowledge; the developer doesn't name the game.
- The game began as a one-off meme game with about 30 hard-coded clips. It grew into a general-audience game built around customizability [TCV-Site] `/v2/about`.
- It was popular with streamers [TCV-Devlog 1616098].

### Core concept and gameplay loop

"A game show where your voice is the star… all about doing vocal impressions in various fun game formats" [TCV-Itch]. There are two main ways to play.

**1. Game show (the original mode).**

- A clip from a voice pack plays, the player imitates it, and computer judges score the imitation [TCV-Itch].
- **Scoring:** 0–5, plus a rare "absolute" 6/5 (https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1453484/version-050-released).
- **How scoring works:** it compares the player's waveform with the original. It weights a comparison of peak waveforms more heavily than a comparison of average waveforms, and there's an "Easier scoring from judges" setting (https://yeahmaybe.itch.io/the-choicer-voicer/devlog/760575/small-update-tentative-linux-version). The developer calls the algorithm "spaghetti-coded hot garbage" (https://yeahmaybe.itch.io/the-choicer-voicer/devlog/768918/version-0413-released).
- **Countdown:** "timing lights" beep three times, and the silent fourth beep lines up with the start of the clip (devlog 1453484).
- **Setting:** a 3D studio with a host (Shae) and a judge panel [TCV-Itch], [TCV-Site].

**2. Dub Mode (added in v0.5.0, Mar 9, 2026; devlog 1453484).** This mode is what made the game take off: "This started once the game blowing up from Dub Mode" [TCV-Itch].

- Players dub a video one clip at a time, with unlimited retakes, but they can't hear their recordings until the end. Then all takes play over the video [TCV-Site] `/v2/content_guide/dub_packs`.
- **Freestyle Dub Mode:** the whole video plays live (devlog 1453484).
- **Dub characters:** players can filter which characters they dub. Unselected characters keep their original audio [TCV-Site] dub_packs guide.
- **Saving:** dubs are saved as audio plus metadata, not as video, and rebuilt for playback (devlog 1453484).
- **Dub Cinema:** rewatch saved dubs with judge and contestant packs as an audience (https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1637108/version-052-released-and-i-forgot-to-post-that-sooner).
- **Crash recovery:** progress is saved between turns and can be recovered after a crash (https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1637728/version-053-released-dub-preservation-update).
- **Dub scoring:** shown as a percentage per clip. The game deliberately avoids an overall 67% as a joke (devlog 1637728).

### Multiplayer model

- **Single-player for most modes.** Local multiplayer supports **up to 4 players** on one PC [TCV-Itch].
- **No online multiplayer:** "Online multiplayer does not exist at this time… the skill ceiling to implement it is high, especially when privacy and security are paramount" [TCV-Itch].
- **The developer's detailed view** (devlog 1616098):
  - Multiplayer proofs-of-concept exist and work. "The game doesn't need full VOIP… it just needs to allow asynchronous recording of audio on different PCs and then share the results."
  - The developer won't ship it because of safety. They cite bad actors abusing voice in PEAK and Yapyap, and say they owe streamers a promise "that a bad actor can't get in".
  - What's missing technically: **per-person mic delay compensation**. Players have tried routing Discord audio into the game as a workaround, but it adds heavy delay.
  - The short-term plan is only "features to make it easier to stream your session to your friends."
- **Twitch integration** [TCV-Itch], devlogs 841151 and 1453484:
  - **Chat voting:** pass/fail or 0–5, with custom keywords. Voting lasts 35 s by default (devlog 841151).
  - **Twitch Panelists:** up to 5 named Twitch users take the judge seats (devlog 1453484).
  - **Chatter packs:** viewers type keywords that play audio in-game (devlog 1453484).
- **Remote Play / Jackbox-style phone participation:** none. Twitch chat is the only way for an audience to take part [TCV-Itch].

### Voice and audio tech

- **Engine:** Godot 4.4.1 (devlog 1616098). Recording uses Godot's `AudioEffectRecord`, and live waveform/FFT sampling uses `AudioEffectSpectrumAnalyzerInstance` (devlogs 1616098 and 758897).
- **The big known bug: the mic doesn't record.** The mic works for live playback and the waveform display, but recording captures nothing on some systems [TCV-Itch], devlog 1616098.
  - **Cause:** surround-sound (more than 2 channel) audio setups. The developer attributes it to an unfixed Godot engine bug (devlog 1616098).
  - **Partial fix:** v0.5.2 shipped a custom Godot build that merges a pull request from GitHub user Buzzlord (devlog 1637108). The developer's advice: "never make an audio-based game in Godot. At least not now" (devlog 1616098).
- **Godot limits the developer lists** [TCV-Itch]: no built-in FFT access, can't reverse a stream, can't normalize, can't slice and merge streams across formats.
- **Smaller latency and recording issues:**
  - A delay was added after pressing Record, because "recording actually picked up from 0.13 seconds before 'Record' was pressed" (devlog 1637108).
  - The first recording after launch gets its beginning clipped (devlog 768918).
- **No speech recognition and no generative AI.** The page states "No generative AI was used" [TCV-Itch]. Scoring compares waveforms (see above).

### Content, user-generated content, and moderation

- **Almost no built-in content:** "it's a blank canvas that requires getting content from elsewhere" [TCV-Itch].
- **Pack types:** Voice, Dub, Contestant, Menu, Studio, Judge, Host, and Chatter (Twitch) [TCV-Site] `/v2/content_guide`.
- **Voice pack:** a folder of WAV, MP3 or OGG files, each under 60 s. Louder is better, because the scorer struggles with quiet clips [TCV-Site] voice_packs guide.
- **Dub pack:** a voice pack plus a `dub_video` file, which must be **OGV** because Godot only supports OGV. Optionally a `_backing_track` (music and effects without vocals). Each clip has timestamp metadata.
  - The guide recommends samples under ~6 s, cut at natural points [TCV-Site] dub_packs guide.
- **Editors and customization:**
  - An in-game metadata editor handles tags, captions, images, and character tags (devlog 1453484).
  - Studio packs can include custom GLB/GLTF 3D studios (devlog 841151).
- **Distribution:** packs are shared off-platform. There's a community hub at GameBanana (https://gamebanana.com/games/20674) **[secondary, not confirmed as official]**.
- **Moderation:** none. Packs are local files.

### Reception

- **itch:** 4.6 out of 5 from 304 ratings [TCV-Itch].
- **Popularity:** a big influx of players in mid-2026, after Dub Mode (devlog 1616098). Streamer play (Vinny / Vinesauce) is mentioned repeatedly (devlog 758897, [TCV-Site]).
- **Main complaints** (from the developer's own FAQ, devlog 1616098):
  - The mic bug.
  - Not on Steam.
  - No Mac version.
  - No online multiplayer.
  - Requests to make it free.
- **Development status:**
  - On Dec 18, 2026, the developer reported burnout. They had started rebuilding the game from the ground up after 0.5.3, then stopped, and they plan to resume in 2027.
  - They note that copies "with stuff like multiplayer" exist (https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1878984/update-on-radio-silence).

### Tech stack

- **Engine:** Godot 4.4.1, with a custom build for the mic fix (devlogs 1616098 and 1637108).
- **Tools:** Blender, Godot, GIMP, Audacity, FL Studio [TCV-Itch].
- **Renderer:** Vulkan, plus a separate "Compatibility"-renderer executable to avoid OBS-related crashes (devlog 841151).
- **Download size:** about 257 MB [TCV-Itch].

---

## 3. Relationship between the two games

- **Different developers.** Dubster Games [DNL-API] vs. YeahMaybe [TCV-Itch]. No primary source links them, and Dub Night Live's store page, site and news posts never mention "Choicer" (I searched all of them).
- **The order of events suggests Dub Night Live is one of the copycats** the TCV developer warns about. This is an inference.
  - TCV launched Dub Mode in Mar 2026 and saw a big player influx around Aug 2026 (devlogs 1453484 and 1616098).
  - The TCV developer says lookalikes appeared "once the game [blew] up from Dub Mode" [TCV-Itch], and mentions copies "with stuff like multiplayer" (devlog 1878984).
  - Dub Night Live released Oct 13, 2026 [DNL-API].
  - Two similar Steam games appeared around the same time:
    - Dub Together (Banani, Sep 1, 2026, "Up to 15 players", Twitch voting) (https://store.steampowered.com/api/appdetails?appids=5020310)
    - Dub Party (Wrong Save Slot, Nov 7, 2026, up to 16 online or couch, Remote Play Together) (https://store.steampowered.com/api/appdetails?appids=5259730)
  - Steam reviewers call Dub Night Live a copy of TCV **[secondary]** [DNL-Reviews].
  - The TCV developer never names Dub Night Live specifically, so treat "copy" as an allegation.
- **Shared ancestry:** both are microphone dubbing and impression party games. TCV is descended from Mario Party's "The Choicest Voice" [TCV-Site].

---

## 4. Comparison

| | Dub Night Live | The Choicer Voicer |
|---|---|---|
| Store | Steam, $2.99 | itch.io only, $5 |
| Platforms | Windows and macOS | Windows and Linux |
| Core | Multi-role scene dubbing | Impression game show + Dub Mode |
| Multiplayer | Online, 2–8, public matchmaking, voice chat | Local only, 1–4, plus Twitch chat participation |
| Recording model | Everyone records at the same time, blind, then group watch. Optional IN TURNS | One player at a time, or shared local PC |
| Scoring | Player vote (BEST VOICE) + timing-only DUB SCORE | Computer judges comparing waveforms, or Twitch votes |
| Content | 1,000+ Steam Workshop clips, built-in editor with local voice separation | Local folder packs (OGV video for dubs), little built-in content |
| Streaming | Not listed | Twitch voting, panelists, chatter packs |
| AI | Generative AI in development, local ML in the editor | "No generative AI was used" |
| Main weaknesses | AI backlash, accused of copying, unsigned exe, bugs | Godot mic bug, no online play, alpha state, solo dev burnout |

### Similarities

- Both use a real mic and never generate voices.
- Both use the same "record blind, then reveal together" structure: TCV's Dub Mode hides your takes until the end [TCV-Site], and Dub Night Live's group recording is blind [DNL-API].
- Both rely on user-made content.
- Both let you save and replay dubs.

### Differences

Dub Night Live is built entirely around online multiplayer: matchmaking, voice chat, Workshop, MP4 export, social feed. TCV is a customizable local "game show" with an audience aimed at streamers. TCV scores how close your voice is; Dub Night Live scores timing plus a human vote.

### Design takeaways for a multiplayer Choicer Voicer-style game

1. **Online multiplayer doesn't need real-time voice networking for the gameplay itself.** Record locally, upload finished takes, then play everything back in sync. The TCV developer says this (devlog 1616098), and Dub Night Live's "everyone records at once, nobody hears anyone" loop works this way [DNL-API]. Voice chat for the lobby is a separate, optional layer.
2. **Mic latency compensation per player is the hard technical problem.** Both games deal with it:
   - TCV mentions per-person mic delay and recording starting 0.13 s early (devlogs 1616098 and 1637108).
   - Dub Night Live has a manual MIC CHECK beep alignment, RUN-IN, and a karaoke pacing bar [DNL-Site], [DNL-News-Hub].
   - Build calibration (a beep loopback test) in from day one, and store a per-player offset with each take.
3. **Safety is the reason TCV gave for not shipping online play** (devlog 1616098). Dub Night Live's answer: friends-only rooms, public voice muted by default, per-player mute and block that respects Steam blocks, chat filter, age-rating filter on clips [DNL-News-Party]. An opportunity: **phone or browser participation with room codes (Jackbox-style)** for voting or even recording. Neither game offers it, and it avoids the "every player needs a copy and a PC mic" barrier.
4. **Choose the audio stack carefully.** TCV's biggest problem is Godot's mic capture on multichannel devices [TCV-Itch]. If you use Godot, test surround and multichannel inputs early, or capture audio natively. Dub Night Live also had to fix stereo-interface right-channel mics and Windows mic-level changes [DNL-News-Hub].
5. **Keep the reveal fair.** Dub Night Live's ideas are worth considering: a waiting-room activity that doesn't reward finishing first, and a mid-session join that catches up to the room [DNL-Site], [DNL-News-Hub].
6. **Combine both scoring styles.** TCV's computer "how close is the impression" judges plus Dub Night Live's human BEST VOICE and VERSUS votes [TCV-Itch], [DNL-API]. Neither game combines them.
7. **Streamer features are a gap Dub Night Live hasn't filled.** TCV's Twitch voting, panelists and chatter packs [TCV-Itch] are requested in Dub Night Live reviews **[secondary]** [DNL-Reviews]. Dub Together already advertises Twitch voting (appdetails 5020310).
8. **Content pipeline:**
   - Local voice/music separation plus subtitle import makes clip creation easy [DNL-API].
   - TCV's simple folder-based packs are easy to understand but need manual timestamps and OGV conversion [TCV-Site].
   - Workshop-style distribution with filters for language and roles is valuable. Clips with the wrong language tag are a reported pain point **[secondary]** [DNL-Reviews].
9. **Brand and trust risk.** The TCV community is hostile to unlicensed copies and generative AI [TCV-Itch], [DNL-Reviews]. A multiplayer "Choicer Voicer" built without the original developer's involvement will likely get the same backlash. Consider original branding, contacting YeahMaybe, and disclosing clearly how AI is or isn't used.

---

## 5. Not verified

- Dub Night Live's engine and framework. SteamDB blocked the request and no primary source states it.
- Which ML models Dub Night Live uses for AUTO SPLIT and subtitle drafting.
- The current maximum clip length in Dub Night Live's editor: 2:30 on Steam vs 3:30 on the site.
- Whether Dub Night Live's browser demo supports multiplayer.
- Whether Dub Night Live has any streamer or Twitch features. None are documented.
- Dubster Games' identity, location, and any other titles.
- The exact first itch release date of The Choicer Voicer. It's inferred as about late June 2024.
- The Choicer Voicer's sales figures beyond "100 copies" in Jul 2024.
- Whether GameBanana is an official or endorsed TCV hub.
- That "The Choicest Voice" is from Mario Party 6. The developer only says "an old Mario Party title".
- Steam reviews were sampled through the community page HTML. The JSON reviews API redirected and couldn't be used, so the review themes come from about 20 top-rated and recent English reviews, not an exhaustive analysis.
