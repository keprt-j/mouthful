# Research: Quiplash 3 layout and composition for a clay party UI

Researched 2026-12-26. Mute Point’s owner wants the interface to look like claymation / **Quiplash 3**, and says the current prototype is wrong because **everything is centered**. [claymation-ui.md](./claymation-ui.md) already covers materials, fonts, and production method. This note covers **layout and composition**: where titles, prompts, cards, player pieces, and buttons sit, how the swirl backdrop is used, what moves, and which rules Mute Point can follow without copying Jackbox assets.

Every claim cites a URL. **[secondary]** marks fan wikis and other non-owner pages. **Inspection** means I looked at a first-party image or a frame extracted from a first-party video and describe what is visible. Built-in web search and fetch were unavailable in this session, so discovery used direct `curl` of official URLs, Steam’s appdetails API, YouTube downloads of the official teaser and Pack 7 trailer, and Jackboxpedia only as a secondary gallery host. No copyrighted images were copied into the repo.

### Scope correction

Quiplash 3 is in **The Jackbox Party Pack 7** (2020). Sources: Jackbox’s Quiplash 3 page ([Q3]), Pack 7 page ([PP7]), and Steam appdetails ([STEAM-API]). This note does not re-argue materials. It asks how those clay screens are **arranged**.

---

## Source keys

| Key | URL | Role |
|---|---|---|
| **[Q3]** | https://www.jackboxgames.com/games/quiplash-3 | Official game page, copy, and screenshot set |
| **[PP7]** | https://www.jackboxgames.com/games/packs/the-jackbox-party-pack-7 | Official pack page |
| **[STEAM]** | https://store.steampowered.com/app/1211630 | Official Steam listing and screenshots |
| **[STEAM-API]** | https://store.steampowered.com/api/appdetails?appids=1211630 | Screenshot and movie URLs |
| **[BLOG-PACK7]** | https://www.jackboxgames.com/blog/were-making-the-jackbox-party-pack-7 | Pack announcement; no layout spec |
| **[BLOG-Q3]** | https://www.jackboxgames.com/blog/quiplash-3-is-coming-this-fall-to-the-jackbox-party-pack-7 | Quiplash 3 announcement; no layout spec |
| **[BLOG-OUT]** | https://www.jackboxgames.com/blog/the-jackbox-party-pack-7-is-out-now-on-playstation4-xbox-one-nintendo-switch-pc-mac-more | Launch post: phones as controllers, Jackbox.tv |
| **[BLOG-A11Y]** | https://www.jackboxgames.com/blog/new-accessibility-features-in-the-jackbox-party-pack-7 | Motion sensitivity; room code read aloud |
| **[TEASER]** | https://www.youtube.com/watch?v=e9-km3Ie9lg | Official Quiplash 3 teaser, Jackbox Games channel |
| **[TRAILER]** | https://www.youtube.com/watch?v=1Gzz6lu688U | Official Pack 7 trailer, Jackbox Games channel |
| **[JTV]** | https://jackbox.tv/ | Official join page: phone/tablet/laptop browser |
| **[WIKI]** | https://jackbox.wiki/wiki/Quiplash_3 | **[secondary]** gallery of menu and lobby stills |

Official stills inspected (Jackbox CMS / Shopify / Steam CDN):

