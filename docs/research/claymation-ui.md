# Research: a claymation-style interface for Mute Point

Researched 2026-12-26. The owner wants Mute Point to look like claymation and cited **Quiplash 3**. This note records what that look actually is, which web techniques can approach it, and three prototype directions that fit the constraints already agreed: no generative AI for art, voices or music; animation at or above 24 FPS; no sideways scrolling on phones; visible focus rings; every colour from `src/app/tokens.css`.

Every claim cites a URL. **[secondary]** marks fan wikis, reviews, and other non-owner pages. **Inspection** means I looked at a first-party image or video frame and describe what is visible; that is evidence of the look, not of the production method. Built-in web search was unavailable, so discovery used Bing HTML, YouTube search pages, and direct fetches of official URLs.

### Correction to the brief

Quiplash 3 is in **The Jackbox Party Pack 7** (released October 2020), not Party Pack 9. Pack 9 (2022) contains Fibbage 4, Roomerang, Junktopia, Nonsensory and Quixort. Sources: Jackbox’s Quiplash 3 page (https://www.jackboxgames.com/games/quiplash-3), Pack 7 page (https://www.jackboxgames.com/games/packs/the-jackbox-party-pack-7), Pack 9 page (https://www.jackboxgames.com/games/packs/the-jackbox-party-pack-9), Steam listing for Pack 7 (https://store.steampowered.com/api/appdetails?appids=1211630), and Wikipedia’s pack table (https://en.wikipedia.org/wiki/The_Jackbox_Party_Pack) **[secondary]**.

---

## 1. What Quiplash 3’s look actually is

### 1.1 What Jackbox Games has published

Jackbox’s own pages describe Quiplash 3 as a joke-writing party game and do **not** describe the art pipeline. The game page, Pack 7 announcement posts, the launch post, and the accessibility post never say clay, stop-motion, sculpture, fingerprints, or 12 fps:

- https://www.jackboxgames.com/games/quiplash-3
- https://www.jackboxgames.com/blog/were-making-the-jackbox-party-pack-7
- https://www.jackboxgames.com/blog/quiplash-3-is-coming-this-fall-to-the-jackbox-party-pack-7
- https://www.jackboxgames.com/blog/the-jackbox-party-pack-7-is-out-now-on-playstation4-xbox-one-nintendo-switch-pc-mac-more
- https://www.jackboxgames.com/blog/new-accessibility-features-in-the-jackbox-party-pack-7

The Pack 7 accessibility post does say Quiplash 3 has a **motion sensitivity** setting because “some of our games have a lot of moving parts” (https://www.jackboxgames.com/blog/new-accessibility-features-in-the-jackbox-party-pack-7). That is first-party evidence of substantial motion, not of frame rate or medium.

The official teaser is on Jackbox’s YouTube channel: “Quiplash 3 Official Teaser | The Jackbox Party Pack 7” (https://www.youtube.com/watch?v=e9-km3Ie9lg; oEmbed confirms the channel: https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=e9-km3Ie9lg&format=json). The Pack 7 trailer is “The Jackbox Party Pack 7 | Official Trailer” (https://www.youtube.com/watch?v=1Gzz6lu688U). Neither description explains how the art was made.

The press kit offers a Dropbox of visual assets and does not describe the Quiplash 3 process (https://www.jackboxgames.com/presskit). I did not find a GDC Vault talk, art-director interview, or Jackbox post that states whether the game uses photographed clay, 3D clay shaders, or 2D illustration. Those absences are themselves a finding: **the production method is unverified from primary developer sources I could retrieve.**

Jackboxpedia, a fan wiki **[secondary]**, lists the Quiplash 3 design team as Warren Arnold (director), Luke Cody (producer), Tom Gottlieb (lead editorial), Pascal Pochol (lead gameplay engineer), **David Innis (art director)**, Andy Poland (audio lead), Lena Guerrero (lead Jackbox.TV engineer) and Steve Pakal (QA lead) (https://jackbox.wiki/wiki/Quiplash_3). I could not confirm those credits on a Jackbox Games page. Steam screenshots use those first names as sample players (inspection of https://store.steampowered.com/app/1211630), which is consistent with the fan list but is not a credit roll.

### 1.2 What the official pictures show

I inspected first-party stills from Jackbox’s Quiplash 3 page and Steam, plus Jackboxpedia gallery files that match those stills.

**In-game Host Screen (clay look).** Official screenshots show a modelled, lit, tactile world rather than flat cartoon drawing:

- A swirling, ridged purple or green backdrop with tool-like grooves, as if a slab of clay was smeared in spirals. Example: https://cms-assets.jackboxgames.com/large_quip3_splash_8ff2533558.jpg and Steam shot https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1211630/ss_c508b8c68753ba872d64181c75c5c103838ceab6.1920x1080.jpg
- Soft, slightly irregular 3D player pieces (rounded blocks, drops, blobs) with simple faces, sitting in the swirl with contact shadows. Same splash and https://cms-assets.jackboxgames.com/large_quip_grab_02_c8b3f66ee9.jpg
- Speech-bubble cards that look like pressed clay: uneven edges, cloudy surface variation, small pinch marks at the corners. Example: https://cdn.shopify.com/s/files/1/2324/9547/files/Q3_Round2_Answer_03.png
- Extruded display type with chips, cracks and clay texture: the “QUIPLASH 3” slabs and the chunky “QUIPLASH” letters. Title tile: https://cms-assets.jackboxgames.com/large_quiplash_3_tile_1108030fb4.png. Round card: https://cms-assets.jackboxgames.com/large_quip_grab_01_cdbc9fb48d.jpg
- Studio lighting: a bright key, darker falloff into the swirl, soft shadows under pieces. Winner screen with a sculpted grey hand: https://cms-assets.jackboxgames.com/large_quip_grab_03_0bed5ccbb9.jpg
- Menu buttons as lumpy clay pills on the same swirl: Jackboxpedia gallery file matching the in-game menu, https://jackbox.wiki/w/images/5/5b/Quiplash_3_Main_Menu.png **[secondary host; image matches official art]**
- Lobby with the same swirl, clay logo, and simple player markers: https://jackbox.wiki/w/images/c/c5/Quiplash_3_Lobby.png **[secondary host]**

On those stills I can see cloudy surface variation and irregular silhouettes. I cannot confirm individual fingerprint ridges at the screenshot resolution Jackbox publishes. Thumb marks and fingerprints are a common claymation cue, but they are **not verified** as a named Quiplash 3 technique.

**The teaser is a different joke.** Frames from the official teaser (downloaded from https://www.youtube.com/watch?v=e9-km3Ie9lg) open as a grim “makers of…” epic: ranks of armoured figures, fire, a mock quote card. Near the end, two ordinary cats sit in a miniature ruined landscape; one cat is batted into a top hat. Then the clay Quiplash 3 logo appears. Auto-captions include the punchline “this fall… like autumn what are you nuts” (captions on the same YouTube URL). The cats read as photographic animals composited into a set, not as clay puppets (inspection of teaser frames). So the marketing film is a trailer parody; the **game UI** is the clay world.

**What this is not.** Other Pack 7 games on the same Steam page are flat 2D cartoons (The Devils and the Details, Champ’d Up). Quiplash 3 is the clay one. Pack 9’s Junktopia is a different handmade-junk idea and was not the cited reference.

### 1.3 Photographed clay, 3D clay, or 2D?

From pictures alone, the in-game art is **dimensional**: extruded letters, modelled characters, perspective, and lighting that changes across a swirl. That rules out a purely flat 2D illustration of the kind Pack 7 uses elsewhere.

It does **not** settle photographed stop-motion versus 3D rendered to look like clay:

- Photographed clay would show real fingerprints, dust, and frame-to-frame jitter. I could not inspect shipped game files.
- 3D clay would show consistent topology, reusable rigs, and colourways of the same swirl. The repeating swirl, recolourable backdrops (purple, green, blue across screenshots), and identical character sculpts in different colours are easier to produce in 3D, but that is an inference, not a Jackbox statement.
- The official teaser’s 30 fps encode (ffprobe of YouTube format 134) does not reveal the game’s animation cadence. Compression makes consecutive frames differ even when art is held.

**Stepped 12 fps animation is unverified.** Classic stop-motion is often shot “on twos” (12 unique poses per second held for two frames of a 24 fps film). I found no Jackbox source that says Quiplash 3 does this. The owner’s request for ≥ 24 FPS is a playback constraint for Mute Point, not a documented Quiplash 3 spec.

### 1.4 Visual traits to steal (without copying Jackbox assets)

From the official stills, the readable recipe is:

1. One sculpted backdrop, not a flat fill: ridges, swirls, cloudy colour.
2. UI chrome as lumpy solids: pills, bubbles, slabs, with uneven edges.
3. Soft studio light and contact shadows, not hard Material drop-shadows.
4. Chunky display type that looks pressed or carved, plus a plainer face for answers.
5. Simple mascot pieces with faces, used as players, not as decoration only.
6. Saturated clay colours that change by round, while type stays high-contrast.

Mute Point must not ship Jackbox art, logos, Schmitty, or the Quiplash wordmark. Those are Jackbox Games’ assets (press kit: https://www.jackboxgames.com/presskit).

---

## 2. Techniques for a clay look on the web

Mute Point is Next.js on Vercel, with a Host Screen and phone Players (`docs/adr/0001-browser-party-game-with-phone-players.md`). Text must stay real DOM text so Room Codes, prompts and focus rings work. Colours must come from `src/app/tokens.css`. I did **not** benchmark these techniques on phones; runtime notes below are from the tool docs, not from measured FPS.

### 2.1 Real clay, photographed or stop-motion

**Workflow.** Dragonframe describes itself as “the industry standard for stop motion animation software” used by studios including LAIKA (https://www.dragonframe.com/). A photographed UI kit would mean sculpting physical pieces, lighting them, shooting stills or short loops, cutting out backgrounds, and exporting PNG sequences.

**Cost.** Dragonframe’s download product page lists **US$295** (sale price US$235 on the day I fetched it): https://www.dragonframe.com/product/dragonframe-download/. That is software only. Clay, armature, camera, lights and labour are extra. I found no first-party day-rate for a UI kit.

**Fidelity.** Highest physical truth: real fingerprints, real chips, real light.

**Runtime on phones.** Playback of PNG/WebP sequences or video is cheap compared with real-time 3D, if the files are small. Large sprite sheets are a download and memory cost.

**Pipeline effort.** Highest. Every new button shape is a reshoot. Recolouring to Mute Point tokens means either painting many colourways or grading photos, which fights “colours come from one tokens file.”

**Accessibility.** Fine if chrome is images and labels stay HTML. Canvas-only UI would fail MDN’s canvas accessibility warning (https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API).

**Licensing.** Photographs you take are yours. Dragonframe is commercial software (store: https://www.dragonframe.com/store/). Do not use Jackbox screenshots as assets.

**Fit.** Poor for a quick prototype. Strong as a later hero asset (logo sting, Host Screen bumper) if someone on the team can sculpt.

### 2.2 Blender: sculpt, clay shaders, rendered sprites

**Sculpting.** Blender’s sculpt brushes follow the mesh surface in 3D (https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/sculpt_paint/sculpting/introduction/brush.rst). That is the digital equivalent of pushing clay.

**Clay shading.** The Subsurface Scattering node is documented for materials “such as skin, wax, marble, milk,” where light penetrates and softens shadows (https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/render/shader_nodes/shader/sss.rst). Principled BSDF combines diffuse, subsurface, coat and sheen; sheen can “simulate dust on arbitrary materials” (https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/render/shader_nodes/shader/principled.rst). Noise Texture is fractal Perlin noise for surface breakup (https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/render/shader_nodes/textures/noise.rst). The Bump node turns a height texture into perturbed normals (https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/render/shader_nodes/displacement/bump.rst). Together those nodes can fake cloudy clay, tool marks and soft wax without a photo.

**Rendering UI pieces.** Cycles Film → Transparent renders the background transparent for compositing (https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/render/cycles/render_settings/film.rst). PNG supports alpha; JPEG does not (https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/files/media/image_formats.rst). EEVEE is the realtime engine and can also make final renders (https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/render/eevee/index.rst). Frame rate is a render setting (https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/render/output/properties/format.rst). A turntable or idle loop can be a PNG sequence or a video; WebM is a delivery format the project already uses for clips (`README.md`).

**glTF.** Blender’s glTF 2.0 exporter is enabled by default and writes meshes, Principled materials, PNG/JPEG textures, and animation (https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/addons/scene_gltf2.rst). Khronos describes glTF as a runtime 3D delivery format (https://www.khronos.org/gltf/). Three.js loads glTF 2.0, including clearcoat, sheen and transmission extensions (https://threejs.org/docs/pages/GLTFLoader.html).

**Fidelity.** Very high if a person sculpts. This is the closest legal way to get Quiplash 3’s dimensional clay without photographing clay.

**Runtime on phones.** Pre-rendered PNG/WebP/WebM is cheap at runtime. Live glTF on every phone is a different budget (see 2.3).

**Pipeline effort.** Medium to high: sculpt, shade, light, render, compress. Recolouring still needs either many renders or CSS tinting of neutral clay, which can muddy the look.

**Accessibility.** Best pattern: rendered chrome as decorative images; labels, inputs and focus rings stay DOM.

**Licensing.** Blender is GPL, but “the GPL only applies to the Blender application and **not** the artwork you create with it” (https://projects.blender.org/blender/blender-manual/raw/branch/main/manual/getting_started/about/license.rst). blender.org itself returned 403 to this environment; the manual page is the Blender project’s own text.

### 2.3 Three.js and React Three Fiber: real-time clay

**Materials.** Three.js `MeshPhysicalMaterial` documents **diffuse roughness** as producing “the flatter appearance and enhanced backscattering of rough diffuse surfaces such as **clay**, concrete, and unpolished materials.” Sheen is for cloth; clearcoat is for car paint and wet surfaces. The same page warns the material “has a higher performance cost, per pixel, than other three.js materials” (https://threejs.org/docs/pages/MeshPhysicalMaterial.html). Source comments match: https://raw.githubusercontent.com/mrdoob/three.js/dev/src/materials/MeshPhysicalMaterial.js.

**Subsurface.** Three.js ships a WebGPU example titled “SSS / Fast subsurface scattering” (https://threejs.org/examples/webgpu_materials_sss.html). That is an approximation, not photographed wax.

**Post-processing.** `EffectComposer` chains full-screen passes and “can only be used with WebGLRenderer” (https://threejs.org/docs/pages/EffectComposer.html). Extra passes cost fill rate on phones.

**React Three Fiber.** R3F is a React renderer for Three.js (https://r3f.docs.pmnd.rs/getting-started/introduction). Its performance page says a WebGL loop at 60 fps drains batteries and recommends `frameloop="demand"` when the scene can rest (https://r3f.docs.pmnd.rs/advanced/scaling-performance). Mute Point’s ≥ 24 FPS rule still allows on-demand rendering when nothing is moving.

**Fidelity.** High for a few hero objects on the Host Screen. Weak as the only UI on a cheap phone: lighting, SSS and post-processing fight battery and thermal limits.

**Runtime on phones.** Highest of the options here. Keep it off Player phones unless a prototype proves otherwise.

**Pipeline effort.** Medium if Blender glTF already exists; high if materials must be tuned in the browser.

**Accessibility.** A canvas is a bitmap; MDN says canvas content is not exposed like semantic HTML and text in canvas scales poorly (https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API). Overlay real HTML for every control.

**Licensing.** Three.js is MIT (https://raw.githubusercontent.com/mrdoob/three.js/dev/LICENSE). React Three Fiber is MIT (https://raw.githubusercontent.com/pmndrs/react-three-fiber/master/LICENSE).

### 2.4 Pure CSS and SVG

**Wobbly edges.** MDN’s `<feTurbulence>` “creates an image using the Perlin turbulence function” for textures such as clouds or marble (https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feTurbulence). `<feDisplacementMap>` shifts pixels of one image using another; MDN’s own example chains turbulence into displacement to warp a circle (https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feDisplacementMap). The same primitives are in the Filter Effects spec (https://www.w3.org/TR/filter-effects-1/). CSS `filter` can apply an SVG filter by URL (https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/filter). Applied to a button’s background shape, this gives clay-like uneven edges. Applied to the text itself, it hurts reading; keep the filter on a decorative layer.

**Soft clay depth.** `box-shadow` supports inset shadows, blur and spread (https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/box-shadow). Inset plus a short outer shadow reads as a pressed lump. Colours must still be token values.

**Noise.** An SVG turbulence tile, or a hand-painted / Blender-baked noise PNG, can sit as a repeating background. That is procedural or hand-made, not generative AI.

**Stepped motion.** See section 3.

**Fidelity.** Medium. CSS clay reads as “handmade UI,” not as Quiplash 3’s lit 3D swirl. Combined with one or two rendered hero images, it can get close on the Host Screen.

**Runtime on phones.** Cheap if filters are static and limited to a few elements. Animating `feDisplacementMap` every frame is the expensive case; I did not measure it. Prefer `transform` and `opacity` for motion: web.dev’s animation guide says those are the properties to animate for performance (https://web.dev/articles/animations-guide).

**Pipeline effort.** Lowest. Fits the current Next.js + CSS app (`src/app/globals.css`, `src/app/tokens.css`).

**Accessibility.** Best of the five: text stays DOM, `:focus-visible` stays available (the app already keeps a 3px ring in `globals.css`). WCAG 2.2 requires a visible keyboard focus indicator (https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html). Reflow / no two-axis scrolling is WCAG 1.4.10 (https://www.w3.org/WAI/WCAG22/Understanding/reflow.html). Honour `prefers-reduced-motion` (https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion); Pack 7’s motion-sensitivity setting is the Jackbox analogue.

**Licensing.** SVG and CSS are web standards. No extra asset licence.

### 2.5 Canvas and WebGL 2D

MDN: the Canvas API draws 2D graphics; WebGL uses the same `<canvas>` for hardware-accelerated 2D and 3D (https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API). PixiJS is an MIT-licensed 2D WebGL library (https://raw.githubusercontent.com/pixijs/pixijs/dev/LICENSE).

**Fidelity.** Good for sprite animation and particles. Clay lighting still has to be painted into the sprites.

**Runtime.** Fine for a Host Screen toy; a full canvas UI on phones repeats the accessibility problem.

**Pipeline.** Needs a sprite or drawing pipeline anyway.

**Accessibility.** Same MDN warning: do not put significant content only on canvas.

**Licensing.** Canvas/WebGL are standards. PixiJS is MIT if used.

### 2.6 Comparison

| Technique | Visual fidelity | Phone runtime | Pipeline | Text stays DOM | Licence |
|---|---|---|---|---|---|
| Photographed clay | Highest physical | Cheap playback if files are small | Highest | Yes, if chrome is images | Your photos; Dragonframe commercial |
| Blender renders | High, closest to Quiplash 3 stills | Cheap playback | Medium–high | Yes, overlay HTML | Blender GPL; art is yours |
| Three.js / R3F live | High for heroes | Costly; keep off phones first | Medium | Only with HTML overlay | MIT |
| CSS / SVG | Medium, “handmade UI” | Cheap if filters stay static | Lowest | Yes | Standards |
| Canvas / Pixi 2D | Medium–high sprites | Fine for Host toys | Medium | Only with HTML overlay | Standards / MIT |

---

## 3. Stepped animation (“on twos”) at ≥ 24 FPS

The brief requires playback at or above 24 FPS. Stop-motion’s “on twos” look is **12 unique drawings per second**, each held for two frames of a 24 fps timeline. That still presents 24 frames per second; the eye sees held poses, not a 12 Hz slideshow.

**CSS `steps()`.** MDN: `steps()` “divides the input time into a specified number of intervals that are equal in length,” also called staircase functions. It has been widely available since July 2015. `steps(12, end)` holds each interval then jumps (https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/easing-function/steps). Use it on `transform` so the compositor can stay smooth (https://web.dev/articles/animations-guide). A 0.5 s bounce with `steps(6)` is six held poses, not six frames of a 6 fps video.

**Sprite sheets.** MDN documents CSS image sprites as one image shown through `background-position` (https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Images/Implementing_image_sprites). Animate `background-position` with `steps(n)` to flip frames. Keep the sheet small for phones.

**How to stay ≥ 24 FPS while feeling handmade.**

1. Drive the display at the device refresh (often 60 Hz). Hold each clay pose for two or three refreshes with `steps()`, rather than dropping the page to 12 fps.
2. Animate only `transform` and `opacity` on the moving piece (web.dev, above).
3. Do not step the whole page. Step mascots, logo slabs and button presses. Leave text, focus rings and form fields unstepped so typing and reading stay stable.
4. Offer a reduced-motion path that skips holds and large travel (`prefers-reduced-motion`; Pack 7 motion sensitivity).
5. If using R3F, 24–30 fps is enough for clay posing; R3F’s default 60 fps loop is optional (https://r3f.docs.pmnd.rs/advanced/scaling-performance).

I could not verify that Quiplash 3 itself animates on twos.

---

## 4. Fonts that can read as handmade clay

The app currently loads **Titan One** and **Nunito** with `next/font/google` (`src/app/layout.tsx`). Next.js documents `next/font` as self-hosting fonts with no layout shift (https://nextjs.org/docs/app/getting-started/fonts).

Google Fonts metadata files in the google/fonts repository state the licence for each family. SIL OFL 1.1 lets you use, embed and bundle the fonts with software; you may not sell the fonts by themselves (https://openfontlicense.org/open-font-license-official-text/). Apache 2.0 is a separate free licence (https://www.apache.org/licenses/LICENSE-2.0.txt).

Candidates checked on 2026-12-26:

| Family | Role | Designer (metadata) | Licence | Metadata URL |
|---|---|---|---|---|
| DynaPuff | Soft inflated display, closest to pressed clay | Toshi Omagari, Jennifer Daniel | OFL | https://github.com/google/fonts/blob/main/ofl/dynapuff/METADATA.pb |
| Bagel Fat One | Heavy rounded display | Kyungwon Kim, JAMO | OFL | https://github.com/google/fonts/blob/main/ofl/bagelfatone/METADATA.pb |
| Sniglet | Rounded, slightly wonky | Multiple Designers | OFL | https://github.com/google/fonts/blob/main/ofl/sniglet/METADATA.pb |
| Lilita One | Chunky poster | Juan Montoreano | OFL | https://github.com/google/fonts/blob/main/ofl/lilitaone/METADATA.pb |
| Titan One (current) | Already chunky; more “game show” than clay | Rodrigo Fuenzalida | OFL | https://github.com/google/fonts/blob/main/ofl/titanone/METADATA.pb |
| Nunito (current) | Body text | Vernon Adams, Cyreal, Jacques Le Bailly | OFL | https://github.com/google/fonts/blob/main/ofl/nunito/METADATA.pb |
| Fredoka | Friendly UI sans | Milena Brandão, Hafontia | OFL | https://github.com/google/fonts/blob/main/ofl/fredoka/METADATA.pb |
| Coiny | Soft display | Marcelo Magalhães | OFL | https://github.com/google/fonts/blob/main/ofl/coiny/METADATA.pb |
| Modak | Very round display | Ek Type | OFL | https://github.com/google/fonts/blob/main/ofl/modak/METADATA.pb |
| Boogaloo | Casual display | John Vargas Beltrán | OFL | https://github.com/google/fonts/blob/main/ofl/boogaloo/METADATA.pb |
| Patrick Hand | Hand-drawn labels | Patrick Wagesreiter | OFL | https://github.com/google/fonts/blob/main/ofl/patrickhand/METADATA.pb |
| Gaegu | Handwriting | JIKJI SOFT | OFL | https://github.com/google/fonts/blob/main/ofl/gaegu/METADATA.pb |
| Chewy | Soft display | Sideshow | **Apache 2.0** | https://github.com/google/fonts/blob/main/apache/chewy/METADATA.pb |
| Luckiest Guy | Comic display; widely used, reads generic | Astigmatic | **Apache 2.0** | https://github.com/google/fonts/blob/main/apache/luckiestguy/METADATA.pb |

Specimen pages: https://fonts.google.com/specimen/DynaPuff , https://fonts.google.com/specimen/Bagel+Fat+One , https://fonts.google.com/specimen/Sniglet , https://fonts.google.com/specimen/Chewy , https://fonts.google.com/specimen/Luckiest+Guy .

**Recommendation.** Pair a soft display (DynaPuff or Bagel Fat One) with Nunito or Fredoka for body and Room Codes. Keep slashed zeros and tabular figures as `globals.css` already does. Avoid Luckiest Guy and Titan One if the goal is to leave the generic party-game look; both are competent and common. Do not bake text into clay images.

Quiplash 3’s on-screen answer type looks like a narrow hand-painted face (inspection of official screenshots). I could not identify the commercial font. Do not copy it.

---

## 5. Three prototype directions

All three keep DOM text, token colours, visible focus, and no sideways scroll. None uses generative art.

### A. CSS/SVG clay chrome (fastest)

Restyle the current Host and Player screens: token-coloured clay pills, inset shadows, a static turbulence/displacement edge on decorative button plates, a noise tile, DynaPuff + Nunito, `steps()` presses.

- **Pros:** days, not weeks; works on phones; accessible; no new runtime dependency.
- **Cons:** will not match Quiplash 3’s lit 3D swirl; can still look like a CSS trick if the noise is too uniform.
- **Build first** on the join screen and Host lobby.

### B. Blender-rendered clay kit + CSS layout (best match)

One person sculpts a small kit in Blender: swirl backdrop tiles, button slabs, speech cards, 4–6 mascot pieces. Shade with Principled subsurface + noise bump. Render PNG with alpha. Lay them out in the existing Next.js pages. Optional short WebM idle on the Host Screen only.

- **Pros:** closest legal likeness to the official Quiplash 3 stills; phones only download images; text stays HTML.
- **Cons:** needs sculpting skill; recolouring to tokens is extra renders; kit can drift if lighting is inconsistent.
- **This is the direction to pick if the owner’s “like Quiplash 3” means the screenshots in section 1.2.**

### C. Host Screen live clay, phones stay CSS

Same CSS chrome as A on phones. On the Host Screen only, a small R3F scene: clay mascots and a sculpted logo, `MeshPhysicalMaterial` with high diffuse roughness, demand frameloop, HTML overlay for scores and prompts.

- **Pros:** motion and light that stills cannot do; phones stay light.
- **Cons:** two visual systems to keep in sync; WebGL failure needs a CSS fallback; easy to miss 24 FPS on a cheap laptop driving a TV.
- **Use only after A or B already reads as clay.**

Photographed stop-motion is a fourth path for a logo sting later, not a prototype of the whole UI.

---

## Unverified

- Whether Quiplash 3 is photographed clay, 3D clay, or a mix. No Jackbox Games post, trailer description, press kit page, or interview I could retrieve says so.
- Whether the game animates on twos or at 12 fps.
- Whether fingerprints are a deliberate texture or just cloudy shading at screenshot resolution.
- David Innis as art director: fan wiki only.
- The commercial font used in Quiplash 3.
- Phone FPS for SVG displacement, R3F clay materials, or sprite sheets: not measured here.
- Dragonframe’s sale price may change; US$295 was the listed download price on 2026-12-26.
- blender.org and some review sites returned 403; Blender facts above come from the project’s manual on projects.blender.org.
- YouTube thumbnail CDN sometimes returned unrelated images; teaser frames were taken from the downloaded 360p file of the official Jackbox upload instead.
