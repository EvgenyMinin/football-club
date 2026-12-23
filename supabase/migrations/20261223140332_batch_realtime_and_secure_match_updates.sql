alter table public.player_match_stats
  drop constraint player_match_stats_team_check,
  add constraint player_match_stats_team_check check (team in ('A', 'B', 'C', 'D'));

-- One invalidation per affected data set in the transaction, including mixed
-- INSERT / UPDATE batches. The client reloads the committed state under RLS.
create or replace function public.broadcast_football_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  group_key uuid;
  training_key uuid;
  match_key uuid;
  event_key text;
  sent jsonb;
begin
  case tg_table_name
    when 'profiles' then
      perform realtime.send(
        jsonb_build_object('table', tg_table_name),
        'change', 'football:' || gm.group_id::text, true
      )
      from public.group_members gm where gm.user_id = new.id;
      return null;
    when 'group_members' then
      group_key := coalesce(new.group_id, old.group_id);
    when 'trainings' then
      group_key := coalesce(new.group_id, old.group_id);
      training_key := coalesce(new.id, old.id);
    when 'training_signups', 'matches' then
      training_key := coalesce(new.training_id, old.training_id);
    when 'player_match_stats' then
      match_key := coalesce(new.match_id, old.match_id);
  end case;

  event_key := tg_table_name || ':' || coalesce(match_key, training_key, group_key)::text;
  sent := coalesce(nullif(current_setting('football.sent_updates', true), '')::jsonb, '{}');
  if sent ? event_key then
    return null;
  end if;

  if match_key is not null then
    select training_id into training_key from public.matches where id = match_key;
  end if;
  if group_key is null then
    select group_id into group_key from public.trainings where id = training_key;
  end if;

  if group_key is not null then
    perform set_config('football.sent_updates', (sent || jsonb_build_object(event_key, true))::text, true);
    perform realtime.send(
      jsonb_strip_nulls(jsonb_build_object(
        'trainingId', training_key, 'matchId', match_key, 'table', tg_table_name
      )),
      'change', 'football:' || group_key::text, true
    );
  end if;
  return null;
end;
$$;

-- Request IDs survive a lost HTTP response and expire with the match.
create schema if not exists football_private;
revoke all on schema football_private from public, anon, authenticated;

create table football_private.match_stat_requests (
  match_id uuid not null references public.matches(id) on delete cascade,
  actor_id uuid not null,
  request_id uuid not null,
  primary key (match_id, actor_id, request_id)
);
alter table football_private.match_stat_requests enable row level security;
revoke all on football_private.match_stat_requests from public, anon, authenticated;

create function public.adjust_match_stats(p_match_id uuid, p_request_id uuid, p_changes jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  game public.matches%rowtype;
  change record;
begin
  -- Serialize against publication and other scorekeepers for this match only.
  select m.* into game
  from public.matches m
  join public.trainings t on t.id = m.training_id
  join public.group_members gm on gm.group_id = t.group_id
  where m.id = p_match_id and gm.user_id = actor and gm.role in ('owner', 'admin', 'captain')
  for update of m
  for share of gm;

  if not found then
    raise exception 'Нет прав на редактирование матча' using errcode = '42501';
  end if;

  insert into football_private.match_stat_requests values (p_match_id, actor, p_request_id)
  on conflict do nothing;
  if not found then
    return;
  end if;

  if game.is_published then
    raise exception 'Сначала верните матч в черновик';
  end if;
  if p_changes is null or jsonb_array_length(p_changes) not between 1 and 2 then
    raise exception 'Некорректное число изменений';
  end if;

  -- Undoing a goal and its assist is a single atomic operation.
  for change in
    select * from jsonb_to_recordset(p_changes) as c(user_id uuid, team text, field text, delta integer)
  loop
    if change.field is null or change.field not in ('goals', 'assists', 'own_goals')
       or change.delta is null or change.delta not in (-1, 1) then
      raise exception 'Некорректное изменение статистики';
    end if;

    perform 1 from public.training_signups s
    where s.training_id = game.training_id and s.user_id = change.user_id
      and s.status = 'going' and s.team = change.team and s.team in (game.team_a, game.team_b)
    for share;
    if not found then
      raise exception 'Состав изменился. Проверьте команду игрока';
    end if;

    insert into public.player_match_stats (match_id, user_id, team)
    values (game.id, change.user_id, change.team)
    on conflict (match_id, user_id) do nothing;

    update public.player_match_stats
    set goals = coalesce(goals, 0) + case when change.field = 'goals' then change.delta else 0 end,
        assists = coalesce(assists, 0) + case when change.field = 'assists' then change.delta else 0 end,
        own_goals = coalesce(own_goals, 0) + case when change.field = 'own_goals' then change.delta else 0 end
    where match_id = game.id and user_id = change.user_id and team = change.team;
    if not found then
      raise exception 'Статистика игрока относится к другой команде';
    end if;
  end loop;
end;
$$;

revoke all on function public.adjust_match_stats(uuid, uuid, jsonb) from public, anon;
grant execute on function public.adjust_match_stats(uuid, uuid, jsonb) to authenticated;