- Splash: https://cms-assets.jackboxgames.com/large_quip3_splash_8ff2533558.jpg
- Mobile splash crop: https://cms-assets.jackboxgames.com/large_quip3_splash_mobile_7204f10f94.jpg
- Wide key art: https://cms-assets.jackboxgames.com/quip3_key_wide_afab470bda.png
- Title tile: https://cms-assets.jackboxgames.com/large_quiplash_3_tile_1108030fb4.png
- Wordmark: https://cms-assets.jackboxgames.com/large_quip3_wordmark_08d440beb8.png
- Grab 01 Thriplash reveal: https://cms-assets.jackboxgames.com/large_quip_grab_01_cdbc9fb48d.jpg
- Grab 02 waiting / answers-in: https://cms-assets.jackboxgames.com/large_quip_grab_02_c8b3f66ee9.jpg
- Grab 03 winner: https://cms-assets.jackboxgames.com/large_quip_grab_03_0bed5ccbb9.jpg
- Grab 04 results: https://cms-assets.jackboxgames.com/large_quip_grab_04_4ec0d84a03.jpg
- Pack 7 grab of waiting row: https://cms-assets.jackboxgames.com/large_quip_grab_6d527afac7.jpg
- Round 2 results: https://cdn.shopify.com/s/files/1/2324/9547/files/Q3_Round2_Answer_03.png
- Steam title: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1211630/ss_c89e2f32d8ff2a702c75fdc0a6f1fb214ede975e.1920x1080.jpg
- Steam vote: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1211630/ss_c508b8c68753ba872d64181c75c5c103838ceab6.1920x1080.jpg
- Steam results: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1211630/ss_fcf663fd157d91452b068b271807f5d4ea635ee9.1920x1080.jpg
- Steam Thriplash reveal: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1211630/ss_8f5269b241de21b66fda22c17a169d035fb62243.1920x1080.jpg
- Steam Thriplash vote: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1211630/ss_3ea8a804414d68cc9f0fc2ee3776151dbee7aa0d.1920x1080.jpg

Steam extras on the same listing include a short Quiplash 3 loop (inspection of https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1211630/extras/050755f28e208ab93928202fc58f9a4d.mp4). Other Pack 7 screenshots on [STEAM] are different games and are not used as Quiplash 3 layout evidence.

---

## Direct answer

Official Quiplash 3 stills do **not** show a clay party UI in which everything is centered.

The Host Screen is a **full-bleed clay scene**. The swirl fills the frame. Content sits **on** the swirl. Recurring screens split the stage: HUD in the corners, prompt in the upper third, competing answers left and right, player pieces along the bottom or beside their cards. Title cards and winner reveals **are** centered, as hero moments. Gameplay, waiting, and (on secondary menu/lobby stills) navigation are staged and asymmetric.

A prototype that stacks logo, prompt, cards, players, and buttons in one centered column does not match the official Quiplash 3 Host Screen.

Jackbox’s own pages never publish a layout spec. The layout findings below come from inspecting official pictures and trailer frames, plus secondary menu/lobby stills that match the same art.

---

## 1. Host Screen layout patterns

Jackbox describes Quiplash 3 as a joke-writing game for 3–8 players: answer prompts, vote head-to-head, then Thriplash ([Q3], [PP7]). The pages do not say where anything sits. The official pictures do.

### 1.1 Title / attract screen: logo as a centered object on the swirl

Inspection of the Steam title still and the official title tile ([STEAM] `ss_c89e2f32…`, [Q3] tile):

- The purple swirl fills the whole 16:9 frame. There is no floating panel and no margin card.
- The **QUIPLASH 3** mark sits near the optical center: two cracked clay slabs reading QUIPLASH, with a chunky **3** under them.
- The room-code bug sits in the **top-right corner**, a dark clay pill reading `jackbox.tv` over the code. It is not under the logo.
- Empty swirl remains around the mark. The logo is a sculpted object in a scene, not a header bar.

The official teaser ends on the same centered clay mark against black, then a centered line of plain type, “Coming this fall in The Jackbox Party Pack 7” (inspection of frames from [TEASER]). That end card is marketing, not the in-game Host Screen.

**Rule visible here:** a title sting may be centered. That is one screen, not the whole UI.

### 1.2 Marketing splash: pieces clustered off-center

Inspection of the official splash ([Q3]):

- Five player pieces sit in the **right half**, loosely circling the swirl’s eye.
- The **left half is empty swirl**. Nothing is mirrored.
- There is no logo, prompt, or button on this splash.

The mobile splash crop keeps the same five pieces scattered around the swirl, still not in a grid or a centered stack ([Q3] mobile splash). Wide key art places three pieces in the right two-thirds of a blue swirl, with open clay on the left ([PP7] key wide).

**Rule visible here:** player pieces are props in the scene. They occupy a region. They are not a centered icon row under a title.

