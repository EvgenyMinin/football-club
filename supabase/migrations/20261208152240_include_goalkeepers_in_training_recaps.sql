create or replace function public.get_training_recap(p_training_id uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with training as (
    select * from public.trainings where id = p_training_id and is_completed
  ), published_matches as (
    select m.* from public.matches m join training t on t.id = m.training_id
    where m.is_published
  ), scores as (
    select m.id, m.round, m.created_at, m.team_a, m.team_b,
      coalesce(sum(case when s.team = m.team_a then s.goals
                        when s.team = m.team_b then s.own_goals end), 0) as score_a,
      coalesce(sum(case when s.team = m.team_b then s.goals
                        when s.team = m.team_a then s.own_goals end), 0) as score_b
    from published_matches m left join public.player_match_stats s on s.match_id = m.id
    group by m.id, m.round, m.created_at, m.team_a, m.team_b
  ), players as (
    select s.team, btrim(p.name) as name, sum(s.goals) as goals, sum(s.assists) as assists
    from published_matches m
    join public.player_match_stats s on s.match_id = m.id
    join public.profiles p on p.id = s.user_id
    group by s.team, p.id, p.name
    having sum(s.goals) > 0 or sum(s.assists) > 0
  ), goalkeepers as (
    select btrim(p.name) as name, s.team, count(*) as matches,
      count(*) filter (
        where (s.team = m.team_a and m.score_b = 0)
           or (s.team = m.team_b and m.score_a = 0)
      ) as clean_sheets
    from scores m
    join public.player_match_stats s on s.match_id = m.id
      and s.team in (m.team_a, m.team_b)
    join public.profiles p on p.id = s.user_id
    -- These four players always play in goal in the recap group.
    where exists (
      select 1 from training where group_id = 'e8fa74e1-e690-4a9d-b038-30d47c0c55c5'
    ) and replace(lower(btrim(p.name)), 'ё', 'е') in (
      'анатолий плешанов', 'игорь мизгирев', 'антон степанов', 'иван воробьев'
    )
    group by p.id, p.name, s.team
  )
  select jsonb_build_object(
    'group_id', t.group_id,
    'date', t.date,
    'teams', jsonb_build_object('A', t.team_a_name, 'B', t.team_b_name,
                               'C', t.team_c_name, 'D', t.team_d_name),
    'matches', coalesce((select jsonb_agg(
      jsonb_build_object('round', round, 'team_a', team_a, 'team_b', team_b,
                         'score_a', score_a, 'score_b', score_b)
      order by round, created_at, id) from scores), '[]'::jsonb),
    'players', coalesce((select jsonb_agg(to_jsonb(players)
      order by goals + assists desc, goals desc, team, name) from players), '[]'::jsonb),
    'goalkeepers', coalesce((select jsonb_agg(to_jsonb(goalkeepers)
      order by clean_sheets desc, matches desc, team, name) from goalkeepers), '[]'::jsonb),
    'recent_posts', coalesce((
      select jsonb_agg(recent.published_text order by recent.date desc) from (
        select j.published_text, previous.date
        from telegram_private.training_recap_jobs j
        join public.trainings previous on previous.id = j.training_id
        where previous.group_id = t.group_id and previous.date < t.date
          and j.published_text is not null
        order by previous.date desc, previous.id
        limit 3
      ) recent
    ), '[]'::jsonb)
  )
  from training t;
$$;
