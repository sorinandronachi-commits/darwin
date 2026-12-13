create table if not exists public.voce (
  artist_key text primary key references public.artisti(artist_key) on delete cascade,
  setari jsonb not null default '{}',
  raspunsuri jsonb not null default '[]',
  transcrieri text not null default '',
  profil jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.replici (
  id text primary key,
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  post_id text not null default '',
  context text not null default '',
  text text not null,
  likes int not null default 0,
  published_at timestamptz
);

create table if not exists public.mentiuni (
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  video_id text not null,
  titlu text not null default '',
  canal text not null default '',
  publicat timestamptz,
  vizualizari bigint not null default 0,
  aprecieri bigint not null default 0,
  comentarii int not null default 0,
  durata int not null default 0,
  tip text not null default 'altele',
  top jsonb not null default '[]',
  gasit timestamptz not null default now(),
  primary key (artist_key, video_id)
);

create table if not exists public.rivali (
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  channel_id text not null,
  nume text not null default '',
  handle text not null default '',
  abonati bigint not null default 0,
  poza text not null default '',
  video jsonb not null default '[]',
  propriu boolean not null default false,
  checked_at timestamptz not null default now(),
  primary key (artist_key, channel_id)
);

create table if not exists public.teste (
  id bigint generated always as identity primary key,
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  lot text not null,
  nume text not null,
  hook text not null default '',
  start_sec int not null default 0,
  durata int not null default 15,
  status text not null default 'de_postat' check (status in ('de_postat', 'postat', 'masurat')),
  postat_la timestamptz,
  vizualizari bigint,
  aprecieri bigint,
  comentarii bigint,
  distribuiri bigint,
  salvari bigint,
  retentie numeric(5, 1),
  created_at timestamptz not null default now()
);

create table if not exists public.notificari (
  id bigint generated always as identity primary key,
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  cheie text not null,
  tip text not null default 'manager',
  titlu text not null,
  detaliu text not null default '',
  tinta text not null default '',
  prioritate int not null default 2,
  citit boolean not null default false,
  trimis boolean not null default false,
  created_at timestamptz not null default now(),
  unique (artist_key, cheie)
);

create index if not exists replici_artist_idx on public.replici (artist_key, published_at desc);
create index if not exists teste_artist_idx on public.teste (artist_key, id desc);

alter table public.voce enable row level security;
alter table public.replici enable row level security;
alter table public.mentiuni enable row level security;
alter table public.rivali enable row level security;
alter table public.teste enable row level security;
alter table public.notificari enable row level security;

revoke all on public.voce, public.replici, public.mentiuni, public.rivali, public.teste, public.notificari from anon, authenticated;
grant select, insert, update, delete on public.voce, public.replici, public.mentiuni, public.rivali, public.teste, public.notificari to service_role;
