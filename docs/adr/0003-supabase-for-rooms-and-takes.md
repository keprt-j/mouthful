# Supabase for Rooms and Takes

Status: superseded for Rooms and Takes by [ADR 0007](./0007-one-server-on-railway.md). Supabase is still the plan for accounts, Packs and the Workshop.

Room state, real-time messages, audio Takes, and later the Workshop run on Supabase, because Vercel functions can't hold the live connections between the Host Screen and Players' devices. Supabase's free tier covers a small fan project (about 22 full Rooms at once), provided Takes are recorded as compressed Opus audio and deleted after each game. The public Room list will be a cached Vercel endpoint that refreshes every 10 seconds, not a live subscription. If the game outgrows the free tier, the next step is Cloudflare Durable Objects with audio in R2.

## Consequences

- Video Clips are served from Vercel or the Host's own device, not Supabase Storage.
- A free Supabase project pauses after a week with no activity.
