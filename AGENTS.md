# Mouthful

A free browser party game: friends dub a muted scene with their own voices, then watch the result together.

## Free always

Hosting, accounts, and the Workshop stay on plans that cost $0. Do not add a paid plan, a custom domain that needs a paid host, or a service that bills when a free quota runs out. See `docs/adr/0009-free-always.md`.

## Agent skills

### Issue tracker

Issues live as markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles use their default names: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the repo root and ADRs in `docs/adr/`. See `docs/agents/domain.md`.

### Local Clips

When asked to make Clips: download the named video onto this machine under `local/clips/`, turn it into a Clip, and leave it out of git and the Starter Set. Those Clips are for local play and for uploading to a later Workshop as player-made Packs. Never copy them into `public/clips` or any shipped build. When asked for an automated test, run it against those named Clips.
