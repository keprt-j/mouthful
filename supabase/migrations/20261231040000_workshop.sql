-- Workshop: published Clip Scripts and Packs. Video files are never stored.
-- Only the Mouthful server reads or writes these. Row Level Security is on with no policies.

create table public.workshop_listings (
  id uuid primary key,
  owner uuid not null references auth.users (id) on delete cascade,
  owner_name text not null,
  clip jsonb not null,
  kind text not null check (kind in ('youtube', 'file')),
  language text not null,
  age_rating text not null check (age_rating in ('all', '16+', '18+')),
  version integer not null default 1,
  change_note text not null default '',
  file_url text not null default '',
  file_bytes integer not null default 0,
  pack_id text not null default '',
  hidden boolean not null default false,
  upvotes integer not null default 0,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workshop_listings_owner on public.workshop_listings (owner, updated_at desc);
create index workshop_listings_browse on public.workshop_listings (hidden, age_rating, language, updated_at desc);

create table public.workshop_packs (
  id uuid primary key,
  owner uuid not null references auth.users (id) on delete cascade,
  owner_name text not null,
  title text not null,
  listing_ids jsonb not null,
  language text not null,
  age_rating text not null check (age_rating in ('all', '16+', '18+')),
  hidden boolean not null default false,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workshop_packs_owner on public.workshop_packs (owner, updated_at desc);

create table public.workshop_reports (
  listing uuid not null references public.workshop_listings (id) on delete cascade,
  reporter text not null,
  reason text not null,
  at timestamptz not null default now(),
  primary key (listing, reporter)
);

create table public.workshop_votes (
  listing uuid not null references public.workshop_listings (id) on delete cascade,
  voter text not null,
  primary key (listing, voter)
);

alter table public.workshop_listings enable row level security;
alter table public.workshop_packs enable row level security;
alter table public.workshop_reports enable row level security;
alter table public.workshop_votes enable row level security;

revoke all on public.workshop_listings, public.workshop_packs, public.workshop_reports, public.workshop_votes from anon, authenticated;
grant select, insert, update, delete on public.workshop_listings, public.workshop_packs, public.workshop_reports, public.workshop_votes to service_role;
