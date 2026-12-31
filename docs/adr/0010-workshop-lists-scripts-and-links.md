# The Workshop lists Scripts and links, and reports hide a Clip for review

A listing holds a Script. A YouTube Clip needs nothing more (ADR 0005). For a Video file Clip it also holds a link to wherever the maker keeps the Clip file (ADR 0004), the file's size and SHA-256 fingerprint, and one small still. We never store or fetch the video. Storing it was tried and dropped: Supabase's free plan would run out at roughly 250 downloads a month (ADR 0009), and Mouthful would be hosting other people's video.

Links are limited to Google Drive and Dropbox, checked by exact hostname and rebuilt from the parts we recognize. A player downloads the file there and opens it here, and it's saved only if its fingerprint matches. A maker can change the link but not the file.

Anyone can browse and add. Publishing and reporting need an Account. As with accounts, only our server touches the tables (ADR 0008). Because there is one server (ADR 0007), it keeps the listings in memory and searches them there.

A listing shows the name and avatar its maker picked, never the one from Google or Discord. Names are not unique.

Adding a Clip makes an independent copy, which outlives the listing. The copy remembers where it came from, and the Workshop refuses to publish it, the same file, or an identical Script. That stops casual copying only.

Reports from three different accounts hide a Clip until a reviewer keeps it, takes it down, or blocks its maker. A Clip a reviewer kept isn't hidden automatically again. Taken-down Clips lose their link and still, but the Script stays on record so they can't be republished.

Takedown and privacy requests come through a contact form, not a published email address. Messages wait beside the reports for reviewers, who delete them once they're dealt with.

## Consequences

- Three accounts working together can hide any Clip until a reviewer looks.
- There are no age ratings. Most players are adults, and the Rules say what isn't allowed.
- A second server would see stale listings.
- A Video file Clip stops working when its maker moves or deletes the file. We can't check, so players report it.
- Nothing notifies reviewers. They see a count in the Workshop when they visit.
