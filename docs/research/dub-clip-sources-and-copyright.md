# Research: clip sources players actually use, and why Mute Point cannot ship movie or streamer rips

Researched 2026-12-26. This note answers the product question behind "add actual clips people use": what scenes players of The Choicer Voicer and Dub Night Live actually dub, where those clips live, what the two games officially say about shipping and copyright, and why a hosted browser game cannot copy that catalog even though community packs exist. Clip-pipeline details already settled in [clip-creation-and-sharing.md](./clip-creation-and-sharing.md) are not repeated. Counts are snapshots from that day.

Every claim cites a URL. Sources marked **[secondary]** are community catalogs (GameBanana, Steam Workshop listings, Wikimedia Commons, Internet Archive item pages). Everything else is the developer, the platform operator, the rights holder, or a statute. Built-in web search and fetch were unavailable in this session, so pages were retrieved with `curl`. No copyrighted movie, TV, or streamer video was downloaded.

This is not legal advice.

### Corrections and updates to earlier notes

| Earlier note said | What this pass found |
|---|---|
| DNL Workshop had 24,762 items | **25,661 entries** on the Workshop browse page on 2026-12-26 (https://steamcommunity.com/workshop/browse/?appid=5099290) |
| GameBanana had 9,575 TCV mods, 9,205 Dub Mode | **9,586 mods**, of which **9,215 are Dub Mode** (https://gamebanana.com/apiv11/Game/20674/ProfilePage and https://gamebanana.com/apiv11/Mod/Index?_aFilters[Generic_Game]=20674&_aFilters[Generic_Category]=44064) **[secondary]** |
| DNL demo clips are "all freely licensed or public domain," including Fleischer Popeye | The Blender clips are CC BY. The **1936 Popeye** and **1937 Merrie Melodies** demo clips are **not** US public domain by term in 2026. See §4.4 |
| Cosmos Laundromat is CC BY 3.0 | The Gooseberry project site still says **CC BY 3.0** (https://gooseberry.blender.org/about/). Blender Studio's 2K film asset marks **CC-BY** and links to **CC BY 4.0** (https://studio.blender.org/projects/api/assets/1537/). The DNL demo credit that says CC BY 3.0 follows the older project site |
| Sprite Fright license was unconfirmed on Studio | The official about page says the project is licensed under **Creative Commons Attribution** (https://studio.blender.org/projects/sprite-fright/pages/about/). The page currently writes "Attribution 1.0"; Studio terms default digital content to **CC BY 4.0** unless notified otherwise (https://studio.blender.org/terms-and-conditions/) |
| Agent 327 license was unverified | Official about page: **"Agent 327: Operation Barbershop is released under CC-BY-ND license"** (https://studio.blender.org/projects/agent-327/pages/about/) |
| ADR 0004: TCV "states no copyright policy" | Rechecked. Official itch, Neocities guides, and the 0.5.0 / FAQ pages still contain no "copyright", "fair use", "license", "DMCA", or "takedown" |

---

## Source keys

### The Choicer Voicer (primary)

- **[TCV-Itch]** https://yeahmaybe.itch.io/the-choicer-voicer
- **[TCV-DubPacks]** https://thechoicervoicer.neocities.org/v2/content_guide/dub_packs
- **[TCV-About]** https://thechoicervoicer.neocities.org/v2/about
- **[TCV-Clips]** https://thechoicervoicer.neocities.org/v2/clips
- **[TCV-QA]** https://yeahmaybe.itch.io/the-choicer-voicer/devlog/1616098/answering-recent-questions

### Dub Night Live (primary)

- **[DNL-API]** https://store.steampowered.com/api/appdetails?appids=5099290
- **[DNL-Store]** https://store.steampowered.com/app/5099290/Dub_Night_Live/
- **[DNL-Site]** https://dubnightlive.com
- **[DNL-EULA]** https://store.steampowered.com/eula/5099290_eula_0 (last updated 2026-12-22)
- **[DNL-Demo]** clip index https://dubnightlive.com/demo-r/20261209-161824/clips/index.json and per-clip `clip.json` files under that folder
- **[DNL-WS]** https://steamcommunity.com/app/5099290/workshop/ and browse https://steamcommunity.com/workshop/browse/?appid=5099290
- **[DNL-Hub]** Steam announcement, 2026-11-28: https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1850460852994791
- **[SSA]** Steam Subscriber Agreement https://store.steampowered.com/subscriber_agreement/
- **[Steam-Conduct]** https://store.steampowered.com/online_conduct/

### Community catalogs (secondary)

- **[GB]** GameBanana TCV section https://gamebanana.com/games/20674 and API `https://gamebanana.com/apiv11/...`

---

## 1. What clip sources people actually use

Players of both games overwhelmingly dub **short scenes from commercial film, television, cartoons, anime, games, memes, and online video**. Official product copy treats that as the intended use. Community catalogs show the same mix, with named titles.

### 1.1 What the developers themselves say players will use

**The Choicer Voicer**

- The itch page tells players: "Make content packs for you and your friends, or download them from online. You want niche memes or obscure quotes to play?" and "there's very little content built into the game so far. Currently, it's a blank canvas that requires getting content from elsewhere." Dub Mode is "where you can do a voiceover of your favorite scenes" [TCV-Itch].
- The official dub-pack guide starts with "Get your video. Procure the video you want to make a dub pack from." Its filename examples are Mario quotes: `01_NiceOfThePrincess`, `02_LotsaSpaghetti`, `03_LuigiLook` [TCV-DubPacks].
- The About page says the game began as a one-off meme game with "30 or so hard-coded meme audio clips," inspired by a Vinesauce stream and Mario Party's Choicest Voice [TCV-About].
- The official clips page is a gallery of people *playing*, not a library of source scenes. It embeds Twitch clips of streamers (Vinny, Joel, and others) and warns that "some clips contain swearing, suggestive themes, or are VERY LOUD" [TCV-Clips]. That is Twitch clip culture around the game, not a licensed pack library.

**Dub Night Live**

- The Steam short description is "Grab a mic and redub the internet" [DNL-API].
- The store page says "Every clip comes from the Steam Workshop" and "Over 1,000 clips, all made by players" [DNL-API], [DNL-Store]. The Workshop itself listed 25,661 entries on 2026-12-26 [DNL-WS browse].
- The EULA says "The Game ships with no built-in clip library. All clips are made by players with the in-game editor and shared through the Workshop" [DNL-EULA] §4.
- Official screenshots and the trailer use Blender open movies, not the Workshop catalog: "Footage shown in screenshots and trailer is from the Blender open movies Tears of Steel, Sprite Fright and Cosmos Laundromat" [DNL-API] legal notice. The Hub update repeats: "Clips shown: Sprite Fright and Cosmos Laundromat by Blender Studio (studio.blender.org), CC BY 4.0. Tears of Steel by the Blender Foundation (mango.blender.org), CC BY 3.0." [DNL-Hub]
- The public browser demo is the only first-party clip library. Its 11 clips are Blender scenes plus 1930s cartoons [DNL-Demo].

### 1.2 Where TCV packs actually live

The game has no sharing of its own. Packs are local folders [TCV-Itch], [TCV-DubPacks].

| Source | What this pass could verify |
|---|---|
| **GameBanana** | De facto hub. Not linked from the official itch or Neocities pages. A player on the official FAQ thread answered "where can we find packs" with `https://gamebanana.com/` **[secondary]** [TCV-QA comments]. On 2026-12-26 the TCV section listed 9,586 mods and 4,218 subscribers [GB ProfilePage] |
| **itch.io community** | Players discuss downloading dubs; the developer does not host a pack library (https://yeahmaybe.itch.io/the-choicer-voicer/community) |
| **YouTube** | Search results for "choicer voicer dub pack" are tutorials: "EASIEST WAY TO DOWNLOAD DUB PACKS FOR CHOICER VOICER", pack-editor walkthroughs, and installation guides (https://www.youtube.com/results?search_query=choicer+voicer+dub+pack) **[secondary]** |
| **Twitch** | Official clips page embeds Twitch clips of people playing [TCV-Clips]. Twitch's own help describes Clips as short excerpts of a broadcast (https://help.twitch.tv/s/article/how-to-use-clips) |
| **Reddit** | `https://www.reddit.com/r/TheChoicerVoicer/` returned HTTP 200 for the HTML shell, but the JSON API and old.reddit both returned **403**. This pass could not sample threads |
| **Discord** | Official TCV pages do not link a Discord. Guessed invite URLs `https://discord.com/invite/thechoicervoicer` and `https://discord.com/invite/choicervoicer` resolved to Discord's generic home page, not a named server. Discord as a pack channel is **unverified** |
| **DNL packs** | Live on Steam Workshop, not as downloadable zip folders. The site says "Every clip comes from the Steam WORKSHOP" [DNL-Site] |

### 1.3 The Choicer Voicer community catalog [secondary]

Dub Mode had 9,215 items, split by GameBanana's own subcategories (https://gamebanana.com/apiv11/ModCategory/44064/SubCategories):

| Dub Mode subcategory | Items |
|---|---|
| TV Shows | 1,545 |
| Songs | 1,217 |
| Memes | 738 |
| Movies | 708 |
| Video Games | 328 |
| Content Creators | 224 |
| Commercials | 51 |
| Sum of tagged subcategories | 4,811 |
| Dub Mode items with no subcategory | 4,404 |

The most-downloaded Dub Mode packs on 2026-12-26 were commercial scenes. Titles below are the pack names as listed (https://gamebanana.com/apiv11/Mod/Index?_aFilters[Generic_Game]=20674&_aFilters[Generic_Category]=44064&_sSort=Generic_MostDownloaded):

| Pack | Source named in the title or license text | Downloads | URL |
|---|---|---|---|
| Obsession - Diner Scene [DUB] | film scene | 223,404 | https://gamebanana.com/mods/696743 |
| Backrooms Dinner Scene [DUB] | Backrooms dinner scene | 216,692 | https://gamebanana.com/mods/696122 |
| You Are A Toy [DUB] | Toy Story | 193,535 | https://gamebanana.com/mods/698134 |
| Shrek Movie 1 - The Muffin Man & Mirror | *Shrek* (2001) | 190,871 | https://gamebanana.com/mods/700345 |
| Star Wars - You Turned Her Against Me! [DUB] | *Star Wars* | 147,528 | https://gamebanana.com/mods/697034 |
| Shrek 1 - Fiona sings to a bird (DUB MODE) | *Shrek* | 142,775 | https://gamebanana.com/mods/702652 |
| Toy Story - Buzz look an alien! (DUB MODE) | *Toy Story* | 136,956 | https://gamebanana.com/mods/702909 |
| Its not my Wallet - Spongebob [DUB MODE] | *SpongeBob* | 133,439 | https://gamebanana.com/mods/696631 |
| [Dub Mode] Family Guy - Peter Does Crack | *Family Guy* | 132,700 | https://gamebanana.com/mods/659152 |
| Whiplash - Not Quite my Tempo | *Whiplash* | 131,292 | https://gamebanana.com/mods/698055 |

The rest of that most-downloaded list is the same kind of material: Twilight, Diary of a Wimpy Kid, Invincible, Ted 2, Avengers, Smiling Friends, Jujutsu Kaisen.

Top items **inside each subcategory** confirm the mix [GB]:

- **Movies:** Obsession diner scene, Shrek Muffin Man, Star Wars, Twilight, Guardians meet Avengers, The Incredibles "Where Is My Super Suit" (https://gamebanana.com/apiv11/Mod/Index?_aFilters[Generic_Category]=48023&_sSort=Generic_MostDownloaded).
- **TV Shows:** Family Guy, The Amazing Digital Circus pilot, Breaking Bad "I Am The Danger", SpongeBob, The Good Doctor, Pickle Rick, Smiling Friends (category 48025).
- **Content Creators:** IShowSpeed / KSI, xQc, Flight and Speed, Logan Paul, fernanfloo (category 48429).
- **Memes:** Azumanga Daioh "OH MY GAH!!!", "The Bite Of 87", Cartoon Beatbox Battles (category 48430).

Uploaders still attach Creative Commons labels to those packs. The top packs above are marked CC BY-NC-ND 4.0 on GameBanana (ProfilePage `_sLicense` for mods/696743, 696122, 698134, and the others listed). The Shrek pack's license text calls itself "an unofficial, noncommercial fan-made dubbing mod" and states that "All rights to the original film footage, characters, music, dialogue, and other underlying material remain with DreamWorks Animation and their respective copyright holders" (https://gamebanana.com/apiv11/Mod/700345/ProfilePage). A GameBanana CC tag on a pack does not license the underlying film.

### 1.4 Dub Night Live Workshop [secondary for titles; category counts are Steam's own filters]

Workshop browse pages filtered by Steam's category tags, 2026-12-26. Items can carry more than one tag, so the counts overlap and do not add up to 25,661:

| Tag | Entries |
|---|---|
| MEMES | 6,811 |
| TV SHOWS | 6,529 |
| ANIME | 6,511 |
| FOLEY | 6,274 |
| MUSIC | 6,003 |
| MOVIES | 5,418 |
| CARTOONS | 4,551 |
| YOUTUBERS | 3,639 |
| GAMING | 3,551 |
| OTHER | 1,988 |
| CLASSICS | 1,877 |
| INFLUENCERS | 1,177 |
| ADS & TRAILERS | 407 |
| NEWS | 342 |
| EDUCATION | 297 |
| SPORTS | 289 |

Browse URLs follow `https://steamcommunity.com/workshop/browse/?appid=5099290&requiredtags[]=<TAG>`.

The most-popular week listing on 2026-12-26 mixed commercial titles in several languages: *SpongeBob SquarePants Movie*, *Mulan*, *The Incredibles*, *South Park*, *Crayon Shin-chan*, *Chiikawa*, *The Amazing World of Gumball*, *Ratatouille*, *Fantastic Four* (2015), *Overwatch* animated short, *JoJo's Bizarre Adventure*, *Evangelion*, *Digimon*, *Team Fortress 2*, a Twitch-titled influencer clip, and a Taiwanese YouTube group sketch [DNL-WS browse], [DNL-WS home]. The Workshop home "best rated" block also named *Brooklyn Nine-Nine* "I Want It That Way", *Extreme Job*, and Power Rangers.

**Kinds of clips that dominate:** film scenes, TV and cartoon bits, anime, memes, game cinematics, songs, and streamer / YouTuber / influencer moments. Freely licensed Blender scenes appear in official marketing and the DNL demo. They do not dominate either community catalog.

### 1.5 What this means for a Starter Set

Players come to these games to dub **recognizable commercial scenes**. A Starter Set of Blender or public-domain dialogue will be legally shippable and still playable, but it will not match what the existing catalogs actually contain. ADR 0004 already treats that gap as the reason the Host can load a local file.

---

## 2. Official statements on shipping, user packs, copyright, and takedowns

The two products take opposite hosting positions.

| | The Choicer Voicer | Dub Night Live |
|---|---|---|
| What the developer ships | "very little content" [TCV-Itch] | No built-in clip library in the paid game [DNL-EULA] §4. Demo and store footage are Blender CC BY [DNL-Demo], [DNL-API] |
| Where player clips live | Local folders on the player's machine [TCV-Itch], [TCV-DubPacks] | Steam Workshop, downloaded into each player's library [DNL-API], [DNL-EULA] §2, §6.1 |
| Who hosts the bytes | Nobody on the developer's side. Packs are "download[ed] … from online" by the player [TCV-Itch] | Valve, as Workshop host [DNL-EULA] §2; SSA §6 |
| Copyright policy | None stated on official pages | Uploader warranty, prohibited-content rules, notice address, repeat-infringer blocking [DNL-EULA] §4–§5 |
| Developer statement on commercial footage | Guide examples are Mario quotes; no license discussion [TCV-DubPacks] | "Uploading someone else's copyrighted video, audio or artwork without such a basis is a violation of this agreement" [DNL-EULA] §4.1 |

### 2.1 The Choicer Voicer: local files, no stated policy

Quoted official statements:

- "Make content packs for you and your friends, or download them from online." [TCV-Itch]
- "Note that there's very little content built into the game so far. Currently, it's a blank canvas that requires getting content from elsewhere." [TCV-Itch]
- "Dub Mode, where you can do a voiceover of your favorite scenes." [TCV-Itch]
- "Get your video. Procure the video you want to make a dub pack from." [TCV-DubPacks]
- Dub packs "go in the packs_voice folder in the game files, which can be accessed from the main menu." [TCV-DubPacks]
- "Only this Itch store page and my Neocities website are official." [TCV-Itch]

I searched the itch page, About, Clips, content-guide index, dub-pack guide, voice-pack guide, 0.5.0 notes, and the August 2026 FAQ for "copyright", "fair use", "license", "permission", "DMCA", and "takedown". None of those pages use those words as a content policy. The only "permission" hit on the 0.5.0 page is a Linux file-permission comment. The game does not host packs, does not run a Workshop, and does not publish a takedown address.

itch.io itself does run a DMCA process for material hosted *on itch*: "Violating copyright, trademark or other intellectual property or other legal rights of others by posting content without permission to distribute such content" is prohibited, and notices go to support@itch.io (https://itch.io/docs/legal/terms). That covers the store page and community posts. It does not make YeahMaybe the host of GameBanana packs.

The practical result is visible on GameBanana: players share packs of *Shrek*, *Star Wars*, *SpongeBob*, and similar scenes, and the developer neither hosts those files nor comments on them in the official pages I read **[secondary for the catalog; primary for the silence]**.

### 2.2 Dub Night Live: Workshop hosting, uploader warranty, notice and takedown

**Store and site**

- "Community content is created by players. Copyright concerns: dubnightlive@gmail.com" [DNL-API] legal notice, also printed on [DNL-Store].
- "Every clip comes from the Steam Workshop." [DNL-API]
- The CLIP EDITOR: "Drop in a video up to 3:30 long" on the official site [DNL-Site]; the Steam page still says 2:30 [DNL-API]. Either way, the editor accepts a video the player already has. The store does not tell players which videos they may import.

**EULA, quoted** [DNL-EULA]:

- §2: "User Content" includes "video clips, audio, backing tracks, subtitles, line timings, character names, portraits, thumbnails, titles, descriptions, tags, playlists, comments, and published performances." "Workshop" is "Steam Workshop, the sharing service operated by Valve where User Content for the Game is published, stored and downloaded."
- §4: "The Game ships with no built-in clip library. All clips are made by players with the in-game editor and shared through the Workshop."
- §4.1: "By publishing User Content you declare that you own the necessary rights to it, or have permission from the rights holder, or that your use is permitted by an exception under applicable law. Uploading someone else's copyrighted video, audio or artwork without such a basis is a violation of this agreement, of the Steam Workshop terms, and possibly of the law."
- §4.2: "Do not upload content that: infringes intellectual property or personality rights…"
- §4.3: "Mods are data only. The Game loads only media and metadata files from the Workshop and never executes code from them."
- §4.4: the player keeps ownership of original contributions and grants the developer and other players a license to "download, store, display and play your published User Content inside the Game."
- §4.5: "The Developer may remove, hide or block any User Content from the Game at any time, in particular content reported as infringing … and is not obliged to pre-screen content."
- §5: copyright notices go to dubnightlive@gmail.com with five elements, or through Valve's process. "The Developer responds to valid notices by removing or blocking the reported content from the Game. Players who repeatedly infringe will have their content blocked from appearing in the Game."
- §6.1: recordings stay on the player's computer except when the player publishes to the Workshop, or in online parties over Steam peer-to-peer. "No audio of any kind is ever sent to the Developer's server."
- §10: the developer does not warrant "that community content is accurate, lawful or correctly labeled."
- §12: the uploader indemnifies the developer if published User Content infringes a third party's rights, except where consumer law forbids that.
- §16: "Copyright notices: dubnightlive@gmail.com (subject line 'Copyright notice')".

**Steam's own rules, which the EULA incorporates**

- SSA §6.A: uploading User Generated Content grants Valve a license to distribute it on Steam [SSA].
- SSA §6.B: Valve "reserves the right, but not the obligation, to restrict or remove Workshop Contributions for any reason." Removing a contribution "will not affect the rights of any Subscriber who has already obtained access to a copy" [SSA].
- SSA §6.D: "You represent and warrant to us that you have sufficient rights in all User Generated Content" and, for Workshop Contributions, "that the Workshop Contribution was originally created by you" [SSA].
- Steam Online Conduct: prohibited behavior includes "uploading materials that you do not own the rights to; using another's trademark or copyrighted material" [Steam-Conduct].
- Valve's copyright form: anyone who believes their work was reproduced on Valve services "in a way that constitutes copyright infringement may notify Valve's copyright agent" (https://steamcommunity.com/dmca/create/).

**What happens in practice**

The EULA forbids uploading copyrighted video without rights, permission, or a legal exception [DNL-EULA] §4.1. The Workshop catalog is still dominated by commercial anime, TV, movies, memes, and YouTube clips (§1.4) **[secondary]**. Item titles often name the commercial source. The product's answer is the same as Steam's: the uploader warrants rights, Valve hosts, and takedown happens after a notice. The developer "is not obliged to pre-screen content" [DNL-EULA] §4.5.

The store and trailer stay on Blender CC BY footage [DNL-API]. The paid game does not ship those films as a clip library; the browser demo does [DNL-Demo], [DNL-EULA] §4.

---

## 3. Desktop local files versus a hosted web app

These are different acts. "We're just doing what The Choicer Voicer does" is true only for the local-file half.

### 3.1 What copyright actually reserves

Under US law, the copyright owner has the exclusive rights to reproduce the work, prepare derivative works, distribute copies to the public, and publicly perform or display motion pictures (17 U.S.C. § 106, https://www.copyright.gov/title17/92chap1.html#106). Fair use is a case-by-case defense, not a license to ship a catalog. The Copyright Office lists four factors, including commercial purpose, the creative nature of movies, the amount used, and market effect (https://www.copyright.gov/fair-use/, 17 U.S.C. § 107). A party game that serves the heart of a film scene to browsers is a weak fair-use candidate on those published factors. This note does not treat fair use as a shipping plan.

### 3.2 What The Choicer Voicer actually does

**Letting the player load a local file** is the TCV model. The developer ships almost no footage. The player obtains a pack elsewhere and drops it in a local folder [TCV-Itch], [TCV-DubPacks]. The game never hosts the video. ADR 0004 follows that model: the app ships only a freely licensed Starter Set, and any other Clip is a file the Host loads for one Room.

That split does **not** make a commercial scene lawful for the player to copy. It does mean the product is not itself distributing the commercial catalog.

### 3.3 What a hosted web app does

**Shipping a clip** means the product copies the video onto its own servers or into the build and sends that copy to players' browsers. That is reproduction and distribution, and playing the scene on the Host Screen is a public performance of an audiovisual work (§ 106). It is lawful for a Starter Set only when the source is public domain or the license allows Share and adaptation.

CC BY 4.0 grants a worldwide license to "reproduce and Share the Licensed Material" and to "produce, reproduce, and Share Adapted Material," where Share includes making material available online (https://creativecommons.org/licenses/by/4.0/legalcode). Blender's Tears of Steel sharing page says the same in plain language: "you can freely reuse and distribute this content, also commercially, for as long you provide a proper attribution" (https://mango.blender.org/sharing/). Shipping *Shrek*, *SpongeBob*, or a Workshop rip would be distributing someone else's film.

Mute Point is a browser party game. If a Starter Set or Workshop clip is stored on Mute Point's servers or CDN and sent to phones and the Host Screen, Mute Point is the distributor. That is the opposite of TCV's local-folder model.

### 3.4 User uploads and safe harbor

A host that stores material "at the direction of a user" can qualify for DMCA safe harbor only if it lacks actual knowledge of infringement, acts on notice, and has a designated agent registered with the Copyright Office (17 U.S.C. § 512(c), https://www.copyright.gov/title17/92chap5.html#512; directory: https://www.copyright.gov/dmca-directory/). Safe harbor does **not** cover a first-party Starter Set that Mute Point itself chose and uploaded. It also does not make the underlying movie licensed.

Dub Night Live can lean on Valve as Workshop host [DNL-EULA] §2. A Mute Point Workshop would not have Valve in the middle. Mute Point itself would receive the notices, host the bytes, and pay the egress.

A browser party game that keeps Room-only video on the Host Screen, and never stores it, is closer to TCV than to DNL. A public Workshop that stores and serves player videos is closer to DNL, and would receive the copyright notices.

---

## 4. Freely licensed sources a Starter Set can legally ship

Criteria used here:

- Official download or project page from the rights holder, or a host page the rights holder itself lists.
- License stated by the rights holder, or a public-domain rationale on a Commons file page (marked **[secondary]**).
- Spoken dialogue, shown by official subtitles, a published script, or first-party demo lines.
- Redistribution in a web app allowed, with attribution where the license requires it.

### 4.1 License constraints that decide whether a trimmed Clip can ship

| License | Share unaltered | Ship a trimmed / muted / re-timed dub Clip | Extra condition |
|---|---|---|---|
| **CC BY 3.0 / 4.0** | Yes, even commercially | Yes. Adapt is allowed (https://creativecommons.org/licenses/by/4.0/, https://creativecommons.org/licenses/by/3.0/) | Credit, link the license, indicate changes. Do not imply endorsement |
| **CC BY-SA** | Yes | Yes, but the adapted Clip must be released under the same license (https://creativecommons.org/licenses/by-sa/4.0/) | Same attribution, plus ShareAlike |
| **CC BY-ND** | Yes, unaltered copies | **No.** "If you remix, transform, or build upon the material, you may not distribute the modified material" (https://creativecommons.org/licenses/by-nd/4.0/). Changing format alone is not a derivative (same deed). Trimming, muting dialogue, adding line timings, and shipping that cut **is** Adapted Material | Do not ship trimmed Agent 327 Clips |
| **CC BY-NC-ND** | Non-commercial only | No derivatives, no commercial use | GameBanana pack tags of this kind still do not license the underlying film |
| **US public domain** | Yes in the US | Yes in the US | Other countries can differ. Duke: "this site is only about US law" (https://cspd.law.duke.edu/publicdomainday/2026) |

`download.blender.org` returned HTTP 403 to this environment. Official download pages still name those URLs, so they are cited as the rights holder's download locations.

### 4.2 Best Starter Set candidates: Blender open movies with dialogue

These are the films Dub Night Live already uses for store footage and demo clips.

| Film | Official download | License | Spoken dialogue | Redistribute in a web app |
|---|---|---|---|---|
| **Elephants Dream** (2006) | https://orange.blender.org/download/, which lists Archive.org https://archive.org/details/ElephantsDream | Official sharing post: Creative Commons Attribution. "you can freely reuse and distribute this content, also commercially, for as long you provide a proper attribution." Parts of the movie: "(c) copyright 2006, Blender Foundation / Netherlands Media Art Institute / www.elephantsdream.org" (https://orange.blender.org/blog/creative-commons-license-2/). Extra soundtrack files on the site are CC BY-NC-ND 2.5 and should not be shipped as the film audio | Yes. Two characters talking. Official post also released a karaoke track "without voices, for your karaoke and dubbing pleasure" under CC Attribution 2.5 (https://orange.blender.org/) | Yes, with attribution |
| **Big Buck Bunny** (2008) | https://peach.blender.org/download/ lists http://download.blender.org/peach/bigbuckbunny_movies/ and https://download.blender.org/demo/movies/BBB/ | CC BY 3.0. Reuse of parts: "(c) copyright 2008, Blender Foundation / www.bigbuckbunny.org" (https://peach.blender.org/about/) | Official blurb is a rabbit and three rodents. No dialogue or subtitles are advertised on the download page | Poor fit as a dialogue scene. Freely licensed, but not what this game needs |
| **Sintel** (2010) | https://durian.blender.org/download/. English and other `.srt` files, and a "Soundtrack without voices, for dubbing" | CC BY 3.0. "you can freely reuse and distribute this content, also commercially, for as long you provide a proper attribution." Whole-film screenings must include the credits scroll; otherwise "© copyright Blender Foundation \| durian.blender.org" (https://durian.blender.org/sharing/) | Yes. Official English subtitles | Yes, with attribution |
| **Tears of Steel** (2012) | https://mango.blender.org/download/. Official page lists `.srt` subtitles | CC BY 3.0. Attribution: "(CC) Blender Foundation \| mango.blender.org" (https://mango.blender.org/sharing/). The project home page adds that actors keep personality rights, and that the footage is "OK to use for technical demos, showcases, tutorials" if credited; commercial reuse of actor likeness is the extra caution (https://mango.blender.org/) | Yes. Official English subtitles. DNL demo lines include "Look, Celia, we have to follow our passions." (https://dubnightlive.com/demo-r/20261209-161824/clips/tears-of-steel/clip.json) | Yes, with attribution. Prefer short dialogue scenes. Do not imply the actors endorse the game |
| **Cosmos Laundromat: First Cycle** (2015) | https://gooseberry.blender.org/about/ and Studio asset https://studio.blender.org/projects/api/assets/1537/ | Gooseberry site: **CC BY 3.0**, attribution "(CC) Blender Foundation \| gooseberry.blender.org". Studio 2K asset: **CC-BY** linking to CC BY 4.0, tooltip "You are free to share and adapt this content - but you must give attribution to Blender Studio." IA metadata also lists CC BY 4.0 **[secondary]** (https://archive.org/metadata/CosmosLaundromatFirstCycle) | Yes. Studio synopsis: sheep Franck meets "a quirky salesman." DNL demo lines include "Excuse me, sir" (https://dubnightlive.com/demo-r/20261209-161824/clips/cosmos-laundromat-excuse-me/clip.json) | Yes, with attribution. Record both the 3.0 project-site statement and the 4.0 Studio asset statement |
| **Sprite Fright** (2021) | https://studio.blender.org/projects/sprite-fright/ and about page https://studio.blender.org/projects/sprite-fright/pages/about/ | Official about page: Creative Commons Attribution; "you can freely reuse and distribute this content, also commercially, as long you include proper attribution." Attribution: "(CC) Blender Foundation \| studio.blender.org". Studio terms: unless notified otherwise, digital content is CC BY 4.0 (https://studio.blender.org/terms-and-conditions/). IA and Commons tag CC BY 4.0 **[secondary]** (https://archive.org/details/sprite-fright, https://commons.wikimedia.org/wiki/File:Sprite_Fright_-_Open_Movie_by_Blender_Studio.webm). DNL demo credit: "Sprite Fright by Blender Studio, CC BY 4.0" | Yes. Teenagers talking in a forest. DNL demo clip is rated 16+ (https://dubnightlive.com/demo-r/20261209-161824/clips/sprite-fright-campsite/clip.json) | Yes, with attribution. Some scenes are 16+ |
| **Charge** (2022) | https://studio.blender.org/projects/charge/. Official YouTube: https://www.youtube.com/watch?v=UXqq0ZvbOnk | Studio terms default to CC BY 4.0 unless notified otherwise. Studio lists the original script as "License CC-BY" linking to CC BY 4.0 (https://studio.blender.org/projects/api/assets/6267/). Remixing page lists "Charge - All tracks" among rescoring material (https://studio.blender.org/remixing/). Commons tags the full movie CC BY 4.0 **[secondary]** (https://commons.wikimedia.org/wiki/File:Charge_-_Blender_Open_Movie-full_movie.webm). Charge credits page retrieved here did not print a film-file license line (https://studio.blender.org/projects/charge/pages/credits/) | Official synopsis is an old man and a security droid. Dialogue density in the finished cut was not measured here | Likely yes, with attribution, after confirming the film file on Studio. Do not treat the CC0 asset-library marks as the film license |

**Recommended first Starter Set from this list:** Elephants Dream, Sintel, Tears of Steel, Cosmos Laundromat, Sprite Fright. All five have spoken scenes. Sintel and Elephants Dream even publish official voice-free tracks for dubbing. Tears of Steel is live action, which is closer to what players already dub. Mute Point already ships trimmed Tears of Steel and Sprite Fright clips (`public/clips/ATTRIBUTION.md`).

Studio's remixing page: "Blender Studio content is generally released under Creative Commons Attribution License (CC-BY), with copyright © Blender Foundation. Each asset published on the Blender Studio website is presented with a text snippet specifying the license." (https://studio.blender.org/remixing/)

### 4.3 Agent 327 is CC BY-ND: do not ship trimmed derivatives

Official about page (https://studio.blender.org/projects/agent-327/pages/about/):

> Agent 327: Operation Barbershop is released under CC-BY-ND license.
> Share — copy and redistribute the material in any medium or format for any purpose, even commercially.
> No Derivatives — If you remix, transform, or build upon the material, you may not distribute the modified material.

A Mute Point Clip is a trimmed, line-timed, dialogue-muted derivative. Shipping that cut would distribute modified material, which ND forbids. An unaltered full-film copy could be redistributed with attribution, but that is not a Starter Set Clip. Internet Archive items also list CC BY-ND 4.0 **[secondary]** (https://archive.org/details/agent327operationbarbershop).

### 4.4 Sources that look free and are not safe to ship

**DNL demo cartoons are not cleared for a 2026 Starter Set.**

The demo index includes `popeye-who-are-you`, `popeye-sindbad`, `popeye-sindbad-2`, `sailor-end-scene`, and `sailor-whatcha-doing` [DNL-Demo]. Credits on the manifests:

- "Library of Congress - Popeye the Sailor Meets Sindbad the Sailor [1936]" (https://dubnightlive.com/demo-r/20261209-161824/clips/popeye-who-are-you/clip.json)
- "I Wanna Be a Sailor (1937) - A Merrie Melodies cartoon directed by Tex Avery and produced at the Warner Bros" (https://dubnightlive.com/demo-r/20261209-161824/clips/sailor-whatcha-doing/clip.json)

A Library of Congress credit is not a public-domain determination. loc.gov item pages returned a Cloudflare challenge to this environment. Duke's 2026 note says works from **1930** entered the US public domain on 1 January 2026 (https://cspd.law.duke.edu/publicdomainday/2026). 1936 and 1937 films are later than that. Copyright Office: for works first published prior to 1978, "the term will vary depending on several factors" (https://www.copyright.gov/help/faq/faq-duration.html). This pass did not find a primary renewal record showing either title lapsed. Do not ship them.

**1930 dialogue films named by Duke** include *All Quiet on the Western Front*, *Animal Crackers*, *The Blue Angel*, *Anna Christie*, and *Murder!* (same Duke page). Those titles are US public domain by term. This pass did **not** verify a specific official download URL or a clean dialogue extract for each one, so they are a pool to check, not a ready Starter Set list. Duke also warns that later restorations can add copyrighted material, and that music in a film can have a different term.

**His Girl Friday (1940)** and **Night of the Living Dead (1968)** are widely treated as US public domain on Commons for non-renewal and missing notice **[secondary]** (https://commons.wikimedia.org/wiki/File:His_Girl_Friday_(1940).webm, https://commons.wikimedia.org/wiki/File:Night_of_the_Living_Dead_(1968).webm). Confirm those claims against Copyright Office records before shipping. Both are feature-length, so a Starter Set would ship short excerpts.

**Sita Sings the Blues** is not a clean ship. Nina Paley's site says she waived copyright and later marked the film CC0 (https://www.sitasingstheblues.com/, https://www.sitasingstheblues.com/license.html). The license page also says "Some of the songs in Sita Sings the Blues are not free" and that those song licenses "only allow you to listen to these songs in the context of the original film." Do not ship excerpts unless the chosen scene contains none of the restricted songs.

**NASA footage** is a poor Starter Set source. 17 U.S.C. § 105 says "Copyright protection under this title is not available for any work of the United States Government" (https://www.copyright.gov/title17/92chap1.html#105). NASA's own guidelines are narrower: content is "generally … not subject to copyright in the United States," usable "for educational or informational purposes," and commercial use must not convey endorsement (https://www.nasa.gov/nasa-brand-center/images-and-media/). NASA video is also rarely scripted dialogue.

**GameBanana packs and DNL Workshop clips** are player redistributions of commercial scenes. A CC tag on the pack does not license *Shrek* or *Digimon*. Do not ship them.

**Prelinger Archives** (https://archive.org/details/prelinger) is a known ephemeral-film collection, but the collection page did not return usable item-level license text in this session. Treat individual titles as candidates only after checking that item's rights statement.

### 4.5 Practical Starter Set list

Legally shippable dialogue sources with a usable download path today:

1. **Elephants Dream** — CC Attribution (official). Download: https://orange.blender.org/download/. Dialogue: yes. Web redistribution: yes, with attribution. Optional official voice-free track.
2. **Sintel** — CC BY 3.0 (official). Download: https://durian.blender.org/download/. Dialogue: yes, with official English subtitles. Web redistribution: yes, with attribution. Optional official voice-free track.
3. **Tears of Steel** — CC BY 3.0 (official). Download: https://mango.blender.org/download/. Dialogue: yes, with official English subtitles. Web redistribution: yes, with attribution. Watch actor personality rights.
4. **Cosmos Laundromat: First Cycle** — CC BY 3.0 on the Gooseberry site; CC BY 4.0 on the Studio 2K asset. Dialogue: yes. Web redistribution: yes, with attribution.
5. **Sprite Fright** — Creative Commons Attribution on the official about page; Studio default CC BY 4.0. Dialogue: yes. Web redistribution: yes, with attribution. Some scenes are 16+.
6. **Charge** — CC BY on Studio script asset, Commons, and Studio default terms. Dialogue: likely, not measured. Confirm the film file before shipping.

Hold until US public-domain status is confirmed from a primary record, or until a verified download exists:

7. **His Girl Friday** (1940) — Commons/IA claim PD for non-renewal. Dialogue: yes.
8. **Night of the Living Dead** (1968) — Commons claim PD for missing notice. Dialogue: yes.
9. **1930 features named by Duke**, including *Animal Crackers* and *All Quiet on the Western Front* — US PD by term. Need a verified download and a short dialogue excerpt.

Do not ship: commercial GameBanana or Workshop clips; DNL's 1936 Popeye and 1937 Merrie Melodies demo cartoons; trimmed Agent 327; *Sita Sings the Blues* scenes that include the restricted songs; NASA footage as a dialogue library; Big Buck Bunny as a dialogue scene.

---

## 5. Why streamer clips and movie rips cannot be shipped, even though community packs exist

Community packs exist because **someone else** is hosting or passing around files the original games do not ship. That does not give Mute Point a license.

1. **The rights stay with the film, show, or streamer.** The Shrek pack itself says the footage, characters, music, and dialogue remain with DreamWorks (https://gamebanana.com/apiv11/Mod/700345/ProfilePage). A GameBanana CC BY-NC-ND tag covers the uploader's pack work, not the movie.
2. **YouTube does not grant a download-and-redistribute license.** Users "may view or listen to Content for your personal, non-commercial use." The terms forbid reproducing, downloading, distributing, or altering Content except as the Service expressly authorizes or with written permission from YouTube and the rights holders (https://www.youtube.com/t/terms). Other users get a license to use uploaded Content "only as enabled by a feature of the Service (such as video playback or embeds)." YouTube Clips are a viewing feature, not a pack license (https://support.google.com/youtube/answer/10332730).
3. **Twitch clips are the same shape.** Twitch takes a license to use User Content on Twitch; that license is not a grant to third-party games to download and rehost clips (https://legal.twitch.com/en/legal/terms-of-service/). Twitch also runs a DMCA process for infringing posts. A streamer clip of a movie still contains the movie. A streamer clip of the streamer's own face and voice still belongs to the streamer, and DNL's EULA separately forbids content that "infringes intellectual property or personality rights" [DNL-EULA] §4.2.
4. **Discord is a chat host, not a clip license.** Discord requires users not to infringe others' intellectual property and runs a copyright complaint process (https://discord.com/terms). Files passed around in a server are still someone else's video.
5. **TCV can stay silent because it does not host the packs.** Players download from GameBanana and load local folders [TCV-Itch], [TCV-QA comments]. Mute Point would be sending the video to browsers.
6. **DNL can host Workshop clips only by putting Valve in the middle and making uploaders warrant rights** [DNL-EULA] §4.1, SSA §6.D. The catalog is still full of commercial scenes. That is notice-and-takedown on a platform, not a finding that the clips are licensed. Mute Point has no Valve Workshop.
7. **Fair use is not a Starter Set plan.** Shipping recognizable scenes as the product's built-in library is the use copyright's exclusive rights cover (§ 106). The Copyright Office says there is no formula that makes a given clip length automatically fair (https://www.copyright.gov/fair-use/).

"We're just doing what The Choicer Voicer does" is accurate for **player-supplied local files**. It is not accurate for **Mute Point serving Shrek, SpongeBob, or an IShowSpeed clip from its own servers**.

---

## 6. Recommendation for Mute Point

Keep ADR 0004. Ship a Starter Set of trimmed dialogue Clips from CC BY Blender films (Elephants Dream, Sintel, Tears of Steel, Cosmos Laundromat, Sprite Fright), with the required attribution on every Clip. Do not ship Agent 327 trims. Do not ship GameBanana, Workshop, YouTube, or Twitch rips, even as a "community pack import." Let the Host load a local video for one Room, keep that video off Mute Point storage when the architecture allows, and delete it when the Room ends. If a public Workshop ever stores player videos, treat Mute Point as the host: require a rights warranty, run notice-and-takedown, and register a DMCA agent before launch. Expect the Workshop to fill with the same commercial scenes the other catalogs already have.

---

## 7. Not verified

- Reddit discussion of clip sources. HTML for r/TheChoicerVoicer loaded; JSON and old.reddit returned 403.
- An official TCV or DNL Discord. Guessed invite URLs did not resolve to a named server. Official TCV pages do not link Discord.
- Whether Blender Studio's Sprite Fright about-page "Attribution 1.0" wording is a template leftover. Studio terms and DNL credits say CC BY 4.0; derivatives are allowed either way.
- Charge's finished-film asset license line. Script asset, Commons, and Studio default terms all point to CC BY; the credits page did not print a license.
- How much spoken dialogue *Charge* actually contains.
- Copyright Office renewal records for *His Girl Friday*, *Night of the Living Dead*, the 1936 Popeye title, and the 1937 Merrie Melodies title.
- A specific official download URL for each 1930 feature named by Duke.
- Whether GameBanana is endorsed by YeahMaybe. Official pages still do not link it.
- Non-US copyright status of the public-domain films. Duke and Commons both warn that other countries differ.
- Library of Congress item pages for the Popeye demo credit. loc.gov returned a Cloudflare challenge.
