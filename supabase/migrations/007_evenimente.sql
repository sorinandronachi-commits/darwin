create table public.evenimente (
  id bigint generated always as identity primary key,
  artist_key text not null,
  data date not null,
  ora text not null default '',
  tip text not null default 'altceva' check (tip in ('studio', 'filmare', 'postare', 'intalnire', 'repetitie', 'drum', 'liber', 'altceva')),
  titlu text not null,
  note text not null default '',
  gata boolean not null default false,
  serie bigint,
  created_at timestamptz not null default now()
);
alter table public.evenimente enable row level security;
create index evenimente_artist_data on public.evenimente (artist_key, data);
