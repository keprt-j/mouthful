# Mute Point: design plan (prototype)

Status: confirmed; prototype built. Terms are defined in `GLOSSARY.md`; major decisions are in `docs/adr/`.

## What it is

A free, browser-based dubbing party game for 2–8 friends, inspired by The Choicer Voicer's Dub Mode. One Host Screen (a TV, laptop, or stream) runs the game. Players join from a phone or computer with a Room Code, voice the characters in a muted Clip, and everyone watches the finished Dub together.

## Stack

- Next.js on Vercel.
- Supabase for Room state, real-time messages, and audio Takes.
- Browser MediaRecorder with Opus audio for Takes.
- No generative AI for voices, art, or music. Generative AI may help write code and translate. Non-generative tools are allowed.

## A Round

1. **Pick a Clip.** The Host picks from the Starter Set or loads a Room-only Clip. Players can suggest Clips, and there is a random option.
2. **Assign Roles.** Roles are assigned automatically. The Host can swap them, give one Player several Roles, or leave a Role unassigned so its original audio plays.
3. **Record.** The Host picks the Recording Mode; Together is the default. Recording is standard Dub Mode, clip by clip, not a live karaoke pass.
   - The original line plays first. Hear clip again replays it. Then the Player presses Record and voices the line against a matching waveform.
   - Redo restarts the Current Line's take and does not replay the original. Next moves on. Takes stay hidden until the Dub.
   - Done is available only once every line the Player voices has a Take.
   - The Host Screen shows only each Player's progress.
   - Players who finish early see a waiting screen with everyone's progress.
4. **Watch the Dub** on the Host Screen.
5. **Cheer.** During the Dub and for about 5 seconds after, each Player can Cheer one other Player. Cheers pop up on the Host Screen. Cheer counts last for the Room.

The Host can cancel a Dub at any time. There is no recording time limit.

## Rooms

- Players join with a display name and a Room Code. No accounts.
- The Host plays like everyone else and controls the Room from their own device. "Play on this device" lets the Host Screen's computer also be a Player.
- If any Player leaves, the Room closes. The Host can reopen it with a new Room Code.
- On joining, each Player does an automatic beep test to measure their microphone delay, with a manual slider to adjust it. The delay is saved with each Take.
- Finished Dubs can be replayed during the Room and downloaded as an MP4 from the Host Screen.

## Clips

- **Starter Set:** freely licensed Clips, such as Blender open movies.
- **Room-only Clips:** the Host loads a video file, up to 5 minutes. The Host's computer makes a temporary copy for Players' devices, deleted when the Room ends.
- **Clip editor (in the browser):**
  - Trim the video.
  - Import SRT or VTT subtitles, or mark lines by hand.
  - Name Roles and grab portraits from video frames.
  - Choose the backing audio: an uploaded music-only track, or mute the original under each line (the default).
  - Test-play the Clip.
  - No built-in voice removal.

## Later phases

1. Public Rooms: a Room list, quick play, and moderation (kick, ban, mute, report).
2. The Workshop, following The Choicer Voicer's player-supplied model. First features: search and filters, required language and age rating, upvotes, reports, and versions.
3. Streamer features: Twitch voting and viewer participation.
4. Interface translations.

## Prototype scope

Room Codes, the Starter Set, Room-only Clips with the Clip editor, both Recording Modes, the microphone delay test, Dub playback, Cheers, and MP4 download.
