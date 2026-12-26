# Name check: "Off Script"

Checked 2026-12-26 for a free, browser-based, Jackbox-style party game where players dub muted clips with their voices (hosted on Vercel).

**Verdict: serious conflicts.** An existing party-game brand already uses the name, "Offscript Games" ("Party games where players are creators"). The App Store also has "Offscript: Conversation Game" in the Games category. itch.io has about 12 games titled "Off Script"/"Off-Script", there are several "Off Script" podcasts and improv groups, both obvious `vercel.app` subdomains are taken, and every obvious game domain is registered. Nothing here is necessarily a legal blocker, but the name is crowded in our exact category and hard to search for.

Method: where possible I queried first-party endpoints directly with `curl`: the Steam store search API, itch.io search, the iTunes Search/Lookup API, Google Play pages, `whois`, and HTTP fetches. The built-in WebSearch tool was unavailable to this agent, so general web and trademark searches used DuckDuckGo's HTML endpoint. Those results are marked **(secondary)**.

## Steam (primary)

| Query | Results |
|---|---|
| [`off script`](https://store.steampowered.com/api/storesearch/?term=off%20script&l=english&cc=US) | 2 results, both unrelated: "OPUS: Echo of Starsong Official Game Script -Vol.1/2-" (apps 1856570, 1874890) |
| [`offscript`](https://store.steampowered.com/api/storesearch/?term=offscript&l=english&cc=US) | 0 results |

Steam has no conflict.

## itch.io (primary)

[itch.io search "off script"](https://itch.io/search?q=off+script) and [search "offscript"](https://itch.io/search?q=offscript) return many games with this exact title. All look like small jam or indie projects, and none is a voice or party game:

- [OFF SCRIPT by Syring4](https://syring4.itch.io/offscript): visual novel, "Marble Hornets inspired VN". It's the top web result for "off script game", and it's mirrored on [visual-novel.io](https://visual-novel.io/off-script/) and [visualnovelgames.org](https://visualnovelgames.org/game/off-script).
- [OFF SCRIPT / THE PLUS ONE](https://unnecessaryclub.itch.io/off-script-the-plus-one): browser romance VN.
- [Off-Script: Lambert](https://alianzagames.itch.io/off-script-lambert) and [Off Script (tuser101)](https://tuser101.itch.io/off-script): action, "an invisible film director stages your heroic adventure".
- [Off Script (drewdev01)](https://drewdev01.itch.io/off-script): adventure, "a director filming everything".
- [OFF-SCRIPT (nenayz)](https://nenayz.itch.io/off-script): psychological horror.
- [OFF SCRIPT (secondunit)](https://secondunit.itch.io/off-script): action, stunt double / film set.
- [Off-Script (dualingthedice)](https://dualingthedice.itch.io/off-script): NPC game.
- [OFF SCRIPT (neurotoxyn)](https://neurotoxyn.itch.io/off-script): vibe-coding jam game.
- [Off Script (soapnighte)](https://soapnighte.itch.io/off-script): card/narrative puzzle.
- [OFF-SCRIPT (mishantics)](https://mishantics.itch.io/off-script): visual novel.
- [OffScript (blockfidumgames)](https://blockfidumgames.itch.io/offscript): life simulation.

Several of these share our film/director theme, so the name won't stand out on itch.

## Apple App Store (primary: iTunes Search API)

Searched with [`term=off+script`](https://itunes.apple.com/search?term=off+script&entity=software&country=US&limit=25) and [`term=offscript`](https://itunes.apple.com/search?term=offscript&entity=software&country=US&limit=25). Relevant results:

- [Offscript: Conversation Game](https://apps.apple.com/us/app/offscript-conversation-game/id6821708785): **Games** category, released 2026-10-28, a social question game for groups and dates. **This is the same category and the same social-party use case.**
- [OffScript](https://apps.apple.com/us/app/offscript/id1660479419) (OffScript LLC, 2023): fans send messages to athletes and get text or video replies. It probably matches the OFFSCRIPT trademark owned by Offscript, LLC (see the trademark section).
- [OffScript — Teleprompter](https://apps.apple.com/us/app/offscript-teleprompter/id6779866197): Photo & Video.
- [Offscript: Private Voice Memos](https://apps.apple.com/us/app/offscript-private-voice-memos/id6773873422): a voice app.
- Other unrelated apps also use the name: [Off Script: Real Side Quests](https://apps.apple.com/us/app/off-script-real-side-quests/id6823015478), [Offscript - Learn Languages](https://apps.apple.com/us/app/offscript-learn-languages/id6760557566), [OffScript : Dramas & Séries](https://apps.apple.com/us/app/offscript-dramas-s%C3%A9ries/id6804870206), [Offscript Golf Club](https://apps.apple.com/us/app/offscript-golf-club/id6763771782), [Offscript: Mindful Journal](https://apps.apple.com/us/app/offscript-mindful-journal/id6791363943), and [Self Reflection: Offscript](https://apps.apple.com/us/app/self-reflection-offscript/id6782406976).

## Google Play (primary)

From the [Play search for "off script"](https://play.google.com/store/search?q=off%20script&c=apps&hl=en&gl=US):

- [Off-Script](https://play.google.com/store/apps/details?id=com.dryice.offscript): "Interactive romance and mystery stories."
- [OFFSCRIPT: Conversation Cards](https://play.google.com/store/apps/details?id=io.kinected.offscript): "Unexpected questions and shared activities for date nights and good company." This is probably the Android version of the iOS conversation game.
- [Go Off Script](https://play.google.com/store/apps/details?id=app.gooffscript.mobile): local travel guide.
- [OffScript: Speak with Clarity](https://play.google.com/store/apps/details?id=com.dgoventures.offscript): spoken-rehearsal coaching (a voice app).
- [Offscript: Private Voice Memos](https://play.google.com/store/apps/details?id=com.offscript.app).

## Websites, companies and media

- **[offscriptgames.com](https://offscriptgames.com/): "Offscript | Party games where players are creators."** This is a party-game brand ("Offscript Games") selling *Call the Shots™*, a write-your-own-dares party game with a [rules page](https://offscriptgames.com/rules/call-the-shots/) and a web app ([call generator](https://offscriptgames.com/apps/call-generator/)). It's preparing a Kickstarter and has [Instagram](https://www.instagram.com/offscriptgames/) and [TikTok](https://www.tiktok.com/@offscriptgames) accounts. The domain was registered 2024-05-06 (`whois`). **This is the most direct conflict: the same name in the same product category.**
- `offscriptinteractive.com` / `app.offscriptinteractive.com`: domain registered 2026-08-27 (`whois`). The search snippet reads "PLAYABLE WORLDS. UNSCRIPTED LIVES." **(secondary)**. The site didn't respond when I fetched it.
- [offscriptrp.com](https://offscriptrp.com/) (OffScript Roleplay), [offscriptchat.com](https://offscriptchat.com/) (AI roleplay chat), [offscript.nyc](https://offscript.nyc/) (citywide team competition), [offscript.nz](https://offscript.nz/). **(secondary)**
- Podcasts: many shows are called "Off Script", including the [Telegraph's Off Script](https://www.youtube.com/playlist?list=PLJnf_DDTfIVBbOIrHRuz70AnbLV2US-FX), [Apple Podcasts id1576726685](https://podcasts.apple.com/us/podcast/off-script/id1576726685), [Apple Podcasts id1443251386](https://podcasts.apple.com/us/podcast/off-script-podcast/id1443251386), and [Off Script: A Pharma Manufacturing Podcast](https://www.pharmamanufacturing.com/podcasts/off-script-a-pharma-manufacturing-podcast). **(secondary)**
- Improv groups: [Off Script Society](https://offscriptsociety.com/), [Slight Breeze Studios "Off Script"](https://www.slightbreezestudios.com/offscript), and the [CTS Off Script Improv Series](https://www.ctsmd.org/off-script-improv-series.html). **(secondary)**

## Vercel subdomains (primary: HTTP fetch)

| URL | HTTP | Deployment |
|---|---|---|
| https://offscript.vercel.app | 200 | **Taken.** A Next.js site for "Offscript", an influencer/creator-monetization agency. |
| https://off-script.vercel.app | 200 | **Taken.** "OFFScript", a VBA/Office Scripts generator (canonical URL `offscript.offmaxmedia.com`). |

## Domains (primary: `whois`, `dig`, HTTP)

| Domain | Status |
|---|---|
| offscript.game | **Registered** 2026-06-07 via Namecheap. Serves a parked/marketplace page, so it may be for sale. |
| offscript.gg | **Registered** 2026-06-28 via GoDaddy; registrant "Aaronn Company Inc" (`whois -h whois.gg`). Behind Cloudflare. |
| playoffscript.com | **Registered** 2025-12-16 via GoDaddy. Redirects to `/lander` (GoDaddy parking). |
| offscript.com | Registered 2009-05-08. |
| offscript.io | Registered 2020-09-24. Currently serves an unrelated Indonesian gambling site. |
| offscriptgame.com | Registered 2026-03-17 via Squarespace. Shows "Coming Soon". |
| offscriptgames.com | Registered 2024-05-06. The party-game brand above. |

## Trademarks (secondary)

The USPTO search API rejected direct requests, and the uspto.report and Justia detail pages blocked scraping. Everything below comes from search-result snippets, so verify it at [USPTO Trademark Search](https://tmsearch.uspto.gov/) before relying on it.

- OFFSCRIPT, Offscript, LLC, serial 90861378 ([uspto.report](https://uspto.report/TM/90861378)). This probably goes with the athlete-messaging app.
- **OFFSCRIPT WORLDWIDE**, Revolt Media & TV Holdings, serial 99118256/99118245 ([uspto.report](https://uspto.report/TM/99118256)). It covers "entertainment services, namely, multimedia production services…" (class 41, entertainment).
- **OFF SCRIPT CARDS**, Paige Drane, serial 99613508 ([Trademarkia](https://www.trademarkia.com/off-script-cards-99613508)). The name suggests a card game (class 28, games), but I couldn't confirm the class.
- OFF SCRIPT WITH TRIP, Shlomo Studios, serial 99809919 (education/entertainment, new application) ([Justia](https://trademarks.justia.com/998/09/off-script-with-99809919.html)).
- OFFSCRIPT, SZL Industries, serial 99403115 ([Trademarkia](https://www.trademarkia.com/offscript-99403115)), class unknown.
- Unrelated classes: OFFSCRIPT, E. & J. Gallo Winery, serial 98197588 (wine); OFF SCRIPT, Ace Wine Co., serial 99506100 (wine); OFFSCRIPT, Giuseppe Stuto, serial 99334136 (venture capital); STYLED, OFF SCRIPT, FullBeauty Brands, serial 99799562; OFF SCRIPT, serial 88041210 (abandoned).
- *Call the Shots* is marked ™ on offscriptgames.com. I found no registered "Offscript" mark for games from that company.

No mark I found is clearly registered for video games (class 9/41) under the exact name "Off Script". However, the entertainment (class 41) filings and the possible card-game filing are close enough to count as a risk.

## Alternatives checked

Each alternative was checked against the [Steam store search API](https://store.steampowered.com/api/storesearch/?term=&l=english&cc=US) and itch.io search, plus a fetch of `<name>.vercel.app`. For itch.io, I counted only results whose title contains the name.

| Name | Steam | itch.io | Vercel | Assessment |
|---|---|---|---|---|
| **Mute Point** (pun on "moot point"; the clips are muted) | 0 results | 0 title matches | `mute-point` and `mutepoint` both 404 (free) | **Clearest option.** |
| **Lip Service** (lip-sync / dubbing) | 0 results | 0 exact; 1 partial ("Love Colored Lip-service") | `lipservice` taken ("Lip Service"); `lip-service` 503 | Clear in game stores. Common phrase, so it's weaker for web search. |
| **Dub Club** | "Dub Club" (app 1972180), a multiplayer virtual music venue from 2022, plus its DLC | 0 title matches | `dub-club` 404 (free); `dubclub` taken | Minor conflict: same exact name, different genre. |
| **Mouthpiece** | 0 results | 3 small titles ("mouthpiece", "Little Green Mouthpiece", "Mouth Piece") | `mouthpiece` taken | Minor conflict. |
| **Overdub** | "Paratopic: Overdub" | 7 titles named Overdub/OverDub, including RPG Maker voice sound packs | `overdub` taken | Crowded; also Descript's well-known "Overdub" voice feature (not verified here). |
| ~~Hot Mic~~ | **"Hot Mic" (app 1407560), "an online party game played with your voice, for 2 to 8 players"**, released Oct 26, 2026 | "HOT MIC – No-Moderator Social Deduction Game" and others | both taken | **Serious conflict. Rejected.** |

Domain availability for the alternatives was not checked. Run `whois` on the shortlisted name before committing.
