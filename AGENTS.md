# Mouthful

A free browser party game: friends dub a muted scene with their own voices, then watch the result together.

## Read before you change

- **Any feature, copy or naming work**: `GLOSSARY.md`. Use its terms in code, interface text and issues, and avoid the synonyms it lists.
- **How a Round, Room, Clip or the look should behave**: `docs/design-plan.md`. The film noir look is the owner's choice; ask before replacing it.
- **Rooms, hosting or real-time**: ADR 0007.
- **Clips, video files or YouTube**: ADRs 0004, 0005 and 0006.
- **Accounts, Kept Dubs or stored data**: ADR 0008.
- **Workshop**: ADR 0010.
- **A feature with a folder in `.scratch/`**: its `spec.md` and open issues. They hold the owner's latest decisions, and an issue can be ahead of the ADRs.
- **Anything that could cost money**: ADR 0009.
- **Running, deploying or environment settings**: `README.md`.

ADRs live in `docs/adr/`. Where two disagree, the later one wins: 0007 replaces the Vercel and Supabase hosting in 0001 and 0003.

## Constraints the code won't tell you

- One server process holds every open Room and the Workshop listings in memory. Design for exactly one replica.
- Rooms work without an Account and without Supabase. Keep signing in optional.
- Only our server reads or writes the Supabase tables. The browser uses Supabase to sign in and nothing else.
- Voices, art and music in the game are made without generative AI.
- YouTube video plays only in YouTube's own player; the app never fetches the file.

## Check your work

Run `npm run typecheck` and `npm test`. There is no CI or commit hook, so nothing else will catch a break. For Room or server changes, also run `node scripts/smoke.mjs` against a running dev server.

## Free always

Hosting, accounts, and the Workshop stay on plans that cost $0. Do not add a paid plan, a custom domain that needs a paid host, or a service that bills when a free quota runs out. See `docs/adr/0009-free-always.md`.

## Agent skills

### Issue tracker

Issues live as markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles use their default names: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the repo root. When adding a term or an ADR, see `docs/agents/domain.md`.

### Local Clips

When asked to make Clips: download the named video onto this machine under `local/clips/`, turn it into a Clip, and leave it out of git and the Starter Set. Those Clips are for local play and for uploading to a later Workshop as player-made Packs. Never copy them into `public/clips` or any shipped build. When asked for an automated test, run it against those named Clips.
