# Accounts

Decided with the owner on 29 Dec 2026: store Scripts and voices, not video files. Sign in with Google or Discord. See ADR 0008.

## What a person can do

- Sign in from the account icon. Nothing about playing requires it.
- Pick a name and an avatar after their first sign-in, and change either later from the account page.
- Find their Clip Scripts on every device. YouTube Clips are playable everywhere. Video file Clips are listed as "Video on another device" where the video is missing.
- Keep the Room's last Dub from their own device, in the lobby after it plays, and watch it later from the account page.
- Take their voice out of a Dub somebody kept, signed in or not, from the browser they recorded in.
- Delete a Dub, or the whole account.

## Limits

300 Clips and 100 Dubs per account, 8 MB per Dub.

## Out of scope

Video files, sharing a Kept Dub with a link, unique names (the Workshop decides that), uploaded profile pictures, signing in by email (needs a mail service; Supabase's own only reaches the project's team).
