alter table public.artisti add column if not exists channel_id text;
alter table public.artisti add column if not exists thumbnail_url text;
alter table public.artisti add column if not exists subscribers bigint;
alter table public.artisti add column if not exists description text;

create table if not exists public.statistici_zilnice (
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  zi date not null default current_date,
  subscribers bigint,
  views bigint,
  videos bigint,
  primary key (artist_key, zi)
);

create table if not exists public.preferinte_brand (
  artist_key text primary key references public.artisti(artist_key) on delete cascade,
  zona text not null default 'ambele' check (zona in ('local', 'international', 'ambele')),
  categorii text[] not null default '{}',
  excluse text[] not null default '{alcool,jocuri de noroc,tutun}',
  dorinta text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.branduri (
  id bigint generated always as identity primary key,
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  nume text not null,
  tara text not null default '',
  zona text not null default 'local',
  categorie text not null default '',
  scor int not null default 0,
  motiv text not null default '',
  activare text not null default '',
  riscuri text not null default '',
  valoare_estimata text not null default '',
  website text not null default '',
  surse jsonb not null default '[]',
  email_subiect text not null default '',
  email_text text not null default '',
  oferta text not null default '',
  analiza_oferta jsonb,
  status text not null default 'idee' check (status in ('idee', 'de_contactat', 'contactat', 'negociere', 'semnat', 'respins')),
  created_at timestamptz not null default now(),
  unique (artist_key, nume)
);

create table if not exists public.continut (
  id bigint generated always as identity primary key,
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  post_key text,
  titlu text not null default '',
  pachet jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.sarcini (
  id bigint generated always as identity primary key,
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  titlu text not null,
  detalii text not null default '',
  agent text not null default 'manager',
  prioritate int not null default 2,
  zi date,
  status text not null default 'de_facut' check (status in ('de_facut', 'in_lucru', 'gata')),
  sursa text not null default 'manager',
  created_at timestamptz not null default now()
);

create table if not exists public.analize (
  id bigint generated always as identity primary key,
  artist_key text not null references public.artisti(artist_key) on delete cascade,
  tip text not null,
  continut jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.jurnal (
  id bigint generated always as identity primary key,
  artist_key text,
  agent text not null,
  actiune text not null,
  stare text not null default 'ok',
  detalii text not null default '',
  cost_usd numeric(10, 5) not null default 0,
  durata_ms int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.intern (
  cheie text primary key,
  valoare text not null
);

insert into public.intern (cheie, valoare)
values ('token', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (cheie) do nothing;

alter table public.statistici_zilnice enable row level security;
alter table public.preferinte_brand enable row level security;
alter table public.branduri enable row level security;
alter table public.continut enable row level security;
alter table public.sarcini enable row level security;
alter table public.analize enable row level security;
alter table public.jurnal enable row level security;
alter table public.intern enable row level security;

revoke all on public.statistici_zilnice, public.preferinte_brand, public.branduri, public.continut, public.sarcini, public.analize, public.jurnal, public.intern from anon, authenticated;

create or replace function public.darwin_stare(p_artist text)
returns jsonb
language sql
stable
set search_path = public
as $$
select jsonb_build_object(
  'artisti', (select coalesce(jsonb_agg(jsonb_build_object('artist_key', artist_key, 'name', name, 'handle', youtube_handle) order by created_at), '[]') from artisti where active),
  'artist', (select to_jsonb(a) from artisti a where a.artist_key = p_artist),
  'totaluri', (select jsonb_build_object(
      'comentarii', count(*),
      'analizate', count(sentiment),
      'pozitiv', count(*) filter (where sentiment = 'pozitiv'),
      'neutru', count(*) filter (where sentiment = 'neutru'),
      'negativ', count(*) filter (where sentiment = 'negativ'),
      'ciorne', count(*) filter (where reply_status = 'ciorna'),
      'aprobate', count(*) filter (where reply_status in ('aprobat', 'trimis')))
    from comentarii where artist_key = p_artist),
  'categorii', (select coalesce(jsonb_object_agg(category, n), '{}') from (select category, count(*) n from comentarii where artist_key = p_artist and category is not null group by category) c),
  'teme', (select coalesce(jsonb_agg(t), '[]') from (select translate(lower(topic), 'ăâîșşțţ', 'aaisstt') tema, count(*) n, count(*) filter (where sentiment = 'negativ') negativ from comentarii where artist_key = p_artist and coalesce(topic, '') <> '' and lower(topic) not like '%general%' group by 1 order by count(*) desc limit 14) t),
  'momente', (select coalesce(jsonb_agg(m), '[]') from (select post_key, (moment_sec / 5) * 5 secunda, count(*) n, sum(likes) aprecieri from comentarii where artist_key = p_artist and moment_sec is not null and moment_sec between 1 and 900 and sentiment is distinct from 'negativ' group by post_key, (moment_sec / 5) * 5 order by count(*) desc, sum(likes) desc limit 30) m),
  'postari', (select coalesce(jsonb_agg(x), '[]') from (
      select p.post_key, p.post_id, p.title, p.url, p.published_at, p.views, p.likes, p.comments_count,
        count(c.comment_key) filter (where c.sentiment = 'pozitiv') pozitiv,
        count(c.comment_key) filter (where c.sentiment = 'negativ') negativ,
        count(c.sentiment) analizate
      from postari p left join comentarii c on c.post_key = p.post_key
      where p.artist_key = p_artist and p.views > 0
      group by p.post_key order by p.published_at desc limit 12) x),
  'iubesc', (select coalesce(jsonb_agg(x), '[]') from (select comment_key, author, text, likes, post_id, reply_status from comentarii where artist_key = p_artist and sentiment = 'pozitiv' order by likes desc limit 8) x),
  'critici', (select coalesce(jsonb_agg(x), '[]') from (select comment_key, author, text, likes, post_id, reply_status from comentarii where artist_key = p_artist and sentiment = 'negativ' order by likes desc limit 8) x),
  'superfani', (select coalesce(jsonb_agg(x), '[]') from (
      select author, count(*) comentarii, count(distinct post_key) videoclipuri, sum(likes) aprecieri,
        (array_agg(comment_key order by published_at desc))[1] comment_key,
        (array_agg(text order by published_at desc))[1] ultimul
      from comentarii where artist_key = p_artist and sentiment = 'pozitiv' and coalesce(author, '') <> ''
      group by author having count(*) > 1
      order by count(distinct post_key) desc, count(*) desc, sum(likes) desc limit 8) x),
  'coada', (select coalesce(jsonb_agg(x), '[]') from (
      select c.comment_key, c.comment_id, c.post_id, c.author, c.text, c.likes, c.category, c.reply_draft, c.reply_status, p.title post_title
      from comentarii c join postari p on p.post_key = c.post_key
      where c.artist_key = p_artist and c.reply_status in ('ciorna', 'aprobat')
      order by (c.reply_status = 'ciorna') desc, (position('?' in c.text) > 0) desc, c.likes desc, c.published_at desc limit 40) x),
  'raport', (select to_jsonb(r) from (select report, created_at, comments_analyzed from rapoarte where artist_key = p_artist order by id desc limit 1) r),
  'reguli', (select coalesce(jsonb_agg(x order by x.category), '[]') from (select category, mode, instructions from reguli_raspuns where artist_key = p_artist) x),
  'preferinte', (select to_jsonb(p) from preferinte_brand p where p.artist_key = p_artist),
  'branduri', (select coalesce(jsonb_agg(to_jsonb(b) order by (b.status = 'respins'), (coalesce(b.oferta, '') <> '') desc, b.scor desc), '[]') from branduri b where b.artist_key = p_artist),
  'continut', (select coalesce(jsonb_agg(x), '[]') from (select id, post_key, titlu, pachet, created_at from continut where artist_key = p_artist order by id desc limit 6) x),
  'sarcini', (select coalesce(jsonb_agg(to_jsonb(s) order by s.zi nulls last, s.prioritate, s.id), '[]') from sarcini s where s.artist_key = p_artist),
  'manager', (select to_jsonb(x) from (select continut, created_at from analize where artist_key = p_artist and tip = 'manager' order by id desc limit 1) x),
  'analiza', (select to_jsonb(x) from (select continut, created_at from analize where artist_key = p_artist and tip = 'sef' order by id desc limit 1) x),
  'jurnal', (select coalesce(jsonb_agg(x), '[]') from (select agent, actiune, stare, detalii, cost_usd, durata_ms, created_at from jurnal where artist_key = p_artist or artist_key is null order by id desc limit 30) x),
  'cost_azi', (select coalesce(sum(cost_usd), 0) from jurnal where created_at >= date_trunc('day', now())),
  'cost_total', (select coalesce(sum(cost_usd), 0) from jurnal),
  'evolutie', (select coalesce(jsonb_agg(x order by x.zi), '[]') from (select zi, subscribers, views from statistici_zilnice where artist_key = p_artist order by zi desc limit 30) x)
)
$$;

revoke all on function public.darwin_stare(text) from public, anon, authenticated;
grant execute on function public.darwin_stare(text) to service_role;
