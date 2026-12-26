# Research: The Choicer Voicer Dub Mode recording UI and dubbing flow

Researched 2026-12-26. Every claim cites a URL. Unless marked **[secondary]**, the source is primary: the developer's itch page, Neocities site, itch devlog, first-party Bluesky post, or the official free demo build. **Inspection** means I looked at a first-party screenshot, preview image, video frame, or extracted UI string; that is evidence of what the shipped UI shows, not a developer statement of design intent. Lookalike sites were not used. The Mute Point owner's description of "Choicer Voicer dubbing style" is treated as a claim to check, not as a source.

The free **No Gameplay Demo 0.5.0** was downloaded from the official itch page and inspected. It does **not** ship the Dub Mode recording scene (`dub_mode.tscn` is absent from its pack). It does ship the mode-select copy, Dub Mode option labels, mic-test waveform UI, and the Dub Mode / Freestyle preview images used on the mode-select screen. Those extracted strings and preview images are cited as demo inspection. The paid 0.5.3 build was not run.

Short source keys:

- **[TCV-Itch]** https://yeahmaybe.itch.io/the-choicer-voicer
- **[TCV-Data]** https://yeahmaybe.itch.io/the-choicer-voicer/data.json
- **[TCV-Site]** https://thechoicervoicer.neocities.org/
- **[TCV-DubPacks]** https://thechoicervoicer.neocities.org/v2/content_guide/dub_packs
- **[TCV-0.5.0]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1453484/version-050-released
- **[TCV-0.5.1]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1491845/version-051-released
- **[TCV-0.5.2]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1637108/version-052-released-and-i-forgot-to-post-that-sooner
- **[TCV-0.5.3]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1637728/version-053-released-dub-preservation-update
- **[TCV-QA]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1616098/answering-recent-questions
- **[TCV-Shot-Dub]** Official itch screenshot of Dub Mode: https://img.itch.zone/aW1hZ2UvMjc2NDcwMy8yNjA0MTc3MS5wbmc=/original/Ziw2pO.png (listed on [TCV-Data])
- **[TCV-Shot-Show]** Official itch screenshot of the game-show waveform: https://img.itch.zone/aW1hZ2UvMjc2NDcwMy8yNTk0OTk1MS5wbmc=/original/n7vpGV.png
- **[TCV-Bsky-Launch]** Developer Bluesky post with a 49-second Dub Mode launch video, 2026-03-09: https://bsky.app/profile/yeahmaybe.bsky.social/post/3mgntrtohjc2k
- **[TCV-Bsky-Hard]** Developer Bluesky post on Dub difficulty toggles, 2025-10-02: https://bsky.app/profile/yeahmaybe.bsky.social/post/3m2an4wifkk2p
- **[TCV-Bsky-Wave]** Developer Bluesky post on an unreleased waveform overhaul, 2026-09-02: https://bsky.app/profile/yeahmaybe.bsky.social/post/3mujizjkx6s2p
- **[TCV-Demo]** Free "No Gameplay Demo 0.5.0" linked from [TCV-Itch] as "Test your mic here"

---

## Owner claims, checked

