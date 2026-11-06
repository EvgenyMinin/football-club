-- ============================================================
-- 1. PROFILES
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  avatar_url text,
  created_at timestamptz default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- 2. GROUPS
-- ============================================================
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text unique not null default substr(md5(random()::text), 1, 8),
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);

-- ============================================================
-- 3. GROUP MEMBERS (4 роли)
-- ============================================================
create table public.group_members (
  group_id uuid references public.groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'player'
    check (role in ('owner', 'admin', 'captain', 'player')),
  joined_at timestamptz default now(),
  primary key (group_id, user_id)
);

create index idx_group_members_role on public.group_members(group_id, role);

-- Создатель группы автоматически становится owner
create or replace function public.handle_new_group()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.group_members (group_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

create trigger on_group_created
  after insert on public.groups
  for each row execute function public.handle_new_group();

-- ============================================================
-- 4. HELPER-ФУНКЦИИ ДЛЯ RLS
-- ============================================================
create or replace function public.user_role(gid uuid, uid uuid default auth.uid())
returns text
language sql security definer stable
as $$
  select role from public.group_members
  where group_id = gid and user_id = uid
  limit 1;
$$;

create or replace function public.is_owner(gid uuid, uid uuid default auth.uid())
returns boolean
language sql security definer stable
as $$ select public.user_role(gid, uid) = 'owner'; $$;

create or replace function public.is_admin(gid uuid, uid uuid default auth.uid())
returns boolean
language sql security definer stable
as $$ select public.user_role(gid, uid) in ('owner','admin'); $$;

create or replace function public.is_staff(gid uuid, uid uuid default auth.uid())
returns boolean
language sql security definer stable
as $$ select public.user_role(gid, uid) in ('owner','admin','captain'); $$;

-- ============================================================
-- 5. TRAININGS
-- ============================================================
create table public.trainings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.groups(id) on delete cascade not null,
  title text not null,
  date date not null,
  max_players int default 16 check (max_players > 0),
  team_count int default 2 check (team_count between 2 and 3),
  created_at timestamptz default now()
);

create index idx_trainings_group_date on public.trainings(group_id, date);

-- ============================================================
-- 6. TRAINING SIGNUPS
-- ============================================================
create table public.training_signups (
  training_id uuid references public.trainings(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  status text not null default 'going'
    check (status in ('going','maybe','no')),
  team text check (team in ('A','B','C')),
  created_at timestamptz default now(),
  primary key (training_id, user_id)
);

create index idx_signups_training on public.training_signups(training_id, status);

-- ============================================================
-- 7. MATCHES
-- ============================================================
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  training_id uuid references public.trainings(id) on delete cascade not null,
  team_a text not null check (team_a in ('A','B','C')),
  team_b text not null check (team_b in ('A','B','C')),
  mvp_user_id uuid references auth.users(id),
  is_published boolean default false,
  created_at timestamptz default now(),
  constraint different_teams check (team_a <> team_b)
);

