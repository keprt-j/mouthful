# Open the Workshop

Status: ready-for-human

Built and tested against an in-memory store. The migration was run in a throwaway Postgres, but the Supabase store has not run against real tables.

- [ ] Run `supabase/migrations/20261231120000_workshop_review.sql` in Supabase's SQL editor. It leaves the older Workshop tables alone.
- [ ] Set `workshop_reviewer` to `true` in the owner's `app_metadata`, then sign in again.
- [ ] Publish, report, review and send a contact message once against the real tables.
- [ ] Upload one Clip file to Google Drive and one to Dropbox, then add each from another device, including a phone. This checks that they come back byte for byte.
- [ ] Publish a few Clips before telling people.

## After the new version is live

`20261231040000_workshop.sql` made four tables that nothing uses any more. They were empty on 31 Dec 2026. This removes them, and stops without changing anything if one has rows:

```sql
do $$
begin
  if exists (select 1 from public.workshop_listings)
    or exists (select 1 from public.workshop_packs)
    or exists (select 1 from public.workshop_reports)
    or exists (select 1 from public.workshop_votes) then
    raise exception 'One of the old Workshop tables has rows. Nothing was removed.';
  end if;
  drop table public.workshop_votes, public.workshop_reports, public.workshop_packs, public.workshop_listings;
end $$;
```
