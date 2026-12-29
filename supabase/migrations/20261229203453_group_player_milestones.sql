-- Historical records had no group. Only migrate unambiguous histories.
alter table public.player_milestones add column group_id uuid references public.groups(id) on delete cascade;

update public.player_milestones pm
set group_id = (
  select distinct t.group_id
  from public.player_match_stats s
  join public.matches m on m.id = s.match_id
  join public.trainings t on t.id = m.training_id
  where s.user_id = pm.user_id and m.is_published
);

alter table public.player_milestones
  alter column group_id set not null,
  drop constraint player_milestones_pkey,
  add primary key (group_id, user_id, metric);
alter table public.player_milestones enable row level security;
revoke all on public.player_milestones from public, anon, authenticated;

create or replace function public.check_player_milestones_for_training(p_training_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  club uuid;
  lines text[];
begin
  select group_id into club from public.trainings where id = p_training_id and is_completed;
  if club is null then return; end if;

  -- Completion schedules the check. Stats include all published matches in this group.
  with participants as (
    select distinct s.user_id
    from public.matches m join public.player_match_stats s on s.match_id = m.id
    where m.training_id = p_training_id and m.is_published
  ), totals as (
    select s.user_id, count(distinct m.id) as games,
           sum(s.goals) as goals, sum(s.assists) as assists
    from public.trainings t
    join public.matches m on m.training_id = t.id and m.is_published
    join public.player_match_stats s on s.match_id = m.id
    join participants p on p.user_id = s.user_id
    where t.group_id = club
    group by s.user_id
  ), claimed as (
    insert into public.player_milestones as old_record (group_id, user_id, metric, milestone)
    select club, t.user_id, v.metric, (v.total / 100)::int * 100
    from totals t cross join lateral (values
      ('matches', t.games), ('goals', t.goals), ('assists', t.assists)
    ) v(metric, total)
    where v.total >= 100
    order by t.user_id, v.metric
    on conflict (group_id, user_id, metric) do update set milestone = excluded.milestone
      where old_record.milestone < excluded.milestone
    returning user_id, metric, milestone
  )
  select array_agg(
    '<b>' || replace(replace(replace(coalesce(p.name, 'Игрок'), '&', '&amp;'), '<', '&lt;'), '>', '&gt;')
    || '</b> — ' || c.milestone ||
    case c.metric when 'matches' then ' матчей' when 'goals' then ' голов' else ' голевых передач' end
    order by p.name, c.metric
  ) into lines
  from claimed c join public.profiles p on p.id = c.user_id;

  if cardinality(lines) > 0 then
    perform telegram_private.send_message(club,
      case when cardinality(lines) = 1 then '🏆 Новый рекорд!' else '🏆 Новые рекорды!' end
      || E'\n\n' || array_to_string(lines, E'\n'));
  end if;
end;
$$;
revoke execute on function public.check_player_milestones_for_training(uuid) from public, anon, authenticated;
