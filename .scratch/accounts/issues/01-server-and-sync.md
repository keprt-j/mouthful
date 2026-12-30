# Account server, Clip syncing and Kept Dubs

Status: ready-for-human

Built and unit tested. Needs a run against the real Supabase project once the tables exist.

- [ ] Tables created from `supabase/migrations/20261229210000_accounts.sql`
- [ ] Clips save, delete and sync between two browsers
- [ ] A Dub is kept, replayed after its Room closes, and deleted
- [ ] A voice is removed by a Player with no account
- [ ] Deleting an account removes its rows and files
