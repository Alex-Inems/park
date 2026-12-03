create extension if not exists pgcrypto;

create table if not exists public.players (
  id uuid primary key,
  name text not null default '',
  look integer[] not null default array[2, 0, 0, 0, 0]::integer[],
  cash integer not null default 0,
  items jsonb not null default '[]'::jsonb,
  preferences jsonb not null default '{}'::jsonb,
  login_count integer not null default 0,
  last_ip text,
  last_country text,
  last_region text,
  last_city text,
  last_timezone text,
  last_locale text,
  last_platform text,
  last_user_agent text,
  last_login_at timestamptz,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.player_logins (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  logged_in_at timestamptz not null default now(),
  event text not null default 'login',
  ip text,
  country text,
  region text,
  city text,
  latitude double precision,
  longitude double precision,
  timezone text,
  locale text,
  languages text,
  language text,
  platform text,
  user_agent text,
  referrer text,
  screen text,
  standalone boolean,
  source text
);

create index if not exists player_logins_player_id_idx on public.player_logins (player_id, logged_in_at desc);
create index if not exists player_logins_logged_in_at_idx on public.player_logins (logged_in_at desc);
create index if not exists players_last_seen_idx on public.players (last_seen_at desc);

alter table public.players enable row level security;
alter table public.player_logins enable row level security;

grant select, insert, update, delete on public.players to service_role;
grant select, insert, update, delete on public.player_logins to service_role;

notify pgrst, 'reload schema';

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'realtime' and table_name = 'messages') then
    execute $policy$
      drop policy if exists hangout_park_select on realtime.messages;
      drop policy if exists hangout_park_insert on realtime.messages;
      create policy hangout_park_select on realtime.messages
        for select to anon, authenticated
        using (realtime.topic() = 'hangout-park');
      create policy hangout_park_insert on realtime.messages
        for insert to anon, authenticated
        with check (realtime.topic() = 'hangout-park');
    $policy$;
  end if;
end
$$;
