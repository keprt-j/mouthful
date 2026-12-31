begin;

-- The Workshop with reviews: published Clips, reports about them, accounts stopped from publishing, and messages
-- from the contact form. As with accounts, only the Mouthful server reads or writes these.
-- It replaces the tables from 20261231040000_workshop.sql, and shares no names with them, so both can exist at once.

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
  published_at timestamptz not null default now(),
  -- For a Video file Clip: where its maker keeps the file, its size, and its fingerprint. Never the video.
  link jsonb,
  -- For a Video file Clip: a small picture for the grid, as a data URL.
  still text
);
create index workshop_clips_owner on public.workshop_clips (owner);

create table public.workshop_clip_reports (
  listing uuid not null references public.workshop_clips (id) on delete cascade,
  reporter uuid not null references auth.users (id) on delete cascade,
  reason text not null,
  note text not null default '',
  at timestamptz not null default now(),
  primary key (listing, reporter)
);
create index workshop_clip_reports_reporter on public.workshop_clip_reports (reporter);

create table public.workshop_blocks (
  owner uuid primary key references auth.users (id) on delete cascade,
  name text not null
);

create table public.contact_messages (
  id uuid primary key,
  topic text not null,
  message text not null,
  email text not null default '',
  -- The Clip it's about. Kept even if that Clip goes.
  listing uuid,
  at timestamptz not null default now()
);

alter table public.workshop_clips enable row level security;
alter table public.workshop_clip_reports enable row level security;
alter table public.workshop_blocks enable row level security;
alter table public.contact_messages enable row level security;

revoke all on public.workshop_clips, public.workshop_clip_reports, public.workshop_blocks, public.contact_messages from anon, authenticated;
grant select, insert, update, delete on public.workshop_clips, public.workshop_clip_reports, public.workshop_blocks, public.contact_messages to service_role;

commit;
