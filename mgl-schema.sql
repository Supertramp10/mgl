-- =====================================================================
-- MGL — Mzansi Gaming League
-- Postgres schema for Supabase. Paste into SQL Editor and run once.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- types
create type player_role   as enum ('carry','mid','offlane','support','hard_support','coach','sub');
create type member_status as enum ('active','pending','left','removed');
create type reg_status    as enum ('pending','approved','rejected','withdrawn');
create type match_status  as enum ('scheduled','live','awaiting_confirm','confirmed','disputed','forfeit','cancelled');
create type sub_status    as enum ('pending','confirmed','rejected','auto_confirmed');
create type dispute_status as enum ('open','under_review','resolved','dismissed');
create type province as enum (
  'Western Cape','Eastern Cape','Northern Cape','Free State','KwaZulu-Natal',
  'North West','Gauteng','Mpumalanga','Limpopo'
);

-- ------------------------------------------------------------- profiles
-- One row per authenticated user. Auto-created by trigger on signup.
create table profiles (
  id            uuid primary key references auth.users on delete cascade,
  handle        text unique not null check (handle ~ '^[a-zA-Z0-9_]{3,20}$'),
  display_name  text not null,
  province      province,
  city          text,
  main_role     player_role,
  mmr           int check (mmr between 0 and 15000),
  steam_id64    text unique,          -- needed for OpenDota roster verification
  discord_id    text unique,
  avatar_url    text,
  is_admin      boolean not null default false,
  created_at    timestamptz not null default now()
);

create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, handle, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'user_name', 'player_' || substr(new.id::text,1,8)),
    coalesce(new.raw_user_meta_data->>'full_name', 'New player'),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------- teams
create table teams (
  id          uuid primary key default gen_random_uuid(),
  name        text unique not null,
  tag         text unique not null check (char_length(tag) between 2 and 5),
  slug        text unique not null,
  province    province,
  city        text,
  logo_url    text,
  about       text,
  socials     jsonb not null default '{}'::jsonb,
  verified    boolean not null default false,
  founded_on  date,
  created_by  uuid not null references profiles,
  created_at  timestamptz not null default now()
);

create table team_members (
  team_id    uuid not null references teams on delete cascade,
  profile_id uuid not null references profiles on delete cascade,
  role       player_role not null,
  is_captain boolean not null default false,
  status     member_status not null default 'pending',
  joined_at  timestamptz not null default now(),
  primary key (team_id, profile_id)
);

-- A player may only be active on one roster per game at a time.
create unique index one_active_team_per_player
  on team_members (profile_id) where status = 'active';

create unique index one_captain_per_team
  on team_members (team_id) where is_captain and status = 'active';

-- ------------------------------------------------- seasons / divisions
create table seasons (
  id        uuid primary key default gen_random_uuid(),
  name      text not null,                -- 'Season One'
  game      text not null default 'dota2',
  starts_on date not null,
  ends_on   date,
  is_active boolean not null default false
);

create table divisions (
  id                  uuid primary key default gen_random_uuid(),
  season_id           uuid not null references seasons on delete cascade,
  name                text not null,      -- 'Premier Division'
  tier                int  not null,      -- 1 = Premier, 2 = Div 1, 3 = Div 2
  format              text not null default 'Group Stage + Playoffs',
  best_of             int  not null default 3,
  max_teams           int  not null default 16,
  points_per_win      int  not null default 3,
  registration_opens  timestamptz,
  registration_closes timestamptz,
  unique (season_id, tier)
);

create table groups (
  id          uuid primary key default gen_random_uuid(),
  division_id uuid not null references divisions on delete cascade,
  name        text not null,              -- 'Group A'
  advance_count int not null default 2,   -- how many qualify for playoffs
  unique (division_id, name)
);

create table registrations (
  id           uuid primary key default gen_random_uuid(),
  division_id  uuid not null references divisions on delete cascade,
  team_id      uuid not null references teams on delete cascade,
  status       reg_status not null default 'pending',
  note         text,
  submitted_by uuid not null references profiles,
  submitted_at timestamptz not null default now(),
  reviewed_by  uuid references profiles,
  reviewed_at  timestamptz,
  unique (division_id, team_id)
);

