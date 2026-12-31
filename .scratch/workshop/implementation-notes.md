# Completing the Workshop: implementation notes

Written 31 Dec 2026, after reviewing and testing the uncommitted Workshop code. Scope and decisions stay in `spec.md` and ADR 0009; tasks stay in `issues/`. This file says what's true now, what to build, and in what order.

## Where it stands

- YouTube Clips work end to end: browse, search, add, publish, report, review. Tested in Chrome with fake accounts and the in-memory store.
- The Supabase tables don't exist yet, so nothing has run against them.
- Video file Clips are refused. Storing them ourselves was half built, then shelved on 31 Dec 2026 in favor of links.

## Phase 1: open with YouTube Clips

Fixed on 31 Dec 2026: "Yours" loading forever, reviewers turned away by a brief error, Publish showing a Google name, cropped thumbnails, one-press Block, the Workshop link showing before it's open, and no way to watch a scene first.

Left: `issues/01-launch.md`. The owner will answer reports and takedown requests, and still needs a separate email address for the Rules page.

Left alone on purpose: when a maker removes a reported Clip it is only hidden, and a reviewer's "Keep it up" makes it live again. The owner was fine with this on 31 Dec 2026. The maker can remove it again.

## Phase 2: Video file Clips, as links

The maker keeps the Clip file; the listing holds its Script, link, size and fingerprint. A downloaded Clip is already a normal video with its Script inside (ADR 0006), so opening it in the Clip editor brings everything back.

### Publishing

- The maker chooses the Clip file they downloaded, and pastes its link. Read the file in the browser with `unpackClip`. Send the Script, the size and a SHA-256 of the whole file, never the video.
- Take the Script from that file, not from My Clips, so the listing and the file can't differ.
- Accept only `https` links on a short list of hosts, checked on the server by exact hostname. Start with Google Drive and Dropbox.
- Test each host by hand first: the file must come back byte for byte. One that re-encodes video drops the Script.
- Our server shouldn't fetch the link. Fetching addresses people type in is a security risk, and Drive answers with a page, not the file.
- Say plainly that the link must be open to anyone.

### Adding

- Show the host and size on the button, such as "Download from Google Drive, 18 MB". Open it in a new tab with `noopener noreferrer`.
- Then ask for the file. Compare its fingerprint with the listing before saving. If it differs, say the maker may have changed it, and don't mark it as this listing's copy.
- Save it with `workshopId`, as `copyOf` does, so it can't be published again.
- Hashing reads the whole file into memory. Try the largest Clip on a phone.
- On iPhones, finding a downloaded file takes extra steps. Test it with someone who hasn't seen it.

### Everything else

- **Pictures:** there's no video to take a still from. Decide between a small still stored in the listing and Role portraits. A still is a picture we host, so Privacy has to say so.
- **Dead links:** we can't check them reliably. Let people report one, which needs its own reason.
- **Moved files:** let the maker change the link without republishing, as long as the fingerprint stays the same.
- **Reviewing:** reviewers need the link, its host and the Script.
- **Finding:** add the All / YouTube / Video file filter. The server already accepts `source`.
- **Wording:** replace copy that assumes YouTube: the page's intro, the sheet's "Plays in YouTube's player", both empty states, and the empty Publish sheet.
- **Copyright:** we wouldn't hold the video, but takedown requests still need an answer. This isn't legal advice.

### Shelved storage code to remove

Do this once links work: `upload`, `file`, `staged`, `arriving`, `roomFor` and the store's file methods in `src/server/workshop.ts`; `src/server/workshopFiles.ts`; the upload and file routes; `WORKSHOP_VIDEOS` and `WORKSHOP_STORAGE_MB`; most of `src/lib/workshopFiles.ts`; and the bucket in the migration. The `files` column is still written on every publish, so remove it from the code first.

If storage comes back: uploads must go to disk first, since they're held in memory beside every open Room. Checked 31 Dec 2026, Supabase includes 1 GB of storage and 5 GB of uncached downloads a month on Free, and 100 GB and 250 GB on Pro at $25 a month ([pricing](https://supabase.com/pricing)). The owner isn't paying for that yet.

## Phase 3: later

From the spec, none designed yet. Take each through an interview before building.

- **Packs:** several Clips published together. Decide whether a Pack mixes sources, and what happens when one of its Clips is taken down.
- **Upvotes:** these need a sort order. Listings are newest first today.
- **Versions:** editing a published Clip doesn't update its listing. Decide whether copies people added hear about a new version.

## Open questions for the owner

1. What email address should the Rules page give for takedown requests?
2. Which hosts should links be allowed from, beyond Google Drive and Dropbox?

## Checking it

- `npm run typecheck` and `npm test`.
- Against real Supabase: publish, report, review, block and remove a YouTube Clip.
- For links: a changed file, a wrong file, a host that isn't allowed, and a full Round with an added Video file Clip on a phone.
