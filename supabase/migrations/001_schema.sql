create table public.artisti (
  artist_key text primary key,
  name text not null,
  youtube_handle text,
  instagram_handle text,
  tiktok_handle text,
  facebook_handle text,
  active boolean not null default true,
  reply_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.reguli_raspuns (
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  category text not null,
  mode text not null default 'off' check (mode in ('off','draft','auto')),
  instructions text not null default '',
  primary key (artist_key, category)
);

create table public.postari (
  post_key text primary key,
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  platform text not null,
  post_id text not null,
  url text,
  title text,
  published_at timestamptz,
  views bigint not null default 0,
  likes bigint not null default 0,
  comments_count bigint not null default 0,
  checked_at timestamptz not null default now()
);

create table public.comentarii (
  comment_key text primary key,
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  post_key text not null references public.postari(post_key) on delete cascade,
  platform text not null,
  post_id text not null,
  comment_id text not null,
  author text,
  text text not null default '',
  likes integer not null default 0,
  published_at timestamptz,
  moment_sec integer,
  sentiment text,
  category text,
  topic text,
  reply_draft text,
  reply_status text not null default 'nou' check (reply_status in ('nou','ciorna','aprobat','trimis','ignorat'))
);

create table public.rapoarte (
  id bigint generated always as identity primary key,
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  created_at timestamptz not null default now(),
  posts_checked integer not null default 0,
  comments_analyzed integer not null default 0,
  report text not null
);

create index postari_artist_idx on public.postari (artist_key, published_at desc);
create index comentarii_artist_status_idx on public.comentarii (artist_key, reply_status);
create index comentarii_post_idx on public.comentarii (post_key);
create index rapoarte_artist_idx on public.rapoarte (artist_key, created_at desc);

alter table public.artisti enable row level security;
alter table public.reguli_raspuns enable row level security;
alter table public.postari enable row level security;
alter table public.comentarii enable row level security;
alter table public.rapoarte enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on public.artisti, public.reguli_raspuns, public.postari, public.comentarii, public.rapoarte to service_role;

insert into public.artisti (artist_key, name, youtube_handle, instagram_handle) values ('albertnbn', 'Albert NBN', '@albertnbn', 'albertnbn');

insert into public.reguli_raspuns (artist_key, category, mode, instructions) values
  ('albertnbn', 'intrebare_concert', 'draft', 'Raspunde scurt. Spune ca anunturile apar pe paginile oficiale.'),
  ('albertnbn', 'intrebare_lansare', 'draft', 'Raspunde scurt, fara sa promiti o data.'),
  ('albertnbn', 'compliment', 'off', 'Multumeste scurt si firesc.'),
  ('albertnbn', 'critica', 'off', ''),
  ('albertnbn', 'colaborare', 'off', ''),
  ('albertnbn', 'spam_ura', 'off', ''),
  ('albertnbn', 'altele', 'off', '');