-- -------------------------------------------------------------- matches
create table matches (
  id            uuid primary key default gen_random_uuid(),
  division_id   uuid not null references divisions on delete cascade,
  group_id      uuid references groups on delete set null,
  stage         text not null default 'group',   -- group | quarterfinal | semifinal | final
  team_a        uuid not null references teams,
  team_b        uuid not null references teams,
  scheduled_at  timestamptz not null,
  best_of       int not null default 3,
  status        match_status not null default 'scheduled',
  score_a       int not null default 0,
  score_b       int not null default 0,
  winner_id     uuid references teams,
  stream_url    text,
  caster        text,
  created_at    timestamptz not null default now(),
  check (team_a <> team_b)
);

create index matches_by_date on matches (scheduled_at);
create index matches_by_division on matches (division_id, status);

create table match_games (
  id               uuid primary key default gen_random_uuid(),
  match_id         uuid not null references matches on delete cascade,
  game_no          int not null,
  dota_match_id    bigint,
  winner_team_id   uuid references teams,
  duration_seconds int,
  opendota_checked boolean not null default false,
  opendota_agrees  boolean,
  unique (match_id, game_no)
);

-- Captain submits, opposing captain confirms. This is the core loop.
create table match_submissions (
  id             uuid primary key default gen_random_uuid(),
  match_id       uuid not null references matches on delete cascade,
  submitted_by   uuid not null references profiles,
  submitting_team uuid not null references teams,
  claimed_score_a int not null,
  claimed_score_b int not null,
  status         sub_status not null default 'pending',
  confirmed_by   uuid references profiles,
  confirmed_at   timestamptz,
  submitted_at   timestamptz not null default now(),
  auto_confirm_after timestamptz not null default (now() + interval '24 hours')
);

create table disputes (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references matches on delete cascade,
  opened_by   uuid not null references profiles,
  reason      text not null,
  status      dispute_status not null default 'open',
  resolved_by uuid references profiles,
  resolution  text,
  opened_at   timestamptz not null default now(),
  resolved_at timestamptz
);

create table news (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  slug         text unique not null,
  tag          text not null default 'League',
  body         text not null,
  cover_url    text,
  author_id    uuid references profiles,
  published_at timestamptz
);

-- ------------------------------------------------------------ standings
-- Never stored. Always derived, so it cannot drift from results.
create view standings as
with played as (
  select m.group_id, m.division_id, m.team_a as team_id,
         m.score_a as maps_for, m.score_b as maps_against,
         (m.winner_id = m.team_a) as won
  from matches m where m.status = 'confirmed'
  union all
  select m.group_id, m.division_id, m.team_b,
         m.score_b, m.score_a,
         (m.winner_id = m.team_b)
  from matches m where m.status = 'confirmed'
)
select
  p.division_id,
  p.group_id,
  p.team_id,
  count(*)                                   as played,
  count(*) filter (where p.won)               as wins,
  count(*) filter (where not p.won)           as losses,
  sum(p.maps_for)                             as maps_for,
  sum(p.maps_against)                         as maps_against,
  sum(p.maps_for) - sum(p.maps_against)       as map_diff,
  count(*) filter (where p.won) * coalesce(d.points_per_win, 3) as points,
  rank() over (
    partition by p.group_id
    order by count(*) filter (where p.won) * coalesce(d.points_per_win,3) desc,
             sum(p.maps_for) - sum(p.maps_against) desc,
             sum(p.maps_for) desc
  ) as position
from played p
join divisions d on d.id = p.division_id
group by p.division_id, p.group_id, p.team_id, d.points_per_win;

-- =====================================================================
-- ROW LEVEL SECURITY
-- Helper functions are SECURITY DEFINER to avoid policy recursion when
-- a team_members policy needs to read team_members.
-- =====================================================================

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$;

create function is_captain_of(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from team_members
    where team_id = t and profile_id = auth.uid()
      and is_captain and status = 'active'
  );
$$;

create function is_member_of(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from team_members
    where team_id = t and profile_id = auth.uid() and status = 'active'
  );
