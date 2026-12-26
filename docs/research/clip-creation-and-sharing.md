# Research: how The Choicer Voicer and Dub Night Live create and share clips

Researched 2026-12-26. This report goes deeper than [dub-night-live-and-choicer-voicer.md](./dub-night-live-and-choicer-voicer.md), covering only the clip pipeline: how clips are made, what they are on disk, how they're shared, moderated and reported, and what players complain about. The last section turns the findings into a design for Off Script.

Every claim cites a URL. Sources marked **[secondary]** are community content (GameBanana, Steam reviews, non-developer forum posts). Everything else comes from the developer, the platform operator, or the project's own files. Some facts were recovered by **inspecting shipped files**: community packs downloaded from GameBanana, and Dub Night Live's public browser demo bundle and its clip manifests. Those are labelled as inspection, with the exact file URL.

Only `yeahmaybe.itch.io` and `thechoicervoicer.neocities.org` are treated as official for The Choicer Voicer. Lookalike domains were not used.

### Corrections to the earlier report

This research settles several things the earlier report left open:

| Earlier report said | What the primary sources now show |
|---|---|
| Dub Night Live's engine is unknown | It uses **Electron, Chromium and FFmpeg** (Dub Night Live EULA §7, https://store.steampowered.com/eula/5099290_eula_0) |
| The AUTO SPLIT models are unnamed | **HTDemucs** (voice separation) and **faster-whisper-medium** (transcription). The developer named both in a Steam forum reply: https://steamcommunity.com/app/5099290/discussions/0/613216544763207451/ |
| The clip length limit is either 2:30 or 3:30 | **3:30 now.** The developer says so (https://steamcommunity.com/app/5099290/discussions/0/613216824213984749/), the Workshop has an "Under 210s" tag, and the demo validator caps length at 210 s. The Steam page still says 2:30 (https://store.steampowered.com/api/appdetails?appids=5099290) |
| "Over 1,000" Workshop clips | **24,762 items** on the Workshop on 2026-12-26 (https://steamcommunity.com/app/5099290/workshop/) |
| Dub Night Live has no copyright or moderation policy | The EULA has a full user-content, copyright notice and repeat-infringer policy (§4–§5) |
| Dubster Games' identity is unknown | The EULA names the developer as Enes Kaplan, an individual developer based in Türkiye (§1) |

---

## 1. The Choicer Voicer (TCV)

### 1.1 Sources

- **[TCV-Itch]** https://yeahmaybe.itch.io/the-choicer-voicer
- **[TCV-Guides]** content guide index https://thechoicervoicer.neocities.org/v2/content_guide, the dub pack guide https://thechoicervoicer.neocities.org/v2/content_guide/dub_packs, and the voice pack guide https://thechoicervoicer.neocities.org/v2/content_guide/voice_packs
- **[TCV-0.4.14]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/841151/version-0414-released
- **[TCV-0.5.0]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1453484/version-050-released
- **[TCV-0.5.1]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1491845/version-051-released
- **[TCV-QA]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1616098/answering-recent-questions
- **[TCV-0.5.2]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1637108/version-052-released-and-i-forgot-to-post-that-sooner
- **[TCV-0.5.3]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1637728/version-053-released-dub-preservation-update
- **[GB]** GameBanana's TCV section https://gamebanana.com/games/20674 **[secondary]**. Counts come from its public API, https://gamebanana.com/apiv11/Game/20674/ProfilePage.

### 1.2 Clip creation workflow (dub packs)

TCV has no video importer. A dub pack is a folder the creator builds with outside tools, plus an in-game metadata editor. These are the official steps, from [TCV-Guides] dub_packs:

1. **Get the video.**
2. **Extract its audio**, because the per-line samples are cut from it.
3. **Remove the voices (optional).** "Programs and websites exist that can assist." If you separate the voices, save the rest (music and noise) in the pack as `_backing_track`, and it plays under the players' recordings. The game does no separation itself. The store page says "No generative AI was used" [TCV-Itch].
4. **Cut one audio file per line** in an editor; the guide uses Audacity.
   - Keep samples **under about 6 seconds**, "cut them at intuitive spots", and make them loud.
   - Put numbers at the start of filenames to fix the order. The guide's own examples are Mario quotes: `01_NiceOfThePrincess`, `02_LotsaSpaghetti`, `03_LuigiLook`.
   - Voice-pack audio can be WAV, MP3 or OGG and must be under 60 s. Loud is better because "the scoring algorithm struggles with small waveforms" [TCV-Guides] voice_packs.
5. **Record each line's start time by hand.** The guide sets Audacity's "Audio Position" to milliseconds and writes the time into the filename, e.g. `07_MyClip_44-048` for 44.048 s.
   - Version 0.5.1 added the **"F3 trick"**: pressing F3 in the editor reads a trailing number in the filename as the timestamp. The developer "added this for my own sake" [TCV-0.5.1].
   - Version 0.5.3 extended it to `mm.ss.iiii` [TCV-0.5.3].
6. **Add metadata in-game** under Extras → "Edit Voice Packs & Clip Metadata" [TCV-Guides] dub_packs:
   - Per sample: one or more timestamps in seconds ("for each time the sample plays"), a caption, an image, tags, and **"dub character" tags**.
   - Players can filter which characters they dub. Unselected characters play their original audio.
   - A sample can be marked **"dub only"** so it never appears in the game show.
   - Per pack [TCV-Guides] voice_packs: icon, subtitle, display name (defaults to the folder name), author names (searchable with `author:` [TCV-0.5.0]), and a description or readme. Version 0.5.1 added a choice of which tags and dub characters start out selected [TCV-0.5.1].
7. **Convert the video to OGV** and name it `dub_video`. "The dub pack will fail to load if it cannot find an OGV file named dub_video." OGV is required because "Godot Engine only supports OGV" [TCV-Guides] dub_packs.
8. **Put the folder in `packs_voice`**, which can be opened from the main menu [TCV-Guides] dub_packs.
   - The developer gives the data root as `AppData/Roaming/YeahMaybe/ChoicerVoicer/game/` (https://itch.io/t/6757148/any-way-to-change-the-game-folder, developer reply).
   - Nested folders automatically become tags [TCV-0.5.0].

What TCV doesn't have:

- **Roles:** only free-text character tags on each line. There are no per-character portraits or colors; images are set per line. (Colors exist for *contestant* packs, which are the player avatars: https://thechoicervoicer.neocities.org/v2/content_guide/contestant_packs.)
- **Language, age rating or category fields:** none are mentioned in any guide or devlog I read.
- **Subtitle import:** none. Captions are typed per sample. There is a separate subtitle editor for voice packs [TCV-0.4.14].
- **Length limit for a dub video:** none stated. Since 0.5.3 the pack picker shows the clip count, how long each character's clips are, and the longest clip, "considering how some pack creators will put entire novels in one clip" [TCV-0.5.3].
- **Test play:** no separate mode. You test by playing the pack.

### 1.3 Data format on disk (found by inspecting community packs)

The guides don't name the metadata files. I downloaded five popular Dub Mode packs from GameBanana **[secondary for the content; the file format is whatever the game's editor writes]**:

- https://gamebanana.com/mods/696122
- https://gamebanana.com/mods/696743
- https://gamebanana.com/mods/698134
- https://gamebanana.com/mods/696631
- https://gamebanana.com/mods/659152

The layout is one flat folder:

```
Backrooms - Dinner Scene/
  _pack_info.ini          # pack metadata
  _icon.png               # pack icon (name is referenced from _pack_info.ini)
  _backing_track.wav      # optional, music and effects without voices
  dub_video.ogv           # required: Theora video + Vorbis audio
  01_clarkfatass.wav      # one audio sample per line (wav/ogg/mp3, mixed in one pack is fine)
  01_clarkfatass.ini      # sidecar metadata, same basename as the sample
  1.png                   # per-line image referenced by the sidecar
  ...
```

The files are Godot `ConfigFile` INI with a `[data]` section. A per-line sidecar looks like this (from gamebanana.com/mods/696122):

```ini
[data]

caption="I said someone has to get off her fat ass and work around here."
image="1.png"
dub_timestamps=[0.55]
dub_characters=["Clark"]
```

And a pack file (from gamebanana.com/mods/698134):

```ini
[data]

title="Woody and Buzz Argue"
icon="ts.png"
authors=["Sticks456546"]
readme="The woody and buzz argue from toy story"
preselected_dub_characters=["Woody","Buzz"]
```

Keys seen across the five packs:

- **Per line:** `caption`, `image`, `dub_timestamps` (array of seconds; each value is when the line starts), `dub_characters` (array).
- **Per pack:** `title`, `subtitle`, `icon`, `authors`, `readme`, `preselected_dub_characters`.
- **Never seen in the sample:** tag and dub-only keys, so their names are unverified.

There is **no end time per line**. Each line's length is simply the length of its audio file. The whole clip is defined by the video plus start offsets.

The media varied a lot:

- Video from 480×360 to 1920×1080 Theora, 39–75 s long, 2–11 MB as OGV (measured with `ffprobe`).
- GameBanana zip sizes for the top 14 Dub Mode packs ranged from **4.3 MB to 474 MB** (GameBanana API `apiv11/Mod/{id}/ProfilePage`).

Signs of a hand-built format:

- One pack stored its sidecars as `.txt` instead of `.ini` (mods/698134).
- One pack had an orphan sidecar (`15_maryblame_39-011.ini`) with no matching audio.
- Pack files referenced `icon="Icon.png"` while the file on disk was `_icon.png` (mods/696122).

### 1.4 Sharing and discovery

- **The game has no sharing of its own.** The store page tells players to "Make content packs for you and your friends, or download them from online" [TCV-Itch]. Packs are local files, and the game ships with "very little content" [TCV-Itch].
- **GameBanana** is the de facto hub **[secondary]**. It is not linked from any official page I read.
  - On 2026-12-26 it listed **9,575 TCV mods**, of which **9,205 are in "Dub Mode"**, with 4,217 section subscribers [GB].
  - The section asks that "submissions require in-game screenshots" [GB].
  - Discovery happens through GameBanana's own sorting (most downloaded and similar). The most-downloaded dub packs had 16k–38k views (GameBanana API `apiv11/Mod/Index?_aFilters[Generic_Game]=20674&_sSort=Generic_MostDownloaded`).
- **Inside the game:** searching by pack name, an `author:` search, tag filters, and dub-character filters [TCV-0.5.0], [TCV-Guides].
- **No updates, versioning, ratings, playlists, or language/age filtering.** A pack is whatever zip you downloaded.

### 1.5 Moderation and copyright

- **The official pages say nothing about copyright.** I checked the itch page, all eight content guides, and eight devlogs for "copyright", "fair use", "license", "permission", "DMCA" and "takedown", and found nothing [TCV-Itch], [TCV-Guides], devlogs above.
- **Copyrighted source material is assumed.** The official guide's example filenames are Mario quotes [TCV-Guides] dub_packs. The most-downloaded community packs are scenes from Shrek, Toy Story, Star Wars, SpongeBob, Twilight and Family Guy [GB] **[secondary]**.
  - GameBanana uploaders still pick licenses for their packs. For example, the top "Backrooms - Dinner Scene" pack is marked CC BY-NC-ND 4.0 (https://gamebanana.com/mods/696122) **[secondary]**.
- **No moderation tools.** Packs are local folders, so there's nothing to report or take down inside the game. Any moderation happens on GameBanana.
- **Age ratings:** none. The developer's own clips page warns "some clips contain swearing, suggestive themes, or are VERY LOUD" (https://thechoicervoicer.neocities.org/v2/clips).

### 1.6 Finished dubs

- Dubs are saved as **audio plus metadata, not video**. Replays rebuild the dub from the pack's timing data [TCV-0.5.0].
- **No MP4 export.** A player asked for one, and the developer replied: "Due to game engine limitations, it can't create a new video with the dub audio replacing it" ([TCV-0.5.1] comments, developer reply).
- Version 0.5.2 added **Dub Cinema**, which replays saved dubs with judge and contestant packs as an audience [TCV-0.5.2].
- Version 0.5.3 added **dub preservation**: "Every clip and its data is saved in-between turns in a temp folder" so a crash doesn't lose work [TCV-0.5.3].
- **No community feed.** Sharing is streaming or screen recording; the official clips page embeds Twitch clips (https://thechoicervoicer.neocities.org/v2/clips).

### 1.7 Pain points in the clip pipeline

| Pain point | Source |
|---|---|
| Only OGV works, so every creator has to convert their video | [TCV-Guides] dub_packs |
| Per-line audio export and hand-typed timestamps. The developer built the F3 filename trick to save himself the work | [TCV-Guides], [TCV-0.5.1], [TCV-0.5.3] |
| Packs with very long lines ("entire novels in one clip") | [TCV-0.5.3] |
| Large packs take seconds to load because clips are preloaded | [TCV-0.5.0] |
| No video export of a finished dub | [TCV-0.5.1] comments, developer reply |
| Crashes mid-dub lost work until 0.5.3 | [TCV-0.5.3]; player thread https://itch.io/t/7410666/game-crashes-on-dub-mode-when-doing-longer-clips **[secondary]** |
| Downloaded dub packs sometimes show in game-show mode but not in Dub Mode | https://itch.io/t/7530051/whats-happening-with-the-dub-files **[secondary]** |
| Data folder is fixed on the system drive. The developer said "I could look into adding an option" | https://itch.io/t/6757148/any-way-to-change-the-game-folder |
| A player asked for a tool to process a raw video automatically, and for sharing and ranking dubs per scene | comment on https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1878984/update-on-radio-silence **[secondary]** |

---

## 2. Dub Night Live (DNL)

### 2.1 Sources

- **[DNL-Site]** https://dubnightlive.com (its robots.txt content signal is `ai-train=no, use=reference`; it was read for reference only)
- **[DNL-API]** https://store.steampowered.com/api/appdetails?appids=5099290 (the store description and system requirements)
- **[DNL-EULA]** https://store.steampowered.com/eula/5099290_eula_0 (last updated 2026-12-22)
- **[DNL-Hub]** "The New Hub Update" (2026-11-28) https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1850460852994791
- **[DNL-Party]** "Find a Party Update" (2026-11-22) https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849827110438668. These are the only two announcements the Steam news API returns (https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=5099290&count=100&maxlength=0).
- **[DNL-WS]** Workshop home https://steamcommunity.com/app/5099290/workshop/ and browse https://steamcommunity.com/workshop/browse/?appid=5099290
- **[DNL-WS-API]** Steam `ISteamRemoteStorage/GetPublishedFileDetails/v1` (https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/), queried for **206 items** taken from the Workshop's most-popular, top-rated (pages 1–3), newest and playlist listings on 2026-12-26.
- **[DNL-Demo]** The public browser demo https://dubnightlive.com/demo/, its bundle https://dubnightlive.com/demo/assets/index-Cp3n_1OT.js, and its clip manifests at `https://dubnightlive.com/demo-r/20261209-161824/clips/<name>/clip.json` (index: https://dubnightlive.com/demo-r/20261209-161824/clips/index.json).
- **[DNL-Known]** The pinned "Known issues and fixes" thread, posted by the `dubnightlive` account with Steam's **[developer]** tag: https://steamcommunity.com/app/5099290/discussions/0/567053482373457734/. Developer replies in other threads are treated as primary and cited by URL.

### 2.2 Clip creation workflow (the CLIP EDITOR)

The editor is built into the game under the **MAKE** tab [DNL-Hub]. Clips on the Workshop end with the line "Made with Dub Night Live - The Cutting Room." (175 of the 206 sampled items [DNL-WS-API]). "The Cutting Room" is probably the editor's in-game name; that's an inference.

1. **Import a video.**
   - "Drop in a video up to 3:30 long" [DNL-Site].
   - The Steam page still says 2:30 [DNL-API]. The developer confirmed 3:30 "for now, because everyone in a party has to download it and record it", and suggested splitting longer scenes into a PLAYLIST (https://steamcommunity.com/app/5099290/discussions/0/613216824213984749/).
   - The demo's validator caps `duration_ms` at 210,000, and the Workshop length tags go up to "Under 210s" [DNL-Demo], [DNL-WS-API].
   - Accepted *input* formats aren't documented. The game bundles FFmpeg [DNL-EULA] §7, and the demo's editor interface has `createFromVideo` / `onConvertProgress` [DNL-Demo], which suggests it converts on import. The *output* video must be `.webm` or `.mp4` [DNL-Demo].
2. **Trim.**
   - TRIM "shortens a project in the middle of editing. Type exact times, see which lines the cut removes, and UNDO within 10 seconds" [DNL-Hub].
   - The demo's editor interface also has `filmstrip`, `finalizeTrim`, `retrim`, `retrimUndo` and `retrimCommit` [DNL-Demo].
3. **Remove the voices.** There are four paths.
   - **AUTO SPLIT** is an optional local install. "The voices come off the soundtrack while the music and the explosions stay" [DNL-Site].
     - The first install downloads a third-party engine of "approximately 2.5 GB" from GitHub and PyPI, then models from Hugging Face [DNL-EULA] §7.
     - The developer lists what ends up on disk: `split-engine` (~1 GB), `models`, `models--Systran--faster-whisper-medium` (~1.5 GB), `models--adefossez--HTDemucs`, and a torch checkpoint `955717e8-8726e21a.th` (https://steamcommunity.com/app/5099290/discussions/0/613216544763207451/).
     - It "runs much quicker on an NVIDIA GPU" [DNL-API].
     - The demo reports the engine status as `"no-python"`, which suggests a Python runtime [DNL-Demo].
   - **Upload your own stem** (`uploadStem` / `clearStem` in the editor interface [DNL-Demo]). I infer this lets a maker supply their own backing track; the UI wording isn't documented.
   - **Keep the original audio.** The editor has `keepOriginal` [DNL-Demo], manifests have an `original_audio: true` flag, and the Workshop has an "Original Audio" tag [DNL-Demo], [DNL-WS-API].
   - **No backing track at all.** Then playback mutes the original under each line: "Some clips have no separate background track, so the game has to mute the original sound under each line, and the music goes with it. Clips whose maker split the voices keep the music" (developer, https://steamcommunity.com/app/5099290/discussions/0/613216544763174536/).
     - The demo's code for this (my reading of minified code, not verified) looks for voice energy up to 600 ms around each line, pads 150 ms, ramps over 120 ms, and uses a per-line `under` level [DNL-Demo].
4. **Make the lines.**
   - AUTO SPLIT turns speech into "draft lines" and tags laughter and applause [DNL-Site]. The EULA calls these "subtitle transcription and sound naming" [DNL-EULA] §6.3.
   - Alternatively, "SRT, VTT and ASS subtitles import as lines" [DNL-Site].
   - Lines are adjusted on a timeline [DNL-API]. A double click on the timeline only moves the playhead [DNL-Hub].
   - In the schema, a line can be `dialogue` or `sfx` [DNL-Demo].
5. **Cast the characters.** "Add up to 8 characters with portraits grabbed straight from a frame" [DNL-API]. Each character has a name, a color and a portrait [DNL-Demo]. The demo's validator allows up to 16 characters, so the 8 limit is probably enforced in the UI or the party.
6. **Add effects.** Up to 6 stacked effects per line, chosen from 17 [DNL-Site], [DNL-Hub]. Each is stored as `{tool, params}` with parameters from 0 to 1 [DNL-Demo]. PREVIEW ALL plays every line with its effects [DNL-Party].
7. **Add translations.** "One CSV with a ready-made AI prompt adds more languages" [DNL-Site].
   - Manifests keep `translations` as one string array per language, aligned with `lines` by index [DNL-Demo].
   - Translations can also be published separately as "translation packs" [DNL-EULA] §6.5. The demo's interface has `clipTr.share/unshare/report` [DNL-Demo].
8. **Set the metadata.** From the Workshop tags [DNL-WS] and the manifest schema [DNL-Demo]:
   - title, description, language, age rating (All Ages / 16+ / 18+), category (16 curated values), custom tags, a credits line, and an optional "Anonymous Maker" tag.
   - Length bucket, cast size and role count also appear as tags. These look computed, but that's unverified.
9. **Test play.** "Perform your clip on the real stage before you publish" [DNL-Site].
10. **Publish, update or remove.**
    - Publishing goes to the Steam Workshop [DNL-API]. 79 of the 206 sampled items had been updated after creation [DNL-WS-API], and item pages show change notes (e.g. https://steamcommunity.com/sharedfiles/filedetails/?id=3861111701).
    - REMOVE FROM WORKSHOP unpublishes a clip [DNL-Hub].
    - The editor also has DELETE FROM LIBRARY with a 10-second undo, and projects can be renamed and duplicated [DNL-Hub], [DNL-Demo].

### 2.3 Data format (from the demo's manifests and validator)

The demo loads a folder per clip containing a `clip.json`. Its loader validates `format_version: 1` [DNL-Demo]. This describes the **demo's** loader; the full game may differ.

**Top level**

| Field | Rule in the demo validator |
|---|---|
| `format_version` | must be `1` |
| `title` | 1–120 characters |
| `description` | optional, up to 500 characters |
| `language` | `xx` or `xx-YY` |
| `age_rating` | `"all"`, `"16+"` or `"18+"` |
| `video` | safe relative path, `.webm` or `.mp4` |
| `backing_audio` | **required**, `.ogg`, `.opus` or `.wav` |
| `room_audio` | optional, same formats (purpose not documented) |
| `original_audio` | optional, `true` |
| `duration_ms` | up to 210,000 |
| `thumbnail_ms` | optional |
| `tags` | up to 5, from a curated list of 16 category slugs |
| `custom_tags` | up to 5, matching `[a-z0-9-]{2,20}` |
| `sfx` | array of `{file (.wav/.ogg), at_ms}` |
| `translations` | `{lang: string[]}`, one string per line |
| `credits` | `{author}`; present in the demo data but not checked by the validator |

**Characters:** 1–16 entries of `{id [\w-]{1,32}, name (1–60 characters), color #rrggbb?, portrait .png/.jpg?}`.

**Lines:** 1–200 entries of `{start_ms, end_ms (start < end), character (must be a known character id), text (1–500 characters), kind "dialogue"|"sfx"?, fx[≤6]?, fade_in_ms?, fade_out_ms?}`. The demo data also has `original_text`.

**File paths** must be relative, with no `..`, backslash, or drive letter.

A real demo manifest (https://dubnightlive.com/demo-r/20261209-161824/clips/popeye-who-are-you/clip.json), with the lines shortened:

```json
{
  "format_version": 1,
  "title": "Popeye the Sailor Meets Sindbad the Sailor - Who Are You?",
  "language": "en",
  "age_rating": "all",
  "video": "clip.webm",
  "backing_audio": "backing.ogg",
  "room_audio": "room.ogg",
  "duration_ms": 16580,
  "characters": [
    { "id": "c1", "name": "Popeye", "color": "#ffd76a", "portrait": "portraits/p-1787128607508.png" },
    { "id": "c2-3g1", "name": "Sindband", "color": "#ff4fa3", "portrait": "portraits/p-1787128617527.png" }
  ],
  "tags": ["cartoons"],
  "custom_tags": ["old", "sindband", "popeye", "sailor"],
  "credits": { "author": "Library of Congress - Popeye the Sailor Meets Sindbad the Sailor [1936]" },
  "lines": [
    { "start_ms": 1119, "end_ms": 2990, "character": "c1", "text": "Hey, I want me girl" },
    { "start_ms": 3154, "end_ms": 4120, "character": "c2-3g1", "text": "Oh yeah?" }
  ]
}
```

**Media sizes**, measured with `ffprobe` on the demo files:

- The 17.8 s "Sprite Fright" clip is a 960×402 VP9/Opus WebM of about 1.0 MB (~460 kb/s), with a 112 kb/s Vorbis `backing.ogg` of about 250 KB.
- The three demo clips are 12–18 s long, with 1.0–1.8 MB of video each.

**Workshop items** are binary blobs; Steam doesn't expose file names. In the 206-item sample, clip sizes had a **median of 14.9 MB and a maximum of 137 MB**, and playlists are about 0 MB because they're just references [DNL-WS-API]. The store page warns "Community clips you subscribe to need extra disk space" and recommends 20 GB [DNL-API].

**Workshop item descriptions** follow a template: the title, an optional `Credits: …` line (78 of 206 items), then "Made with Dub Night Live…" [DNL-WS-API].

**The demo clips are all freely licensed or public domain.** They come from Blender open movies and Fleischer Popeye cartoons, e.g. `"credits": {"author": "Sprite Fright by Blender Studio, CC BY 4.0, studio.blender.org. Audio and picture edited for dubbing."}` [DNL-Demo]. The store's legal notice uses the same attribution style for screenshots and trailers [DNL-API].

### 2.4 Sharing and discovery

- **Workshop filters** [DNL-WS], with counts on 2026-12-26:
  - **Category:** TV SHOWS, MOVIES, CARTOONS, ANIME, YOUTUBERS, INFLUENCERS, MEMES, GAMING, MUSIC, SPORTS, NEWS, ADS & TRAILERS, EDUCATION, CLASSICS, FOLEY, OTHER.
  - **Length:** Under 30s / 60s / 90s / 150s.
  - **Cast Size:** Solo Cast / Big Cast.
  - **Age Rating:** All Ages 17,827, 16+ 5,713, 18+ 1,218.
  - **Language:** 30 codes, led by EN 10,775, KO 6,238, JA 1,880 and ZH-TW 1,799.
  - **Type:** Clip 24,247, Playlist 512.
  - **Playlist Size and Playlist Runtime.**
- **Tags that appear on items but not in the filter list:** "Under 210s", "N Roles", "Lines XX" (for translations), "Male Voices" / "Female Voices", "VOICE LINES", "Original Audio", "Anonymous Maker", and free-form creator tags [DNL-WS-API]. It's unclear what "Solo Cast" means: an item can carry both "Solo Cast" and "2 Roles" (https://steamcommunity.com/sharedfiles/filedetails/?id=3861111701).
- **Workshop sorts:** Most Popular (time windows), Most Subscribed, Last Updated, New, and Best rated in the past three months [DNL-WS].
- **In-game browsing:**
  - "Start from this week's top 10, filter by category, language, number of roles, length or age rating, and DOWNLOAD with one click. Build PLAYLISTS … keep your favorites and vote on what you play" [DNL-Site].
  - The CLIPS tab has the Workshop, MY LIBRARY, FAVORITES and PLAYLISTS shelves. Filters accept several picks at once [DNL-Hub].
  - Guests can REQUEST a clip or playlist [DNL-Hub].
- **In a party**, a picked clip downloads for everyone, seats show progress, and the game waits until everyone has it [DNL-Hub].
- **Updates:** standard Workshop item updates with change notes. Removing an item "will not affect the rights of any Subscriber who has already obtained access to a copy" (Steam Subscriber Agreement §6.B, https://store.steampowered.com/subscriber_agreement/).

### 2.5 Moderation and copyright

**The DNL EULA** [DNL-EULA]:

- **§4.1:** by publishing, you declare you own the rights, have permission, or fall under a legal exception. "Uploading someone else's copyrighted video, audio or artwork without such a basis is a violation of this agreement."
- **§4.2** prohibits content that infringes intellectual-property or personality rights, sexualizes minors, contains threats, doxxing or harassment, or "is deliberately mislabeled (for example adult content without the 18+ tag). Content rated 16+ or 18+ must carry the matching age tag."
- **§4.3:** "Mods are data only … never executes code from them."
- **§4.5:** the developer may remove, hide or block any content and "is not obliged to pre-screen content".
- **§5 (copyright notices):** send notices to dubnightlive@gmail.com with five elements (the work, the infringing item, contact details, a good-faith statement, and an accuracy/authority statement), or use Valve's own process. Valid notices lead to removal or blocking. "Players who repeatedly infringe will have their content blocked from appearing in the Game."
- **§6.5–6.6:** reports of dubs and packs go to the developer's server with a reason and an optional note. Reporting a dub "because it uses your voice" also sends your Steam ID "so that the claim can be checked". For review, the developer "may use an automated speech-to-text service to read what is said in it".
- **§8:** "The Game is intended for players aged 16 and over … the Developer cannot guarantee that every item is labeled correctly."

**Other DNL sources:**

- The Steam legal notice says "Community content is created by players. Copyright concerns: dubnightlive@gmail.com" [DNL-API].
- A developer reply says a dub published by someone else from your party "can only be removed by that player; you can use REPORT on it" [DNL-Known].

**What Steam provides:**

- The Workshop host gets a license to distribute, and the uploader warrants they have "sufficient rights in all User Generated Content" and that a Workshop contribution "was originally created by you". Valve "reserves the right, but not the obligation, to restrict or remove Workshop Contributions for any reason" (Steam Subscriber Agreement §6.A, §6.B and §6.D, https://store.steampowered.com/subscriber_agreement/).
- Steam's conduct rules forbid "uploading materials that you do not own the rights to; using another's trademark or copyrighted material" (https://store.steampowered.com/online_conduct/).
- Rights holders file DMCA notices with Valve's copyright agent through https://steamcommunity.com/dmca/create/, which warns that complaint details "may be provided to the person that posted the allegedly infringing content".

**In practice:** the Workshop's biggest categories are MEMES, ANIME, TV SHOWS, FOLEY, MUSIC and MOVIES [DNL-WS]. Item credits commonly point at commercial sources, e.g. "Credits: 썬더일레븐 GO 갤럭시 30화" (an episode of an anime TV series; https://steamcommunity.com/sharedfiles/filedetails/?id=3853846998). Most of the catalogue is clearly excerpts of copyrighted shows and films, published under the uploader's warranty and handled by notice and takedown.

### 2.6 Finished dubs

- **MY DUBS** keeps every finished dub [DNL-Site].
- **DOWNLOAD & SHARE** exports an MP4 "with the speakers' faces on the frame or clean" [DNL-Site].
- **PUBLISH** sends a dub to **COMMUNITY** [DNL-Hub]:
  - "The publish sheet fills itself in: a title made from who voiced it (roll the dice for another) and the language you spoke."
  - Unpublished dubs wait under READY TO PUBLISH.
  - "Every clip shows the dubs people made of it, and you get a heads up when someone dubs a clip you made."
- **Dub of the Week** is on HOME [DNL-Hub]. Players can like dubs [DNL-API], and comments are stored on the developer's server [DNL-EULA] §6.5.
- **Where dubs are hosted:**
  - They're published to the Workshop [DNL-EULA] §6.1, but "Published dubs are kept by the game itself, so they do not show in your Steam Workshop items" [DNL-Known].
  - Listing works through the developer's server, which gets "the Workshop item's id, title and language and the Steam ids of its publisher and its credited performers" [DNL-EULA] §6.5.
  - Removal is EDIT TITLE / UNPUBLISH in MY DUBS or COMMUNITY [DNL-Known].

### 2.7 Pain points in the clip pipeline

| Pain point | Source |
|---|---|
| The AUTO SPLIT install is large (~2.5 GB) and can stall at the last step | [DNL-EULA] §7; https://steamcommunity.com/app/5099290/discussions/0/613216544763232881/ (developer reply) |
| Removing the separation engine means deleting folders by hand (a settings button is planned) | https://steamcommunity.com/app/5099290/discussions/0/613216544763207451/ |
| Clips without a backing track lose the music under every line during replay | https://steamcommunity.com/app/5099290/discussions/0/613216544763174536/ |
| Requests for longer clips: 4+ minutes, or 5–6 minutes. The developer keeps 3:30 because of download and recording cost | https://steamcommunity.com/app/5099290/discussions/0/613216824213984749/; review https://steamcommunity.com/id/wolfgauge/recommended/5099290/ **[secondary]** |
| Clips tagged with the wrong language: "a lot of the clips uploaded are wrongly sorted" (565 found it helpful); the English filter "still shows majority korean or japanese" | https://steamcommunity.com/id/Raiuonsteam/recommended/5099290/ and https://steamcommunity.com/profiles/76561198154420666/recommended/5099290/ **[secondary]** |
| Workshop downloads fail ("No workshop depot defined") after a Steam client update | [DNL-Known] |
| Clips and dubs fill the system drive. A DUBS FOLDER setting is in progress | [DNL-Known] (developer reply in Korean) |
| Disk usage: subscribed clips "need extra disk space"; 20 GB recommended | [DNL-API] |
| Backlash against AI use. A player found a stray AI-assistant note pasted into the EULA, which the developer removed | https://steamcommunity.com/app/5099290/discussions/0/613216544763170508/ (original post **[secondary]**, developer reply) |
| Requests to scrub the timeline while watching | https://steamcommunity.com/id/TheForgotthen/recommended/5099290/ **[secondary]** |

---

## 3. Side by side

| | The Choicer Voicer | Dub Night Live |
|---|---|---|
| Clip unit | A folder: OGV video + one audio file per line + INI sidecars | `clip.json` + WebM/MP4 video + backing audio + portraits |
| Line timing | Start time only (seconds); length comes from the sample file | `start_ms` and `end_ms` |
| Making lines | Cut audio by hand, type timestamps (F3 filename trick) | Draft lines from speech, or SRT/VTT/ASS import, then a timeline |
| Voice removal | External tools, optional `_backing_track` | Optional local HTDemucs, your own stem, keep original, or duck the original under lines |
| Roles | Free-text `dub_characters` per line | Up to 8 characters with name, color and a portrait taken from a frame |
| Metadata | Title, subtitle, icon, authors, readme, tags, captions | Title, description, language, age rating, 16 categories, custom tags, credits, translations |
| Length cap | None (samples < 60 s) | 3:30 |
| Sharing | None in-game; GameBanana (~9,200 dub packs) | Steam Workshop (24,762 items), playlists, favorites, votes, weekly top 10 |
| Copyright policy | None stated | EULA warranty, notice address, repeat-infringer blocking, plus Steam's DMCA process |
| Dub output | Rebuilt in-game only, no export | MP4 export, COMMUNITY feed, Dub of the Week |

---

## 4. Implications for Off Script

Off Script's terms come from [GLOSSARY.md](../../GLOSSARY.md): Clip, Role, Take, Dub, Room, Host Screen, Starter Set, Workshop. The constraints come from ADR 0001 (browser plus phones) and ADR 0002 (no generative AI for voices, art or music; non-generative local tools are allowed).

### 4.1 Lessons worth copying, and mistakes to avoid

1. **Use one JSON manifest with millisecond start and end times**, as DNL does. TCV's start-only timing and filename timestamps are what made its creators' work slow [TCV-0.5.1].
2. **Make the backing track optional and degrade gracefully.** DNL ducks the original audio under each line when there's no stem, at the cost of the music [DNL developer reply, §2.2]. That fallback is what lets a clip be made with zero audio processing.
3. **Put line ids in translations, not indexes.** DNL's translations are arrays aligned by index [DNL-Demo], so they silently break when a line is added or removed.
4. **Give Roles portraits and colors.** DNL takes portraits from a video frame [DNL-API], which needs no art and no generative tools.
5. **Make language and age rating required, and check them.** Wrong language tags are DNL's most-upvoted content complaint **[secondary]**, and its EULA has to forbid mislabelling explicitly [DNL-EULA] §4.2.
6. **Cap clip length and size early.** DNL's 3:30 cap exists because of party downloads. GameBanana packs range up to 474 MB.
7. **Support MP4 export of a finished Dub.** It's the feature TCV players asked for and couldn't get [TCV-0.5.1]. DNL offers it [DNL-Site].
8. **Store data, never code.** DNL's EULA says clips are "data only" [DNL-EULA] §4.3.

### 4.2 Proposed Clip data model

This is a JSON manifest stored next to its media. Version it from day one.

```jsonc
{
  "format_version": 1,
  "id": "clp_01J…",                // server-assigned for Workshop; random for Room-only
  "revision": 3,                   // increments on every publish; Rooms pin a revision
  "title": "Tears of Steel – Passions",      // 1–120 chars
  "description": "",                          // ≤ 500 chars
  "language": "en",                // BCP 47; language of the original lines
  "age_rating": "all",             // "all" | "16+" | "18+"
  "category": ["movies"],          // 1–3 from a curated list
  "tags": ["blender", "robots"],   // ≤ 5, [a-z0-9-]{2,20}
  "duration_ms": 12237,
  "thumbnail_ms": 4000,

  "video": { "src": "video.mp4", "width": 1280, "height": 720, "bytes": 2100000 },
  "backing": {                     // what plays under Takes
    "kind": "stem",                // "stem" (uploaded music-and-effects) | "duck" (original audio, muted under each line) | "none"
    "src": "backing.m4a"           // required when kind = "stem"
  },
  "guide": { "src": "original.m4a" },         // optional: the original audio, for "hear the original line"

  "roles": [
    { "id": "r1", "name": "Thom", "color": "#35e0ff", "portrait": "roles/r1.webp" },
    { "id": "r2", "name": "Celia", "color": "#ff4fa3", "portrait": "roles/r2.webp" }
  ],                               // 1–8, matching the phone party size
  "lines": [
    {
      "id": "l1", "role": "r1",
      "start_ms": 0, "end_ms": 2750,
      "text": "Look, Celia, we have to follow our passions.",
      "kind": "dialogue",          // "dialogue" | "effort" (laughs, screams; nothing to read)
      "duck": 1.0                  // 0–1, how far to lower the original under this line when backing.kind = "duck"
    }
  ],                               // ≤ 200; sorted by start_ms; may overlap
  "translations": {
    "es": { "l1": "Mira, Celia, tenemos que seguir nuestras pasiones." }
  },

  "credits": {
    "source_title": "Tears of Steel",
    "source_author": "Blender Foundation",
    "source_url": "https://mango.blender.org/",
    "source_license": "CC-BY-3.0",  // SPDX id, "public-domain", or "user-asserted"
    "edited_by": "Off Script team"
  },
  "license": "CC-BY-3.0"            // license of the Clip as distributed (for Starter Set and Workshop)
}
```

Design notes:

- **Integer milliseconds and stable ids** for Roles and lines. Validate with the same rules DNL's demo uses: relative media paths, no `..`, unique ids, `start < end`, and every line's Role must exist [DNL-Demo].
- **`backing.kind = "duck"` is the default.** It needs no processing and copies DNL's fallback.
- **`guide` is optional.** The video's own audio track can serve as the guide when it's a separate file in the manifest.
- **`credits` and `license` are required** for the Starter Set and the Workshop, and optional for Room-only Clips. DNL's demo shows the pattern with "Audio and picture edited for dubbing." [DNL-Demo].
- **Caps to start with** (product choices, not researched limits):
  - 90 s or less for phone play. Phones don't have to download video; see §4.3.
  - 8 Roles.
  - 200 lines.
  - 720p H.264 around 1.5–2 Mb/s. DNL's demo runs about 460 kb/s at 960×402 VP9 [DNL-Demo].

### 4.3 Architecture point: phones may not need the video at all

The Host Screen plays the video; phones record Takes (ADR 0001). A phone only needs its lines (text, timing, the karaoke pace) plus an optional short audio guide. This:

- keeps phone downloads tiny, so DNL's "everyone has to download it" reason for the 3:30 cap [DNL developer reply] mostly disappears;
- means a **Room-only Clip's video never has to leave the Host Screen**. The browser can play the file straight from a local object URL, and only the manifest (lines, Roles, portraits) goes to the Room service. That removes upload cost, storage and most copyright exposure for Room-only Clips.

It does affect In Turns mode. DNL shows each actor the previous character's lines [DNL-Site]. On Off Script that would be text and audio on the phone while the Host Screen shows the video, or a low-resolution preview clip sent only in that mode.

### 4.4 Browser clip editor: what is feasible client-side

| Step | Recommended approach | Feasibility and cost |
|---|---|---|
| Open and probe a video | `<input type=file>` + [Mediabunny](https://mediabunny.dev/) (reads duration, tracks and codecs in the browser) or WebCodecs (https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API) | Fast; reads only what's needed |
| Trim | Mediabunny conversion with `trim: {start, end}`. It copies media data when it can and transcodes otherwise (https://mediabunny.dev/guide/converting-media-files) | Copying is near-instant but cuts on keyframes; re-encode when an exact cut matters |
| Transcode fallback | ffmpeg.wasm for odd codecs only | `ffmpeg-core.wasm` is **34.7 MB** (https://unpkg.com/@ffmpeg/core@0.13.0/?meta). Its benchmark shows a WebM→MP4 transcode at **0.04× native speed single-threaded and 0.08× multi-threaded** (https://ffmpegwasm.netlify.app/docs/performance). Multi-threading needs a cross-origin isolated page (https://ffmpegwasm.netlify.app/docs/faq, https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated), and the library is GPL-2.0-or-later (npm `@ffmpeg/core` metadata). Lazy-load it only when WebCodecs can't handle the file |
| Subtitles | Parse SRT and WebVTT in JS. WebVTT voice spans `<v Name>` can pre-assign Roles (https://www.w3.org/TR/webvtt1/, https://developer.mozilla.org/en-US/docs/Web/API/WebVTT_API). ASS is optional | Trivial size |
| Timeline and waveform | `AudioContext.decodeAudioData` plus a canvas waveform. Snap line edges to energy the way DNL's duck logic does [DNL-Demo] | Cheap for clips under 2 minutes |
| Role portraits | Draw the paused `<video>` frame to a canvas, crop, encode WebP (DNL's "grab from a frame" [DNL-API]) | Cheap; non-generative |
| Voice removal, tier 1 | **Uploader provides a music-and-effects stem** (TCV's `_backing_track` [TCV-Guides]) | Free; best quality; needed for the best Starter Set clips |
| Voice removal, tier 2 | **Duck the original under each line** (DNL's fallback) | Free; music dips under lines [DNL developer reply] |
| Voice removal, tier 3 | **Center-channel cancellation** in Web Audio ("invert and mix"), with a preview and an A/B toggle | Tiny; works only when dialogue is center-panned in stereo (https://manual.audacityteam.org/man/vocal_reduction_and_isolation.html) |
| Voice removal, tier 4 | In-browser Demucs | See below. Not recommended for v1 |
| Test play | Open the editor's draft in a local "rehearsal Room" using the real Host Screen player | Same code path as real play |
| Dub MP4 export | Mix Takes and the backing track with `OfflineAudioContext`, then mux with the **copied** video track through Mediabunny. Speaker-face overlays force a full video re-encode (slow) | A "clean" export is fast because the video isn't re-encoded |

**In-browser voice separation (Demucs):**

- **Size:** the HTDemucs weights are 81 MB in float16 (https://github.com/sevagh/free-music-demixer).
- **Speed:** that archived browser demo reports about 41 minutes single-threaded for one roughly 7-minute song, and about 9 minutes with 8 workers (hardware not stated).
- **GPU/RAM:** native Demucs needs at least 3 GB of GPU RAM, 7 GB by default (https://github.com/adefossez/demucs).
- **Licensing is the blocker.** Demucs's code is MIT, but "The license of the weights is not clear: MusDB contains some data that were only usable for research purpose" (https://github.com/adefossez/demucs). The browser port says its weights are "proprietary and not covered by the MIT license" (https://github.com/sevagh/free-music-demixer).
- **ADR 0002:** source separation isn't generative, so the ADR allows it. But it's still a large ML model, and both communities are sensitive about AI.

Recommendation: skip it in the editor. Let creators bring a stem made with any tool they like, as TCV does [TCV-Guides].

**Transcription (DNL's faster-whisper-medium, ~1.5 GB [developer reply]):** leave it out. Subtitle import plus a fast manual timeline covers the need without a model download.

### 4.5 Phased plan

**Phase 1: Starter Set**

- Hand-author 10–20 Clips from freely licensed sources. DNL's demo shows the practical pool:
  - Blender open movies: Sprite Fright and Cosmos Laundromat are CC BY 4.0; Tears of Steel is CC BY 3.0 [DNL-Hub], [DNL-API].
  - Fleischer Popeye cartoons credited to the Library of Congress [DNL-Demo]. Confirm each title's public-domain status before shipping.
- Build them with the same browser editor, in an internal mode, so the editor gets tested before anyone else uses it.
- Ship manifests and media as static files from a CDN. The earlier infrastructure research says not to serve video from Supabase Storage ([public-lobbies-and-supabase.md](./public-lobbies-and-supabase.md)).
- Show an attribution screen that uses `credits` for every Clip. CC BY requires it.

**Phase 2: Room-only Clips**

- The host opens a video on the Host Screen, marks lines and Roles in the editor, and plays. The **video stays local** (§4.3).
- Only the manifest and portraits go to the Room service. Delete them when the Room closes, with a hard TTL as backup.
- Offer "Save Clip file" (a zip of the manifest plus media) so a host can reuse a Clip later without any server storage. This is TCV's local-folder model with a proper format.
- If a Clip ever has to be uploaded (for example, a remote Host Screen), upload straight from the browser to object storage with a short-lived token. Vercel Functions reject request bodies over 4.5 MB by default and point to direct client uploads instead (https://vercel.com/docs/functions/limitations, https://vercel.com/docs/vercel-blob/client-upload). Supabase's free-tier file limit is 50 MB (earlier report).
- Ask the host to confirm they have the right to use the video in a private session. Room-only Clips are never listed or searchable.

**Phase 3: public Workshop with reporting and takedown**

- **Publishing:**
  - Requires an account.
  - Requires `language`, `age_rating`, `category` and `credits`.
  - Requires a warranty like the Steam Subscriber Agreement §6.D or DNL EULA §4.1: "you own the rights or have permission".
  - Media is re-checked server-side: probe duration, size and codecs, and reject anything that isn't data.
- **Discovery:**
  - Filters on language, Role count, length bucket, age rating and category (DNL's set [DNL-WS]).
  - 18+ hidden by default.
  - Sorts: trending this week (DNL's "this week's top 10" [DNL-Site]), most played, newest and top rated.
  - Favorites and playlists.
  - A **post-Dub thumbs vote on the Clip** ("vote on what you play" [DNL-Site]), which gives ranking data from actual plays.
- **Language check:** run a small non-generative language-ID library on the line text at publish time. Warn, and flag mismatches for review. This targets DNL's most-upvoted content complaint **[secondary]**.
- **Versioning:** immutable revisions with change notes. A Room pins the revision it loaded. Unpublishing stops future downloads; as on Steam, copies already downloaded can't be recalled (SSA §6.B).
- **Reporting and takedown:**
  - A report button on Clips and published Dubs, with reasons: copyright, wrong age rating, wrong language, harassment or a real person, and "this Dub uses my voice" (DNL's extra reason [DNL-EULA] §6.5).
  - Auto-hide after a threshold of reports, pending review.
  - A copyright notice address and form with the standard elements (DNL EULA §5; Valve's form https://steamcommunity.com/dmca/create/).
  - A repeat-infringer policy.
  - For US safe harbor, register a DMCA designated agent (https://www.copyright.gov/dmca-directory/, 17 U.S.C. § 512). This isn't legal advice; get counsel before launch.
- **Expect copyrighted uploads.** Both ecosystems are overwhelmingly clips of commercial film and TV (§1.5, §2.5). Without Valve in the middle, Off Script itself receives the notices, hosts the bytes, and pays the egress. Decide early whether the public Workshop accepts only Clips with a declared license (`credits.source_license` not `user-asserted`), or also user-asserted content handled by notice and takedown.
- **Finished Dubs:** MP4 export from Phase 1 (§4.4). A public Dub feed ("dubs of this Clip", Dub of the Week) can come later. It needs the same reporting, plus consent from every voice in the Dub.

---

## 5. Not verified

- **TCV** metadata keys for tags and "dub only". They weren't present in the five inspected packs.
- Whether `.txt` sidecars (seen in one TCV pack) are read by current TCV versions.
- **DNL's full-game manifest** may differ from the demo's `format_version: 1` validator. The 16-character schema cap vs the 8-character store claim isn't reconciled.
- Which **video input formats** the DNL editor accepts. Only the output formats (`.webm`, `.mp4`) are known.
- What DNL's `room_audio`, `uploadStem`, "Male Voices" / "Female Voices" and "Solo Cast" (next to "2 Roles") mean. These are interpretations from the code and tags.
- Whether DNL computes the length, cast-size and role-count tags automatically.
- Whether "The Cutting Room" is the DNL editor's official name.
- My reading of DNL's minified ducking code (150 ms padding, 120 ms ramps, 600 ms search).
- Public-domain status of each Popeye title that could go in the Starter Set.
- Steam reviews were sampled from the first page of top-rated and recent English reviews (about 20 unique). Steam's JSON review API redirected, and Reddit returned HTTP 403, so Reddit wasn't sampled.
- Safari and iOS codec support for the proposed Host Screen formats (H.264/AAC MP4; Opus) wasn't checked.
- The ffmpeg.wasm and Demucs timing numbers come from the projects' own pages on unstated or different hardware. Benchmark on the target devices.