| Owner claim | Verdict from primary sources |
|---|---|
| Dubbing is by line. | **Mostly true for standard Dub Mode.** Official copy says dubs "can be played clip-by-clip" [TCV-0.5.0] and the in-game UI counts "On clip N of M" (inspection of [TCV-Shot-Dub] and [TCV-Bsky-Launch]). The pack unit is one audio sample per line, synced to the video by timestamp [TCV-DubPacks]. **Freestyle Dub Mode is not line-by-line:** the whole video plays live as one continuous take [TCV-0.5.0], demo inspection of mode-select copy. |
| Someone hears the line first, then has to redo/voice the line. | **Hearing the original clip is real and default.** A difficulty option, "Mute clip audio," is documented as disabling "hearing the clips in Dub Mode" (demo inspection of Dub Mode options; also [TCV-Bsky-Hard]: "mute the clip"). The recording UI has a **Hear clip again** button (inspection of [TCV-Shot-Dub], [TCV-Bsky-Launch], and the demo's standard Dub Mode preview image). Freestyle is described as dubbing "without turns, scoring, and previews" (demo inspection), which implies standard Dub Mode *does* have previews. **The exact order "clip always auto-plays, then you voice it" is not stated in developer prose.** Launch-video frames show Hear clip again greyed while the waveform playhead moves, then Record becoming available; that is inspection, not a written rule. The first action is **Record**, not "redo." |
| They can hit redo at any time, which restarts the line. | **Retakes exist; the UI does not use the word Redo.** Mode-select copy: "You can re-record as many times as you wish in this mode" (demo inspection; matches [TCV-DubPacks] "as many retakes of your performances as you wish"). After a take, the launch video shows **Record** available again (inspection of [TCV-Bsky-Launch]). A difficulty option **"Only first take"** "disables redos in Dub Mode" (demo inspection). **"At any time" is not documented.** Watch / Save Dub stay disabled until the pack is finished in the launch video (inspection). A player asked for going back to earlier scenes **[secondary]** ([TCV-0.5.3] comments). |
| Redo does not replay the original clip; it only restarts the player's ability to voice it. | **Not verified.** No official text says what Record / re-record does to clip audio. **Hear clip again** is a separate control from **Record** (inspection). That split is consistent with replaying the original being optional, but it does not prove that Record itself is silent. |
| There is a visible mic scale / waveform / volume meter used for matching the original. | **A waveform is visible in standard Dub Mode; a separate volume-meter widget is not shown.** Official screenshots and the launch video show a cyan-bordered waveform under the caption, with the original clip drawn as a filled wave, a red playhead, and the player's live/recorded wave overlaid (inspection of [TCV-Shot-Dub] and [TCV-Bsky-Launch]). Game-show scoring compares waveforms [TCV-0.4.12 scoring notes in earlier research; Dub Mode later shows per-clip scores]. Freestyle preview and launch-video Freestyle frames show **no** waveform (inspection). |

---

## 1. What official prose actually says about the loop

Standard Dub Mode, from the Neocities dub-pack guide:

> "In Dub Mode, you are allowed as many retakes of your performances as you wish (but you're not allowed to hear your recordings until the game ends). Once all samples have been performed, they will play dubbed over the dub pack's included video." [TCV-DubPacks]

The same guide says dub packs "function the same as voice packs in normal gameplay: it's a collection of audio samples that play, and then the player mimics" [TCV-DubPacks]. That sentence is about pack playback in general; it is the closest official statement that the sample plays and the player then imitates.

Version 0.5.0:

> "Dubs can be played clip-by-clip, or in a faster and looser dubbing via 'Freestyle Dub Mode,' where the entire video plays live." [TCV-0.5.0]

The store page only says: "Dub Mode, where you can do a voiceover of your favorite scenes." [TCV-Itch]

The 0.5.0 demo's solo mode-select blurb for Dub Mode (inspection of [TCV-Demo]):

> "Impersonate voice clips and hear your dub as a video! You can re-record as many times as you wish in this mode, but you cannot hear your recordings until the dub is complete."

The group/local-multiplayer Dub Mode blurb in the same demo:

> "Impersonate a series of voice clips at your leisure, and then hear your dub over a video! You can re-record as many times as you wish in this mode, but you cannot hear your recordings until the dub is complete."

Freestyle, same demo:

> "If you want dubbing without turns, scoring, and previews, then Freestyle is what you need! In Freestyle Dub Mode, the video will play in its entirety and you dub it live. It's one continuous take."

Those blurbs establish four loop facts that the itch/Neocities pages only partly spell out:

1. Standard Dub Mode has **turns**.
2. Standard Dub Mode has **scoring**.
3. Standard Dub Mode has **previews**. Freestyle does not.
4. Takes stay hidden until the dub is complete.

The itch page and Neocities guide do **not** walk through Record, Hear clip again, countdown, or redo audio.

---

## 2. Standard Dub Mode loop, as far as sources go

Reconstructed from official text plus inspection. Steps that are only inspection are marked.

1. **Pick a dub pack and start.** Dub Mode requires a pack with dub timestamps and `dub_video.ogv` [TCV-DubPacks], [TCV-QA] developer reply. The 0.5.3 picker shows clip count, per-character duration, and longest clip [TCV-0.5.3].
2. **A clip turn begins.** UI shows "On clip N of M" (inspection of [TCV-Shot-Dub], [TCV-Bsky-Launch], demo preview). Since 0.5.3, the speaking character is named under the clip number [TCV-0.5.3].
3. **The original line can be heard.** Default play is implied by the "Mute clip audio" / "hearing the clips" option (demo inspection; [TCV-Bsky-Hard]). **Hear clip again** replays it (button label, inspection). A 0.5.1 bugfix: "the clip playback was audible when 'mute clip audio' was toggled on" [TCV-0.5.1], which confirms clip playback is a Dub Mode audio path.
4. **The player records a take** with **Record**. While recording, the button becomes **Stop Recording** (inspection of [TCV-Shot-Dub] and [TCV-Bsky-Launch]). Since 0.5.2, a short delay after Record avoids capturing the click; earlier builds captured from 0.13 s before the press [TCV-0.5.2].
5. **The player cannot hear that take yet.** Official: recordings stay hidden until the game / dub ends [TCV-DubPacks], demo mode-select copy. Live mic monitoring during capture is a separate engine path: the known bug is "mics working for playback and waveform sampling, yet it wouldn't record anything" [TCV-0.5.2], [TCV-QA].
6. **Retake = Record again**, unless "Only first take" is on. Unlimited retakes by default [TCV-DubPacks], demo copy. There is no on-screen "Redo" label in the official screenshots or launch video (inspection).
7. **Next** advances to the next clip (inspection). After the last clip, **Watch** becomes available; **Save Dub** follows (inspection of [TCV-Bsky-Launch]). Version 0.5.2 fixed Record remaining clickable after a dub is finished [TCV-0.5.2].
8. **Watch** plays the finished dub over the video [TCV-DubPacks], [TCV-0.5.0]. Optional `_backing_track` plays under the takes [TCV-DubPacks]. Unselected dub characters keep original audio [TCV-DubPacks].
9. **Score, then save.** Launch-video results screen shows an overall percent, per-clip scores, and waveform thumbnails (inspection of [TCV-Bsky-Launch], 0.5.0-era footage). Since 0.5.3, each clip score is a percentage rather than a mark out of five, and the overall score is nudged away from 67% [TCV-0.5.3]. Dubs save as audio plus metadata, not as a video file [TCV-0.5.0]. Dub Cinema rewatches them [TCV-0.5.2]. Crash recovery can resume an unfinished session [TCV-0.5.3].

**What the player hears after a take, before the end:** official text says they cannot hear *their recordings* until the dub is complete [TCV-DubPacks]. That is about playback of the take, not about live mic monitoring.

**Whether Hear clip again is available during recording:** launch-video and store-screenshot frames show Hear clip again greyed while Stop Recording is active (inspection). That is a UI state, not a documented rule.

---

## 3. Standard Dub Mode vs Freestyle Dub Mode

| | Standard Dub Mode | Freestyle Dub Mode |
|---|---|---|
| Unit of play | Clip-by-clip [TCV-0.5.0] | Entire video live [TCV-0.5.0] |
| Takes | Many retakes; "turns" (demo copy) | "One continuous take" (demo copy) |
| Previews | Implied by Freestyle being "without … previews" (demo copy) | No previews (demo copy) |
| Scoring | Yes; percent / previously 0–5 [TCV-0.5.3], launch video inspection | Demo copy: without scoring |
| Recording chrome | Hear clip again, Record, Next, Watch, Save Dub, Reset Mic, clip counter, caption, waveform (inspection) | Watch, Save Dub; caption box; red record lamp left of the video (inspection of demo preview and [TCV-Bsky-Launch]) |
| Character tags | Players can filter characters [TCV-DubPacks] | Removed in 0.5.1 "since they don't do anything" [TCV-0.5.1] |
| Captions | Optional; "No captions" difficulty toggle (demo inspection) | 0.5.1: captions start grey before the clip and turn white when the clip starts; clip icons appear left of the caption box; a toggle hides this "visual assistance" [TCV-0.5.1] |

Freestyle is the mode that matches "the video plays and you dub along." Standard Dub Mode is the mode that matches "one line at a time, with retakes, hidden until the end."

---

## 4. Recording UI layout

Standard Dub Mode is a **dark, flat studio layout**, not the 3D game-show set with host and judges. Inspection of [TCV-Shot-Dub], the demo standard-preview image, and [TCV-Bsky-Launch]:

- **Background:** near-black with a faint square grid.
- **Center:** a rounded grey TV-like frame holding the video. On the store screenshot a marketing line ("Dub over videos with the new Dub Mode!") is overlaid on the shot; that overlay is store art, not in-game UI.
- **Under the video:** the line caption, when the pack has one. Launch video examples: "Copy that"; `"We must have more!"` (inspection of [TCV-Bsky-Launch]).
- **Under the caption:** the waveform panel, centered.
- **Right column:** a rounded sidebar. Top: "On clip N of M". Then **Hear clip again**, **Record** / **Stop Recording**, **Next**, **Watch**, **Save Dub**, **Reset Mic**. Buttons grey out when unavailable (inspection).
- **Bottom left:** Exit (launch video / store shot). Demo movie-viewer uses "Leave", "Watch", "Stop" for a different screen (demo inspection of `dub_movie_viewer.tscn`).
- **Bottom right:** Options on the store screenshot (inspection of [TCV-Shot-Dub]).
- **0.5.2+:** an **expand** control to view the dub larger without changing scenes [TCV-0.5.2]. Expanded Watch was blocked by "Go To Cinema" in 0.5.2 and moved in 0.5.3 [TCV-0.5.2], [TCV-0.5.3].

The layout is centered video + right-hand controls + bottom waveform. It is not a game-show podium layout. The 3D studio, host Shae, and judge panel belong to the original game-show mode [TCV-Itch], [TCV-Shot-Show].

The demo's standard Dub Mode preview image shows the same sidebar and clip counter, with a static-filled video frame and **no** waveform or caption in that still (inspection of [TCV-Demo] `preview_image_dub_standard`). The freestyle preview shows the red lamp, empty caption well, and only Watch / Save Dub (inspection of `preview_image_dub_freestyle`).

Freestyle launch-video frames: video in the same grey frame, caption box below, red vertical lamp to the left of the video, Watch / Save Dub on the right, no clip counter, no Record button, no waveform (inspection of [TCV-Bsky-Launch]).

---

## 5. Mic scale, waveform, and matching

**What is drawn**

- Standard Dub Mode shows a waveform, not a simple LED volume bar (inspection of [TCV-Shot-Dub], [TCV-Bsky-Launch]).
- The original clip is a filled wave. In the store screenshot the original is magenta/pink; the player's overlay is cyan/white; a red vertical playhead marks time (inspection of [TCV-Shot-Dub]). Launch-video frames use the same magenta original + cyan/white overlay + red playhead (inspection). Color can vary with studio/custom colors: 0.5.0 notes that studio packs "use the specified colors for their recording light and waveform border" [TCV-0.5.0], which is documented for studios; Dub Mode's default cyan border is from screenshots.
- The game-show mode uses the same family of waveform UI, with a mic icon under it (inspection of [TCV-Shot-Show]). Dub Mode screenshots do **not** show that mic icon; they show the waveform only.
- Demo mic-test UI (settings) has Record, Hear Recording, Live Microphone, Mic Sync Offset, and a waveform with separate drawers for the voice clip (`Vclip`) and the player mic (`Plmic`) (demo inspection). That is the mic-test screen, not Dub Mode itself, but it shows the engine's matching display: clip wave vs mic wave.

**When it appears**

- Visible during standard Dub Mode clip preview and recording (inspection of [TCV-Bsky-Launch] frames).
- Hidden during Watch playback of the finished dub (inspection).
- Not shown on the Freestyle recording screen in the sources inspected.

**Score vs live meter**

- After the dub, results show scores and small waveform comparisons (inspection of [TCV-Bsky-Launch]).
- 0.5.3: clip scores as percentages [TCV-0.5.3].
- Game-show scoring compares max/average waveforms (https://yeahmaybe.itch.io/the-choicer-voicer/devlog/760575/small-update-tentative-linux-version). Dub Mode scoring is the same family of comparison; 0.5.3 says scoring "will be nice to you across the board now" [TCV-0.5.3]. The exact Dub Mode formula is not published.

**Unreleased waveform work:** on 2026-09-02 the developer posted an in-progress waveform controller: pre-load the clip, no live sampling of the clip, optional extra record time, mic-delay compensation; downside "can no longer sample pitch" [TCV-Bsky-Wave]. That is **not** in 0.5.3.

A player bug report describes "the meter at the bottom" of Dub Mode as the thing used "to match the audio" **[secondary]** ([TCV-QA] comments). That matches the waveform's purpose but is not a developer statement.

---

## 6. Timing, countdown, and when to speak

**Game-show countdown (documented):** 0.5.0 replaced "2-1-GO!" with "timing lights" that "beep three times, with the fourth beep being silent, and matching up with the moment the clip starts." Countdown length is customizable [TCV-0.5.0]. Demo settings text: Timing Lights "make a noise as they tick down, with the final light being silent because it lights up the moment recording actually starts"; "Countdown Time" is "How long the countdown takes before recording begins" (demo inspection). That settings copy is under game-show wording ("How the gameshow counts down").

**Dub Mode countdown:** official Dub Mode screenshots, preview images, and launch-video frames inspected for this note do **not** show timing lights. Whether Dub Mode uses the same lights is **unverified**.

**When recording starts:** the player presses **Record** (inspection). 0.5.2 added a delay after that press [TCV-0.5.2]. There is no official statement that recording auto-starts when the preview ends.

**Hearing the original first:** default hearing is supported by the mute-clip option and Hear clip again, as above. Auto-play on entering a clip is strongly suggested by launch-video inspection (Hear clip again disabled while the playhead runs) but is not written down.

**Clip Playback volume:** the volume page has "Clip Playback," tooltip "Voice clip volume during your recordings. If you don't want to hear the clip during recording, set this to 0," and helper text "Applies to the voice clip during your impressions" (demo inspection). That copy is about impressions in general. Dub Mode also has its own "Mute clip audio" toggle. Whether standard Dub Mode plays the original *during* the take, or only as a preview beforehand, is **not settled** by the sources. The 0.5.1 mute-clip bugfix only proves clip playback exists in Dub Mode [TCV-0.5.1].

**Freestyle timing:** captions appear before the clip (grey) and turn white when the clip starts; icons mark when clips are playing [TCV-0.5.1]. The player dubs live over the full video [TCV-0.5.0].

---

## 7. Local multiplayer turn order

- Store: "A simple local multiplayer version exists for up to four players"; "Player count 1 - 4"; most modes singleplayer [TCV-Itch], [TCV-Data].
- The 0.5.0 demo's **Group (2+ Players)** mode list includes **Dub Mode** under Minigames, with the "at your leisure" / re-record / hear-at-the-end blurb (demo inspection). **Freestyle is listed on the Solo mode screen, not on the Group screen** in that demo (inspection).
- **Turn order among 2–4 players in Dub Mode is not documented** on itch, Neocities, or the cited devlogs. Game-show multiplayer host lines such as "`<player>, get ready, it's your turn!`" appear in the demo's host-pack strings; those are game-show lines, not Dub Mode proof.
- Online multiplayer does not exist [TCV-Itch], [TCV-QA].

Treat "local Dub Mode exists as a group minigame in 0.5.0" as demo inspection. Treat current 0.5.3 group Dub Mode turn order as unverified without running the paid build.

---

## 8. Other Dub Mode options that change the loop

From the 0.5.0 demo Dub Mode options block (inspection of [TCV-Demo]) and the developer's 2025-10-02 post [TCV-Bsky-Hard]:

- **Dub clip sorting:** Standard (alphabetical by file name), By Character, Randomized. 0.5.1 added **Chronological** [TCV-0.5.1]. Demo 0.5.0 options only list the first three.
- **Mute backing track:** skip `_backing_track`; "Only the voice recordings will be heard."
- **Only first take:** disables redos.
- **Mute clip audio:** disables hearing the clips.
- **No captions:** hides captions if the pack has them.
- **Order by characters:** "In Dub Mode, sort by character tags, instead of alphabetically" (demo clip-selection settings).

0.5.1 also fixed character filtering when sort was random or by file [TCV-0.5.1].

---

## 9. Official sources that do **not** document the recording UI

Checked and silent or nearly silent on the line-by-line recording chrome:

- [TCV-Itch] store description
- [TCV-Site] home and `/v2/about`
- [TCV-DubPacks] (pack creation + retakes + hidden takes + final playback)
- [TCV-0.5.0] through [TCV-0.5.3] changelogs (features and fixes, not a UI walkthrough)
- [TCV-QA]
- Neocities `/v2/clips` (Twitch clip embeds of people playing; third-party footage)
- Official itch screenshots other than [TCV-Shot-Dub] (game show, customize, Twitch)

The itch page has **no trailer GIF**. First-party moving footage used here is the developer's Bluesky launch video [TCV-Bsky-Launch]. Third-party YouTube gameplay was not used.

The No Gameplay Demo documents mic-test waveform/Record/Hear Recording, Dub Mode option labels, and mode-select blurbs/previews. It does not document a playable Dub Mode session [TCV-Itch], demo pack inspection.

---

## 10. Not verified

- Whether each standard Dub Mode clip **auto-plays** the original on turn start, or only plays when Hear clip again is pressed.
- Whether **Record** / re-record **replays** the original line, or only starts a new take.
- Whether the original clip is audible **during** the take (guide vocal) or only as a preview beforehand.
- Whether **Hear clip again** works in the middle of a take, or only between takes.
- Whether Dub Mode uses **timing lights** or any countdown before Record.
- Exact Record-window length versus clip length, and whether recording auto-stops.
- Whether the player can **hear their own take** immediately after Stop Recording. Official text says recordings stay hidden until the dub is complete; live monitoring is a separate path.
- Local-multiplayer **turn order**, shared vs per-player mics, and whether Freestyle exists in group play in 0.5.3.
- Current 0.5.3 recording-scene layout beyond the store screenshot, changelogs (expand, character name, percent scores), and 0.5.0 launch footage. The paid build was not run.
- Waveform color mapping as a documented standard (magenta = original, cyan = player is inspection of default screenshots only).
- Dub Mode scoring formula.
- The September 2026 waveform overhaul; it is unreleased [TCV-Bsky-Wave].
- Keyboard shortcuts. A player requested Space to record and Backspace to hear again **[secondary]** ([TCV-0.5.3] comments); no official shortcut list was found.
- Anything on lookalike sites.

---

## 11. Implications for the owner's Mute Point description

Use standard Dub Mode, not Freestyle, if the target is line-by-line dubbing with retakes and a matching waveform.

Safe to treat as official:

- Clip-by-clip turns, unlimited retakes by default, takes hidden until the dub is complete, then playback over the video [TCV-DubPacks], [TCV-0.5.0].
- Hearing the original clips is the default; mute-clip is a difficulty option (demo inspection, [TCV-Bsky-Hard], [TCV-0.5.1]).
- Hear clip again is a distinct control from Record (inspection).
- Matching UI is a dual waveform with a playhead (inspection).

Do **not** treat as official without more evidence:

- A button labeled Redo.
- Redo "at any time."
- Redo never replaying the original clip.
- A dedicated mic volume scale separate from the waveform.
- "Hear first, then redo" as the first-take verb. The first take is Record, after whatever preview the game plays.