$$;

alter table profiles          enable row level security;
alter table teams             enable row level security;
alter table team_members      enable row level security;
alter table seasons           enable row level security;
alter table divisions         enable row level security;
alter table groups            enable row level security;
alter table registrations     enable row level security;
alter table matches           enable row level security;
alter table match_games       enable row level security;
alter table match_submissions enable row level security;
alter table disputes          enable row level security;
alter table news              enable row level security;

-- Public read for everything that appears on the public site.
create policy pub_read on profiles      for select using (true);
create policy pub_read on teams         for select using (true);
create policy pub_read on team_members  for select using (true);
create policy pub_read on seasons       for select using (true);
create policy pub_read on divisions     for select using (true);
create policy pub_read on groups        for select using (true);
create policy pub_read on matches       for select using (true);
create policy pub_read on match_games   for select using (true);
create policy pub_read on news          for select using (published_at is not null or is_admin());

-- Profiles: edit your own only.
create policy own_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- Teams: any signed-in user creates; captain or admin edits.
create policy create_team on teams for insert to authenticated with check (created_by = auth.uid());
create policy edit_team   on teams for update using (is_captain_of(id) or is_admin());
create policy del_team    on teams for delete using (is_admin());

-- Roster: captain manages; a player may remove themselves.
create policy cap_manage_roster on team_members for insert with check (is_captain_of(team_id) or is_admin());
create policy cap_update_roster on team_members for update using (is_captain_of(team_id) or is_admin());
create policy leave_or_remove   on team_members for delete
  using (profile_id = auth.uid() or is_captain_of(team_id) or is_admin());

-- Registrations: captain sees and creates own team's; admin sees all.
create policy reg_read   on registrations for select using (is_member_of(team_id) or is_admin());
create policy reg_create on registrations for insert with check (is_captain_of(team_id));
create policy reg_admin  on registrations for update using (is_admin());

-- Results: only a captain of a participating team may submit.
create policy sub_read on match_submissions for select using (true);
create policy sub_create on match_submissions for insert with check (
  is_captain_of(submitting_team)
  and exists (
    select 1 from matches m
    where m.id = match_id
      and submitting_team in (m.team_a, m.team_b)
      and m.status in ('scheduled','live','awaiting_confirm')
  )
);
-- The opposing captain confirms; the submitter cannot confirm their own.
create policy sub_confirm on match_submissions for update using (
  is_admin() or (
    submitted_by <> auth.uid()
    and exists (
      select 1 from matches m
      where m.id = match_id
        and (is_captain_of(m.team_a) or is_captain_of(m.team_b))
    )
  )
);

-- Matches and games are written by the server (service role) or admins.
create policy match_admin on matches    for all using (is_admin()) with check (is_admin());
create policy game_admin  on match_games for all using (is_admin()) with check (is_admin());

-- Disputes: participants open, admins resolve.
create policy dispute_read on disputes for select using (
  is_admin() or exists (
    select 1 from matches m where m.id = match_id
      and (is_member_of(m.team_a) or is_member_of(m.team_b))
  )
);
create policy dispute_open on disputes for insert with check (
  exists (select 1 from matches m where m.id = match_id
          and (is_captain_of(m.team_a) or is_captain_of(m.team_b)))
);
create policy dispute_resolve on disputes for update using (is_admin());

create policy news_admin on news for all using (is_admin()) with check (is_admin());

-- =====================================================================
-- SEED — one season so the site has something to render
-- =====================================================================
insert into seasons (name, starts_on, is_active)
values ('Season One', current_date, true);

insert into divisions (season_id, name, tier, max_teams, registration_closes)
select id, 'Premier Division', 1, 16, now() + interval '14 days' from seasons
union all
select id, 'Division 1', 2, 32, now() + interval '14 days' from seasons
union all
select id, 'Division 2', 3, 32, now() + interval '14 days' from seasons;

insert into groups (division_id, name)
select d.id, g from divisions d
cross join (values ('Group A'),('Group B'),('Group C'),('Group D')) as x(g)
where d.tier = 1;
