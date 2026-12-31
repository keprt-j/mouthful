# The Workshop lists YouTube Scripts, and reports hide a Clip for review

The first Workshop holds only YouTube Clips, as Scripts (ADR 0004, ADR 0005). Anyone can browse and add. Publishing and reporting need an Account. As with accounts, only our server touches the tables (ADR 0008). Because there is one server (ADR 0007), it keeps the listings in memory and searches them there.

A listing shows the name and avatar its maker picked, never the one from Google or Discord. Names are not unique.

Adding a Clip makes an independent copy, which outlives the listing. The copy remembers where it came from, and the Workshop refuses to publish it or an identical Script. That stops casual copying only.

Reports from three different accounts hide a Clip until a reviewer keeps it, takes it down, or blocks its maker. A Clip a reviewer kept isn't hidden automatically again. Taken-down Clips stay on record so they can't be republished.

Video file Clips will come later as links to wherever their maker keeps the Clip file (ADR 0004). Storing them ourselves was built on the server and then shelved: Supabase's free plan would run out at roughly 250 downloads a month, and Mouthful would be hosting other people's video.

## Consequences

- Three accounts working together can hide any Clip until a reviewer looks.
- There are no age ratings. Most players are adults, and the Rules say what isn't allowed.
- A second server would see stale listings.