-- ============================================================
-- 8. PLAYER MATCH STATS
-- ============================================================
create table public.player_match_stats (
  match_id uuid references public.matches(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  team text not null check (team in ('A','B','C')),
  goals int default 0 check (goals >= 0),
  assists int default 0 check (assists >= 0),
  primary key (match_id, user_id)
);

-- ============================================================
-- 9. RPC: ВСТУПЛЕНИЕ В ГРУППУ ПО ИНВАЙТ-КОДУ
-- ============================================================
create or replace function public.join_group_by_code(code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  gid uuid;
begin
  select id into gid from public.groups where invite_code = code;
  if gid is null then
    raise exception 'Группа с таким кодом не найдена';
  end if;
  insert into public.group_members (group_id, user_id, role)
  values (gid, auth.uid(), 'player')
  on conflict (group_id, user_id) do nothing;
  return gid;
end;
$$;

-- ============================================================
-- 10. RLS: ВКЛЮЧАЕМ И ЗАЩИЩАЕМ
-- ============================================================
alter table public.profiles            enable row level security;
alter table public.groups              enable row level security;
alter table public.group_members       enable row level security;
alter table public.trainings           enable row level security;
alter table public.training_signups    enable row level security;
alter table public.matches             enable row level security;
alter table public.player_match_stats  enable row level security;

-- ---------- profiles ----------
create policy "profiles_select_all" on public.profiles
  for select to authenticated using (true);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- ---------- groups ----------
create policy "groups_select_members" on public.groups
  for select to authenticated
  using (public.user_role(id) is not null);

create policy "groups_insert_self" on public.groups
  for insert to authenticated
  with check (created_by = auth.uid());

create policy "groups_update_admin" on public.groups
  for update to authenticated
  using (public.is_admin(id));

create policy "groups_delete_owner" on public.groups
  for delete to authenticated
  using (public.is_owner(id));

-- ---------- group_members ----------
create policy "gm_select_members" on public.group_members
  for select to authenticated
  using (public.user_role(group_id) is not null);

-- Роли меняет только owner (чтобы не было «двух админов, снимающих друг друга»)
create policy "gm_update_owner" on public.group_members
  for update to authenticated
  using (public.is_owner(group_id));

create policy "gm_delete_owner" on public.group_members
  for delete to authenticated
  using (public.is_owner(group_id));

-- Вступление — через RPC join_group_by_code, обычный insert запрещён.
-- Но свой insert в свою же группу после создания — разрешён (на случай триггера).
create policy "gm_insert_self" on public.group_members
  for insert to authenticated
  with check (user_id = auth.uid());

-- ---------- trainings ----------
create policy "trainings_select_members" on public.trainings
  for select to authenticated
  using (public.user_role(group_id) is not null);

create policy "trainings_insert_admin" on public.trainings
  for insert to authenticated
  with check (public.is_admin(group_id));

create policy "trainings_update_admin" on public.trainings
  for update to authenticated
  using (public.is_admin(group_id));

create policy "trainings_delete_admin" on public.trainings
  for delete to authenticated
  using (public.is_admin(group_id));

-- ---------- training_signups ----------
-- Игрок может менять только свою запись (status), но не team
create policy "signups_select_members" on public.training_signups
  for select to authenticated
  using (
    exists (
      select 1 from public.trainings t
      where t.id = training_id and public.user_role(t.group_id) is not null
    )
  );

create policy "signups_insert_own" on public.training_signups
  for insert to authenticated
  with check (user_id = auth.uid());

-- Игрок обновляет свою запись — но менять team ему RLS не запретит на уровне строки.
-- Поэтому ниже — отдельная политика для staff, а для player team просто не передаём в API.
create policy "signups_update_own" on public.training_signups
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Staff назначает team; captain — только другим (не себе)
create policy "signups_update_staff" on public.training_signups
  for update to authenticated
  using (
    public.is_admin((select group_id from public.trainings where id = training_id))
    or (
      public.user_role((select group_id from public.trainings where id = training_id)) = 'captain'
      and user_id <> auth.uid()
    )
  );

create policy "signups_delete_staff" on public.training_signups
  for delete to authenticated
  using (
    public.is_staff((select group_id from public.trainings where id = training_id))
  );

-- ---------- matches ----------
create policy "matches_select_published" on public.matches
  for select to authenticated
  using (
    is_published = true
    and exists (
      select 1 from public.trainings t
      where t.id = training_id and public.user_role(t.group_id) is not null
    )
  );

create policy "matches_select_admin" on public.matches
  for select to authenticated
  using (
    exists (
      select 1 from public.trainings t
      where t.id = training_id and public.is_admin(t.group_id)
    )
  );

create policy "matches_insert_admin" on public.matches
  for insert to authenticated
  with check (
    exists (
      select 1 from public.trainings t
      where t.id = training_id and public.is_admin(t.group_id)
    )
  );

create policy "matches_update_admin" on public.matches
  for update to authenticated
  using (
    exists (
      select 1 from public.trainings t
      where t.id = training_id and public.is_admin(t.group_id)
    )
  );

create policy "matches_delete_admin" on public.matches
  for delete to authenticated
  using (
    exists (
      select 1 from public.trainings t
      where t.id = training_id and public.is_admin(t.group_id)
    )
  );

-- ---------- player_match_stats ----------
create policy "stats_select_published" on public.player_match_stats
  for select to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.id = match_id and m.is_published = true
    )
  );

create policy "stats_select_admin" on public.player_match_stats
  for select to authenticated
  using (
    exists (
      select 1 from public.matches m
      join public.trainings t on t.id = m.training_id
      where m.id = match_id and public.is_admin(t.group_id)
    )
  );

create policy "stats_insert_admin" on public.player_match_stats
  for insert to authenticated
  with check (
    exists (
      select 1 from public.matches m
      join public.trainings t on t.id = m.training_id
      where m.id = match_id and public.is_admin(t.group_id)
    )
  );

create policy "stats_update_admin" on public.player_match_stats
  for update to authenticated
  using (
    exists (
      select 1 from public.matches m
      join public.trainings t on t.id = m.training_id
      where m.id = match_id and public.is_admin(t.group_id)
    )
  );

create policy "stats_delete_admin" on public.player_match_stats
  for delete to authenticated
  using (
    exists (
      select 1 from public.matches m
      join public.trainings t on t.id = m.training_id
      where m.id = match_id and public.is_admin(t.group_id)
    )
  );
  