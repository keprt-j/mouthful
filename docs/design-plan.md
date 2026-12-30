# Mouthful: design plan (prototype)

Status: confirmed; prototype built. Terms are defined in `GLOSSARY.md`; major decisions are in `docs/adr/`.

## What it is

A free, browser-based dubbing party game for 2–8 friends, inspired by The Choicer Voicer's Dub Mode. One Host Screen (a TV, laptop, or stream) runs the game. Players join from a phone or computer with a Room Code, voice the characters in a muted Clip, and everyone watches the finished Dub together.

## Stack

- Next.js and the Room server together on Railway (ADR 0007).
- Supabase for signing in, saved Scripts and Kept Dubs (ADR 0008). Rooms don't depend on it.
- Browser MediaRecorder with Opus audio for Takes.
- No generative AI for voices, art, or music. Generative AI may help write code and translate. Non-generative tools are allowed.

## Look

Film noir, after [synchronized.studio](https://synchronized.studio/). Chosen by the project owner; don't replace it without asking.

- Black ground, bone text, square corners. Every shade from black to bone shares one warm hue; only the lightness changes.
- A line means you can press it or type in it. Groups sit on a slightly lighter shade instead of inside a box.
- Highlights reach past the words. Button text never wraps. Focus always shows.
- High-contrast serif (Bodoni Moda) for the name and headings, condensed sans (Barlow Condensed) for everything else.
- "Mouthful" is one word: no dash, no symbol inside it. On the home page fine lines cut through its letters, and red and amber liquid (React Bits MetaBalls) moves behind them.
- People get an avatar cut from the same liquid, never an initial or an uploaded picture. An Account's avatar can take any two colors its owner picks.
- Video sits in a double-line frame. Stills are black and white.
- Colour belongs to voices: red for the original line and recording, amber for a Take. Role colours appear only as thin marks.
- Icons are Heroicons (solid).

## A Round

1. **Submit and begin a Clip.** Any Player can Make a Clip in the lobby or submit one from My Clips. Players can suggest Starter Set Clips. The Host begins one submitted Clip or a Starter Set Clip. There is a random Starter Set option.
2. **Assign Roles.** Roles are assigned automatically. Any Player can swap them, give one Player several Roles, or leave a Role unassigned so its original audio plays.
3. **Record.** Same loop as Choicer Voicer Dub Mode: one sample at a time, not the whole video. Together (default): each Player records their own Roles independently. In Turns: the Room walks the Clip in story order.
   - On clip N of M, the original sample plays once with audio. Then Record / Stop Recording. Record again is a retake; the original does not play again. Next moves on. Takes stay hidden until the Dub.
   - The full video plays only when every Player who has a Role is done. Save Dub is that finished video, not each line.
   - Done is available only once every line the Player voices has a Take.
   - The Host Screen shows only each Player's progress.
   - Players who finish early see a waiting screen with everyone's progress.
4. **Watch the Dub** on the Host Screen.
5. **Cheer.** During the Dub and for about 5 seconds after, each Player can Cheer one other Player. Cheers pop up on the Host Screen. Cheer counts last for the Room.

Any Player can cancel a Dub and return to waiting. The Host can close the Room. There is no recording time limit.

## Rooms

- Players join with a display name and a Room Code. An Account is optional and changes nothing inside a Room.
- The Host plays like everyone else and controls the Room from their own device. "Play on this device" lets the Host Screen's computer also be a Player.
- A Player can leave without ending the Room. Their Roles go back to the original audio. If the Host leaves, the next Player becomes the Host. The Room ends when the last Player leaves, the Host closes it, or the Host Screen stays gone.
- The Host can remove a Player. That does not close the Room. A removed Player cannot rejoin that Room from the same seat, or from the same address unless someone still in the Room shares that address.
- On joining, each Player does an automatic beep test to measure their microphone delay, with a manual slider to adjust it. The delay is saved with each Take.
- Finished Dubs can be replayed during the Room and downloaded as an MP4 from the Host Screen.

## Clips

- **Starter Set:** the Clips that ship with the game (Blender open-movie scenes) so a Room can play immediately.
- **One idea for Players:** a Clip is a video plus a Script. Everything is called a Clip, never a "preset". A label says where the video comes from: "YouTube" or "Video file".
- **YouTube Clips:** a Player pastes a link and everyone plays it in YouTube's player. Only the Script is saved, so the Clip is lost if the video is taken down. No original waveform, portraits, or Dub download.
- **Video file Clips:** made from a video the Player already has, up to 5 minutes. The edited video and Script are both saved, so once downloaded it always works.
- **My Clips:** the Player's own Clips in this browser, ready in every Room. They can be edited, downloaded and deleted. A YouTube Clip made in a Room is saved automatically. A Video file Clip has a "Keep a copy in My Clips" box, ticked by default.
- **Downloading:** a Video file Clip downloads as a normal video with its Script inside. A YouTube Clip downloads as its Script. "Choose a video" opens both.
- **Pasting a link again:** if My Clips already has a Clip from that video, offer Use it (in a Room), Edit it, or Start fresh.
- **In this Room:** Clips submitted to the Room. Several can wait; the Host begins one. The Room's copy is deleted when the Room ends.
- **When a YouTube video is gone:** say so on the Clip and refuse to submit it. The Script stays saved.
- **Shelf names:** Starter Set, My Clips, In this Room, and later Workshop. The same names on every screen.
- **Clip editor (in the browser):**
  - Load a video file, a downloaded Clip or a YouTube link.
  - Cut and trim the video on a timeline with a picture track, a sound track, and one lane of lines per Role. Cuts close the gap. Footage can be brought back by dragging an edge out.
  - YouTube Clips can only be trimmed at the ends. Skipping a middle part would mean seeking during playback, and YouTube's buffering would put voices out of sync.
  - The editor uses Tabler outline icons. Everywhere else uses Heroicons.
  - Import SRT or VTT subtitles, or mark lines by hand.
  - Name Roles and grab portraits from video frames (Video file Clips only).
  - Choose the backing audio: an uploaded music-only track, or mute the original under each line (the default). Video file Clips only for the music track.
  - Test-play the Clip.
  - No built-in voice removal.

## Later phases

1. Public Rooms: a Room list, quick play, and moderation (kick, ban, mute, report).
2. Accounts: Scripts on every device and Kept Dubs (ADR 0008).
3. Packs and the Workshop, for people with an Account. Players press Add to My Clips. YouTube Clips are ready to play, because only the Script is stored. Video file Clips show their size and download from wherever their maker keeps them. First features: search and filters, a required language and age rating, upvotes, reports, versions, and a check that YouTube videos still play.
3. Streamer features: Twitch voting and viewer participation.
4. Interface translations.

## Prototype scope

Room Codes, the Starter Set, YouTube and Video file Clips, My Clips with editing and downloads, Room-stored video files, Together and In Turns recording, the microphone delay test, Dub playback, Cheers, and MP4 download of the Dub (Video file Clips).