### 1.3 Waiting / answers-in: timer left, code right, players on the bottom

Inspection of official grab 02 and the matching Pack 7 grab ([Q3], [PP7]):

- Green swirl fills the frame.
- A chunky clay **timer** (`79`) sits **top-left**.
- The room-code bug sits **top-right**.
- Eight player pieces stand in a **bottom band**, each on a dark name pill. The row is slightly uneven in height and spacing. It is a stage line, not a centered cluster.
- The upper two-thirds of the frame stay open swirl. There is no prompt card yet.

This is the clearest official still of “not everything in the middle.” The middle is empty on purpose.

### 1.4 Vote: prompt high, two cards left and right, instruction low

Inspection of the Steam vote still ([STEAM] `ss_c508b8c6…`):

- Timer **top-left** (`07`). Room code **top-right**.
- The prompt sits in the **upper third**, yellow, centered as a headline, with no clay box behind it. It is painted onto the swirl.
- Two pale clay answer slabs sit **left and right**, slightly tilted, with a small **or** diamond between them.
- The instruction “Pick your favorite on your device now!” sits **bottom-center**, white, again with no box.
- The swirl’s bright eye sits behind the gap between the cards.

A secondary still of the same vote layout matches this arrangement ([WIKI] gameplay file). The official Pack 7 trailer shows the same left/right vote after a prompt-only beat (inspection of frames from [TRAILER] around 0:14–0:15).

The Steam extra loop shows the motion of that layout: first the prompt alone on the swirl, then the left clay card, then the **or**, then the right card (inspection of frames from the Steam extra MP4 above).

**Rule visible here:** a two-choice vote is a **left/right duel**, not a vertical stack.

### 1.5 Results: same left/right cards, plus voter chips and outer player pieces

Inspection of official grab 04, the Round 2 Shopify still, and the Steam results still ([Q3], [STEAM] `ss_fcf663fd…`):

- Prompt stays in the **upper third**.
- Two answer bubbles stay **left and right**, tilted a few degrees in opposite directions.
- Small voter name chips stack along the **top edge of each bubble**, like clay tabs.
- The author’s name sits **inside** the bubble, under the answer, in a smaller colored face.
- Each author’s player piece sits at the **outer lower corner** of their bubble: left piece on the far left, right piece on the far right. The pieces are not lined up under a centered scoreboard.

**Rule visible here:** after the vote, the layout stays a split stage. Extra information (voters, authors, mascots) attaches to each side.

### 1.6 Thriplash reveal: one card, still not a UI column

Inspection of official grab 01 and the Steam Thriplash still ([Q3], [STEAM] `ss_8f5269b2…`):

- The word **QUIPLASH** is an arc of chunky 3D letters across the **top**, following a curve rather than a straight header.
- One large clay speech bubble sits near the center, holding three stacked answers and the author name.
- The author’s player piece peeks from the **lower-left of the bubble**, overlapping it.
- Room code stays **top-right**.
- The backdrop here is a darker geometric clay pattern, not the usual swirl, but the staging is the same: letters above, card in the middle, mascot attached to the card.

The Thriplash **vote** returns to the left/right pair, with the three-line answers inside each bubble (inspection of [STEAM] `ss_3ea8a804…`).

**Rule visible here:** a single reveal card may sit near center. The mascot still hangs off a corner of the card, and the HUD stays in the corner.

### 1.7 Winner: centered hero, staged with a prop

Inspection of official grab 03 ([Q3]):

- **WINNER** is an arc of white clay letters across the top center.
- The winner’s name sits on a dark pill under the word.
- The crowned player piece stands in a sculpted grey hand rising from the **bottom**.
- Room code stays **top-right**.
- The backdrop is a pink clay field with a soft vignette, not a menu column.

This screen **is** centered. It is a trophy shot. It does not describe the vote, waiting, or menu screens.

### 1.8 What the official Host Screen stills do **not** show

The official Jackbox and Steam Quiplash 3 stills I inspected do **not** include:

