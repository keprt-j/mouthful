# Mouthful stays on free plans

Mouthful is a free fan project. Hosting, accounts, and the Workshop stay on plans that cost $0 and stop when a free quota runs out. A paid plan, a custom domain, or a host that needs a card is out of scope unless the owner later chooses to spend money.

Railway Free can run the current server: one replica, a `*.up.railway.app` address, HTTPS, WebSockets, and a 0.5 GB volume. It sleeps when idle, has 0.5 GB RAM, and stops for the rest of the month if the $5 usage credit is gone. That stop is the free-plan behaviour. Hobby and Pro would keep the site always-on and would charge. The research is in `docs/research/free-always-hosting.md`.

Supabase Free can keep accounts and Workshop rows. It pauses after a week of low activity. Rooms still work while it is paused.

If Railway Free cannot hold the game, the next free host that can run this same server is one Oracle Cloud Always Free VM. That move needs a card on file for identity. Oracle says the card is not charged unless the account is upgraded. Render Free, Koyeb Free, Fly.io without a card, Cloudflare Workers, Cloud Run, and Vercel cannot keep this shape of Rooms and disk Takes for free.

## Consequences

- Room videos and Takes together stay under 400 MB, so they fit the Free volume with room left for Room state.
- One uploaded Clip video is at most 40 MB. One Room holds at most 160 MB of those videos, and 80 MB of Takes.
- The public address stays `mouthful.up.railway.app` while the server is on Railway Free. A custom domain on that container needs a paid Railway plan.
- Sleep and a monthly stop are accepted. Always-on is a paid choice.
