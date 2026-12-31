# Video file Clips in the Workshop

Status: ready-for-agent

Changed by the owner on 31 Dec 2026: list a link to wherever the maker keeps the Clip file. Don't store the video. This replaces the 30 Dec decision to use Supabase Storage.

Do this after the Workshop opens with YouTube Clips. Read "Phase 2" in `../implementation-notes.md` first.

## To do

- [ ] Listing: link, file size and fingerprint, in `src/lib/workshop.ts`, `src/server/workshop.ts`, `supabaseWorkshop.ts` and a new migration.
- [ ] Publish: the maker picks their downloaded Clip file and pastes its link.
- [ ] Add: Download opens the link, then the player opens the file and it's checked against the listing.
- [ ] All / YouTube / Video file filter, and a label and size on each Clip.
- [ ] Review: show reviewers the link and where it goes.
- [ ] Remove the shelved storage code.
- [ ] Tests, and update the glossary, design plan, Rules, Privacy and README.

## Comments

**30 Dec 2026:** storage in Supabase was started. The server side and `src/lib/workshopFiles.ts` were built, and age ratings were removed. My Clips also gained a duplicate check in `src/lib/myClips.ts`. The owner's two extra copies were removed, `mine-my64u4l3xkvh` was kept, and a backup is in `.data/removed-clips-backup.json`.

**31 Dec 2026:** storage shelved in favor of links. The server refuses video files unless `WORKSHOP_VIDEOS=on`, which should stay unset.