- the in-game main menu
- the lobby / join screen
- a scoreboard
- a phone controller

Those gaps matter. Menu and lobby layout below come from Jackboxpedia stills **[secondary]**, labelled as such. Scoreboard layout is unverified.

---

## 2. Phone / controller UI

Official sources document the **split**, not the phone layout.

- Pack 7 launch post: games support phones, tablets, and computers as controllers; players go to Jackbox.tv and enter the room code ([BLOG-OUT]).
- Steam short description: “Use phones or tablets as controllers” ([STEAM-API]).
- jackbox.tv: “Type your room code to join a Jackbox game from any phone, tablet or laptop browser. No app or download needed.” ([JTV]).
- Official vote stills tell the room to pick on **your device**, so the TV is the shared stage and the phone is the control ([STEAM] vote still).
- Pack 7 accessibility post: Talking Points slide images have alt-text that the player inspects **from the browser controller** ([BLOG-A11Y]). That confirms a separate controller surface. It does not describe Quiplash 3’s phone chrome.

I found **no official Quiplash 3 phone screenshot** on [Q3], [PP7], [STEAM], the Pack 7 blogs, the teaser, or the Pack 7 trailer. The trailer’s Quiplash 3 beats are Host Screen only (inspection of [TRAILER]).

Jackboxpedia has gallery headings for “Controller (Party Pack 7)”, but on 2026-12-26 those sections were under construction and showed placeholder art, not controller captures ([WIKI]) **[secondary]**.

**What is documented:** TV and phone are different UIs. **What is not documented from primary images:** whether the Quiplash 3 phone uses clay chrome, a centered form, or Jackbox’s generic controller. Mute Point should not copy an unseen phone layout. The Host Screen findings still apply to the shared display.

---

## 3. Text boxes, speech bubbles, and answer cards

Inspection of official vote, results, and Thriplash stills ([Q3], [STEAM]):

**Shape.** Answer cards are **speech-bubble slabs**, not rectangles. Corners are lumpy. Edges have pinch marks. A small tail points down toward the author’s side. The silhouette stays readable as a bubble even when the clay is pale lavender.

**Clay look.** The cards keep the clay treatment: cloudy surface, uneven rim, soft shadow on the swirl. They are objects sitting on the backdrop.

**Text inside.** Answer type is a narrow, slightly irregular face, dark on the pale clay, usually centered in the bubble. Long answers wrap to two or three lines and stay inside the slab. Author names sit lower in the same bubble, smaller, often in a player colour. Voter chips sit **on the top rim**, outside the answer block.

**Prompts and instructions.** Round prompts are yellow type **directly on the swirl**, with no clay box. Vote instructions are white type on the swirl. The clay box is reserved for player answers (and, on secondary lobby stills, for some status lines).

**Titles.** Round names such as QUIPLASH use extruded clay letters. Those letters are the box. They are not set inside a panel.

So: text boxes **do** keep a clay look when they are answer cards. Not every string sits in a clay box. HUD, prompts, and instructions often sit as type on the swirl, with the room-code bug as the main clay HUD plate.

Do not bake Mute Point’s Room Codes or answers into images. The official cards work because the clay is the plate and the words remain readable on top.

---

## 4. Buttons and menus

Official Jackbox and Steam Quiplash 3 stills I inspected **do not show the main menu**. The following is from Jackboxpedia gallery files **[secondary]**. I inspected those files. They match the official clay art, but they are not first-party publications.

Inspection of the Pack 7 main-menu still ([WIKI] `Quiplash_3_Main_Menu.png`):

- Split stage: **buttons on the left**, **logo on the right**.
- Buttons are lumpy clay pills of **different widths**. PLAY is the largest, orange, and highest. MAKE YOUR OWN, FEATURED CONTENT, SETTINGS, and BACK step down and inward, slightly staggered rather than locked to one x-position.
- The group is a left-hand stack, not a centered column under the logo.
- A small Select hint sits in a **bottom corner**.
- The swirl remains visible behind both columns.

