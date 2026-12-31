-- The Workshop: published YouTube Clip scripts, reports about them, and accounts stopped from publishing.
-- As with accounts, only the Mouthful server reads or writes these.

create table public.workshop_clips (
  id uuid primary key,
  owner uuid not null references auth.users (id) on delete cascade,
  -- The id of the Clip in its maker's My Clips.
  source_id text not null,
  clip jsonb not null,
  language text not null,
  -- The name and avatar its maker picked.
  maker jsonb not null,
  state text not null default 'live' check (state in ('live', 'hidden', 'removed')),
  cleared boolean not null default false,
  published_at timestamptz not null default now()
);
create index workshop_clips_owner on public.workshop_clips (owner);

create table public.workshop_reports (
  listing uuid not null references public.workshop_clips (id) on delete cascade,
  reporter uuid not null references auth.users (id) on delete cascade,
  reason text not null,
  note text not null default '',
  at timestamptz not null default now(),
  primary key (listing, reporter)
);
create index workshop_reports_reporter on public.workshop_reports (reporter);

create table public.workshop_blocks (
  owner uuid primary key references auth.users (id) on delete cascade,
  name text not null
);

alter table public.workshop_clips enable row level security;
alter table public.workshop_reports enable row level security;
alter table public.workshop_blocks enable row level security;

revoke all on public.workshop_clips, public.workshop_reports, public.workshop_blocks from anon, authenticated;
grant select, insert, update, delete on public.workshop_clips, public.workshop_reports, public.workshop_blocks to service_role;

-- Files of Video file Clips. Private: the server hands out short-lived links, so a hidden Clip's video stops loading.
alter table public.workshop_clips add column if not exists files jsonb;
insert into storage.buckets (id, name, public, file_size_limit)
values ('workshop-files', 'workshop-files', false, 41943040)
on conflict (id) do nothing;
