create schema if not exists player_stats_internal;
grant usage on schema player_stats_internal to authenticated;

create function player_stats_internal.scored_matches(
  p_group_id uuid,
  p_start_date date,
  p_end_date date,
  p_user_id uuid
)
returns table (
  match_id uuid, training_id uuid, played_at timestamptz, title text,
  user_id uuid, team text, goals integer, assists integer, own_goals integer,
  score_for bigint, score_against bigint
)
language sql stable security invoker set search_path = ''
as $$
  with match_stats as (
    select m.id, m.training_id, m.created_at, t.title, m.team_a, m.team_b,
           s.user_id, s.team, s.goals, s.assists, coalesce(s.own_goals, 0) as own_goals,
           sum(case s.team when m.team_a then s.goals when m.team_b then s.own_goals end)
             over (partition by m.id) as score_a,
           sum(case s.team when m.team_b then s.goals when m.team_a then s.own_goals end)
             over (partition by m.id) as score_b
    from public.trainings t
    join public.matches m on m.training_id = t.id and m.is_published
    join public.player_match_stats s on s.match_id = m.id
    where t.group_id = p_group_id
      and (p_start_date is null or m.created_at >= p_start_date::timestamp at time zone 'UTC')
      and (p_end_date is null or m.created_at < (p_end_date + 1)::timestamp at time zone 'UTC')
      and (p_user_id is null or exists (
        select 1 from public.player_match_stats player
        where player.match_id = m.id and player.user_id = p_user_id
      ))
  )
  select id, training_id, coalesce(created_at, 'epoch'::timestamptz), title, user_id, team, goals, assists, own_goals,
         coalesce(case team when team_a then score_a when team_b then score_b end, 0),
         coalesce(case team when team_a then score_b when team_b then score_a end, 0)
  from match_stats
  where p_user_id is null or user_id = p_user_id;
$$;

revoke execute on function player_stats_internal.scored_matches(uuid, date, date, uuid) from public, anon;
grant execute on function player_stats_internal.scored_matches(uuid, date, date, uuid) to authenticated;

create function public.get_group_player_statistics(
  p_group_id uuid,
  p_start_date date default null,
  p_end_date date default null
)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with totals as (
    select user_id, count(*) as games, sum(goals) as goals, sum(assists) as assists,
           sum(own_goals) as own_goals,
           sum(score_for - score_against + goals + assists - own_goals) as utility,
           count(*) filter (where score_for > score_against) as wins,
           count(*) filter (where score_for = score_against) as draws,
           count(*) filter (where score_for < score_against) as losses
    from player_stats_internal.scored_matches(p_group_id, p_start_date, p_end_date, null)
    group by user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'userId', p.id, 'name', p.name, 'is_virtual', p.is_virtual,
    'games', coalesce(a.games, 0), 'goals', coalesce(a.goals, 0),
    'assists', coalesce(a.assists, 0), 'ownGoals', coalesce(a.own_goals, 0),
    'goalContributions', coalesce(a.goals + a.assists, 0), 'utility', coalesce(a.utility, 0),
    'wins', coalesce(a.wins, 0), 'draws', coalesce(a.draws, 0), 'losses', coalesce(a.losses, 0),
    'winRate', coalesce(round(a.wins * 100.0 / a.games), 0)
  ) order by p.id), '[]'::jsonb)
  from public.group_members gm
  join public.profiles p on p.id = gm.user_id
  left join totals a on a.user_id = p.id
  where gm.group_id = p_group_id;
$$;

create function public.get_player_statistics(p_group_id uuid, p_user_id uuid)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with history as materialized (
    select *, score_for - score_against + goals + assists - own_goals as utility,
           case when score_for > score_against then 'win'
                when score_for < score_against then 'loss' else 'draw' end as result
    from player_stats_internal.scored_matches(p_group_id, null, null, p_user_id)
    where p_user_id is not null
  ), form as (
    select max(played_at) as date, sum(goals) as goals, sum(assists) as assists,
           sum(utility) as utility, count(*) as matches
    from history
    group by training_id
    order by max(played_at) desc, training_id desc
    limit 10
  ), recent_results as (
    select result, played_at, match_id from history
    order by played_at desc, match_id desc
    limit 8
  )
  select jsonb_build_object(
    'games', count(*), 'goals', coalesce(sum(goals), 0),
    'assists', coalesce(sum(assists), 0), 'ownGoals', coalesce(sum(own_goals), 0),
    'wins', count(*) filter (where result = 'win'), 'utility', coalesce(sum(utility), 0),
    'form', (select coalesce(jsonb_agg(to_jsonb(form) order by date), '[]'::jsonb) from form),
    'recentResults', (select coalesce(jsonb_agg(
      jsonb_build_object('matchId', match_id, 'result', result) order by played_at desc, match_id desc
    ), '[]'::jsonb) from recent_results)
  )
  from history;
$$;

revoke execute on function public.get_group_player_statistics(uuid, date, date) from public, anon;
revoke execute on function public.get_player_statistics(uuid, uuid) from public, anon;
grant execute on function public.get_group_player_statistics(uuid, date, date) to authenticated;
grant execute on function public.get_player_statistics(uuid, uuid) to authenticated;