The Party Starter menu still uses the same left-pills / right-logo split ([WIKI]) **[secondary]**. The Party Essentials menu keeps that split and adds a QR plate in the **lower right** ([WIKI]) **[secondary]**. Those later editions are comparison only. Pack 7 remains the reference.

Inspection of the Pack 7 lobby still ([WIKI] `Quiplash_3_Lobby.png`) **[secondary]**:

- Logo **upper left**.
- Join copy and room code **left**, under the logo.
- Eight Join slots sit in a **ring on the right**, following the swirl, not in a centered list.
- Utility icons **bottom-left**. “Read room code” **bottom-right**.
- Back control **top-left**.

If those secondary stills are accurate, Quiplash 3’s menus are the opposite of a single centered stack: actions on one side, identity or player slots on the other, utilities in corners.

Until a first-party menu capture is published, treat menu alignment as **strongly indicated, not officially screenshotted**.

---

## 5. Backdrop: swirl as the stage

Across official stills, the swirl **is the screen**.

- It bleeds to every edge. There is no outer frame and no centered app card.
- Colour changes by beat: purple title, blue vote, green wait/results, pink winner, dark Thriplash ([Q3], [STEAM]).
- Content sits **on** the clay: cards cast contact shadows; player pieces sit in the ridges; type is lit as if in the same scene.
- The swirl’s eye is often placed **behind the gap** between two answer cards, or behind the waiting row, so the empty clay is part of the composition.
- Marketing splashes leave large empty swirl on one side ([Q3] splash).

A prototype that puts a clay texture **inside** a centered rectangle, with the rest of the viewport as flat page chrome, is a different composition from Quiplash 3.

The Pack 7 trailer opens the Quiplash 3 beat on a full-frame swirl, then a mascot crossing it, then the logo assembling, then a prompt on the swirl (inspection of [TRAILER] frames around 0:10–0:14).

---

## 6. Motion: what moves, what stays still

Jackbox’s accessibility post says Quiplash 3 has a motion-sensitivity setting because “some of our games have a lot of moving parts” ([BLOG-A11Y]). That is first-party evidence of substantial motion. It is not a shot list.

From official video inspection:

**Trailer ([TRAILER]).** In the Quiplash 3 segment I sampled at 1 fps:

- A player piece slides across the swirl.
- The two QUIPLASH slabs fly in from left and right and meet; the **3** sits under them.
- A prompt appears on the swirl with no cards yet.
- Vote cards occupy left and right.
- A later beat shows one answer card sliding off while QUIPLASH stays arched above.

**Steam extra loop.** Prompt first, then left card, then **or**, then right card. The swirl stays. The cards arrive as objects.

**Teaser ([TEASER]).** Almost the whole film is a trailer parody, not UI. The clay mark appears only at the end, centered on black. Auto-captions include “this fall… like autumn what are you nuts” (captions on [TEASER]). The teaser is weak evidence for Host Screen layout.

**What stays still, from stills plus those frames:**

- Room-code bug stays top-right across title, wait, vote, results, Thriplash, and winner.
- Timer stays top-left on wait and vote.
- Prompt stays in the upper band while cards change below.
- Swirl stays as the ground, even when its colour changes.

**Unverified:** whether the swirl itself rotates continuously; whether player pieces idle-bounce; exact easing; whether animation is on twos. Stills cannot settle those.

Mute Point’s ≥ 24 FPS rule is a playback constraint, not a documented Quiplash 3 spec. See [claymation-ui.md](./claymation-ui.md).

---

## 7. Layout rules Mute Point could follow

These rules take composition from Quiplash 3. They do not copy Jackbox logos, Schmitty, player-piece designs, the Quiplash wordmark, or screenshot art. Press kit: https://www.jackboxgames.com/presskit.

