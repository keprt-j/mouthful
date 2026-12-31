# Video file Clips in the Workshop

Status: done

Built on 31 Dec 2026 as links to wherever the maker keeps the Clip file, replacing the 30 Dec decision to use Supabase Storage. See ADR 0010. Trying it with real Google Drive and Dropbox files is part of `01-launch.md`.

## Comments

**30 Dec 2026:** storage in Supabase was started. The server side and `src/lib/workshopFiles.ts` were built, and age ratings were removed. My Clips also gained a duplicate check in `src/lib/myClips.ts`. The owner's two extra copies were removed, `mine-my64u4l3xkvh` was kept, and a backup is in `.data/removed-clips-backup.json`.

**31 Dec 2026:** storage shelved in favor of links. The storage code was then removed.
