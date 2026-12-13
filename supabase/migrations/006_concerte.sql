create table public.concerte (
  id bigint generated always as identity primary key,
  artist_key text not null,
  data date not null,
  ora text not null default '',
  oras text not null,
  loc text not null default '',
  onorariu numeric not null default 0 check (onorariu >= 0),
  avans numeric not null default 0 check (avans >= 0),
  moneda text not null default 'EUR' check (moneda in ('EUR', 'RON', 'MDL')),
  stare text not null default 'cerere' check (stare in ('cerere', 'confirmat', 'anulat')),
  plata text not null default 'neachitat' check (plata in ('neachitat', 'avans', 'achitat')),
  contact text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);
alter table public.concerte enable row level security;
create index concerte_artist_data on public.concerte (artist_key, data);