1. **Treat the Host Screen as a full-bleed scene.** Backdrop to the edges. No centered app card holding the whole UI.
2. **Put persistent HUD in corners.** Status or timer top-left. Room code top-right. Keep those anchors across screens.
3. **Put the prompt in the upper third**, as type on the backdrop, not inside the same box as the answers.
4. **Stage two-choice votes left and right**, with a small divider in the gap. Do not stack the two answers in one center column.
5. **Park waiting players on a bottom stage line**, with open backdrop above them.
6. **Attach each player piece to a side or a card**, at an outer corner, rather than lining every mascot under a centered title.
7. **Reserve centering for hero beats:** title sting, single-card reveal, winner. Even then, keep the room code in the corner and let a mascot overlap the card.
8. **Split menus if Mute Point has a Host menu:** actions on one side, title or mascot on the other; vary button size by importance; stagger slightly. This menu rule is based on secondary stills until a first-party menu capture exists.
9. **Scatter lobby slots** around the backdrop rather than listing them in a centered column. Same secondary caveat.
10. **Keep clay on the plates, not on the reading.** Answer cards can be lumpy slabs. Prompts, Room Codes, and focusable labels stay real text. Do not filter the letters themselves.
11. **Let some strings sit on the swirl without a box.** Not every label needs a clay panel.
12. **Move the cards and mascots; keep HUD and prompt anchors still.** Offer a reduced-motion path, as Pack 7 does for Quiplash 3 ([BLOG-A11Y]).
13. **Keep phone UI separate.** Official sources say the phone is the controller ([BLOG-OUT], [JTV]). Design the phone for thumbs and reading. Do not assume the TV’s scattered scene is the phone layout. Official phone stills were not found.
14. **Do not ship Jackbox assets.** Composition only.

Other Pack 7 games on the same Steam page are useful contrast, not clay references. Champ’d Up uses a centered arena. Blather ’Round uses a left clue stack and a right guess field (inspection of [STEAM] screenshots 6–19). They show that Jackbox party Host Screens often split the frame. Quiplash 3 is still the required clay reference.

I did not use other clay or stop-motion games as layout evidence. Quiplash 3’s official stills were sufficient for the Host Screen, and a platformer HUD would not answer this brief.

---

## 8. Does the “do not center everything” claim hold?

**Yes, for the official Host Screen stills.**

Supported by first-party inspection:

- Waiting screen: timer left, code right, players on the bottom, empty middle ([Q3] grab 02).
- Vote and results: prompt high, answers left and right, instruction or mascots at the edges ([STEAM], [Q3] grab 04).
- Splash: pieces on the right, empty swirl on the left ([Q3] splash).
- HUD never sits in a centered stack under the logo.

Qualified:

- Title, Thriplash reveal, and winner **are** centered hero compositions.
- Prompts and some instructions are **center-aligned type** in the upper or lower band. Centered type is not the same as centering every object.
- Main menu and lobby asymmetry is visible on Jackboxpedia stills **[secondary]**, not on the official screenshot sets I could retrieve.

The owner’s complaint matches the official gameplay stills. A clay Quiplash-like Host Screen can center a title or a winner and still keep votes, waiting, HUD, and player pieces off a single middle column.

---

## Unverified

- Official Quiplash 3 **main menu** and **lobby** screenshots. Layout of those screens above is from Jackboxpedia **[secondary]**.
- Official Quiplash 3 **phone / controller** screenshots. Jackbox documents phones as controllers; it does not publish the phone layout on the pages retrieved here. Jackboxpedia’s controller gallery was under construction on 2026-12-26.
- **Scoreboard** layout. No official still inspected.
- Exact pixel positions, safe areas, and TV overscan. Descriptions are from 1920×1080 Steam stills and 1000×563 Jackbox grabs.
- Whether the swirl continuously animates, and the exact motion curves.
- Whether Quiplash 3 animates on twos. Same gap as [claymation-ui.md](./claymation-ui.md).
- Whether later editions (Party Starter, Party Essentials) changed Pack 7 layout. Secondary stills look close, with extra QR / settings chrome.
- jackboxgames.com/how-to-play returned a shell with no Quiplash 3 body text in the HTML I fetched. Support articles on support.jackboxgames.com returned 403.
- Steam extras are short 600×200 store loops, useful for card entrance order, weak for full-frame HUD.
- Pack 7 trailer download succeeded only as 360p WebM; layout is readable, fine type is not.
