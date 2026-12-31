# Workshop: implementation notes

Written 31 Dec 2026. Decisions are in ADR 0010, scope in `spec.md`, and what's left before launch in `issues/01-launch.md`. This file holds what the code won't tell you.

## Links to Clip files

- `src/lib/clipLink.ts` is the only place that reads links, on both sides. To allow another site, first check that a Clip file comes back byte for byte. A site that re-encodes video drops the Script and changes the fingerprint.
- Our server never fetches a link. Fetching addresses people type in is a security risk, and Drive can answer with a page instead of the file.
- The publish sheet works out the fingerprint by making the Clip file again, so `packClip` has to stay deterministic. If its output ever changes, files downloaded before that stop matching new listings. Listings already published keep working, because they hold the old file's fingerprint.
- Checking a file reads all of it into memory. The largest is about 88 MB, and that hasn't been tried on a phone.
- Fingerprints need `crypto.subtle`, which browsers only offer on https and localhost. A phone on the dev server's LAN address gets an error that says so.

## Left alone on purpose

When a maker removes a reported Clip it is only hidden, and a reviewer's "Keep it up" makes it live again. The owner was fine with this. The maker can remove it again.

## Later

None of these are designed. Take each through an interview before building.

- **Packs:** decide whether a Pack mixes sources, and what happens when one of its Clips is taken down.
- **Upvotes:** these need a sort order. Listings are newest first today.
- **Versions:** editing a published Clip doesn't update its listing. Decide whether copies people added hear about a new version.

GitHub's `main` held another Workshop with Packs, upvotes and age ratings, merged on 31 Dec 2026 as PRs 1 and 2. This one replaced it. Its code is in the history before the merge `7f44af7`.

If storing videos ever comes back, uploads must go to disk first: held in memory they'd sit beside every open Room.
