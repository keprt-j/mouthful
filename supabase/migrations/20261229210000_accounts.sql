-- Accounts: each person's Clip Scripts, and the Dubs they kept.
-- Only the Mouthful server reads or writes these. Row Level Security is on with no policies,
-- so the publishable key in the browser can sign people in and nothing else.

create table public.account_clips (
  owner uuid not null references auth.users (id) on delete cascade,
  id text not null,
  -- The Script. Empty once deleted, so another device knows not to send the Clip back.
  clip jsonb,
  saved_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (owner, id),
  check ((clip is null) = (deleted_at is not null))
);

-- One row per Dub, however many people in the Room kept it.
create table public.dubs (
  id uuid primary key,
  clip jsonb not null,
  assignments jsonb not null,
  -- Who was in it: playerId, name, and a hash of the key that lets that person remove their voice.
  voices jsonb not null,
  takes jsonb not null,
  made_at timestamptz not null default now()
);

create table public.dub_keepers (
  dub uuid not null references public.dubs (id) on delete cascade,
  owner uuid not null references auth.users (id) on delete cascade,
  kept_at timestamptz not null default now(),
  primary key (dub, owner)
);
create index dub_keepers_owner on public.dub_keepers (owner, kept_at desc);

alter table public.account_clips enable row level security;
alter table public.dubs enable row level security;
alter table public.dub_keepers enable row level security;

revoke all on public.account_clips, public.dubs, public.dub_keepers from anon, authenticated;
grant select, insert, update, delete on public.account_clips, public.dubs, public.dub_keepers to service_role;

-- Private: Takes are only reachable through short-lived links the server makes.
insert into storage.buckets (id, name, public, file_size_limit)
values ('dub-takes', 'dub-takes', false, 8388608)
on conflict (id) do nothing;
