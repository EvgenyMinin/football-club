create function player_stats_internal.match_utility(
  goal_difference bigint,
  goals integer,
  assists integer,
  own_goals integer,
  use_match_outcome boolean default true
)
returns bigint
language sql immutable security invoker set search_path = ''
as $$
  select (case when use_match_outcome then sign(goal_difference)::integer else goal_difference end)
         + goals + assists - own_goals;
$$;

revoke execute on function player_stats_internal.match_utility(bigint, integer, integer, integer, boolean) from public, anon;
grant execute on function player_stats_internal.match_utility(bigint, integer, integer, integer, boolean) to authenticated;

create or replace function public.get_group_player_statistics(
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
           sum(player_stats_internal.match_utility(score_for - score_against, goals, assists, own_goals)) as utility,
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

create or replace function public.get_player_statistics(p_group_id uuid, p_user_id uuid)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with history as materialized (
    select *, player_stats_internal.match_utility(score_for - score_against, goals, assists, own_goals) as utility,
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

-- Match the monthly award labels shown in the app.
CREATE OR REPLACE FUNCTION public.calculate_awards_for_last_month()
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$declare
  v_month_start date;
  v_month_end date;
  v_month_key text;
  v_month_name text;
  v_group record;

  v_winners text;
  v_max int;
  v_word text;
  v_line text := '';

  v_message text;
begin
  -- Границы прошлого месяца
  v_month_start := date_trunc('month', now() - interval '1 month')::date;
  v_month_end := date_trunc('month', now())::date;

  -- Ключ для таблицы (YYYY-MM) и месяц в родительном падеже
  v_month_key := to_char(v_month_start, 'YYYY-MM');
  v_month_name := (array['января','февраля','марта','апреля','мая','июня',
                          'июля','августа','сентября','октября','ноября','декабря'])
                  [extract(month from v_month_start)::int];

  for v_group in select id, name from public.groups loop

    -- Очищаем старые награды за этот месяц
    delete from public.monthly_awards
    where group_id = v_group.id and month = v_month_key;

    v_message := '🏆 <b>Итоги ' || v_month_name || ' ' || to_char(v_month_start, 'YYYY') || ' в группе «' || v_group.name || '»!</b>' || E'\n';
    v_line := '';

    -- ===== 1. БОЛЬШЕ ВСЕХ ПОБЕД =====
    with match_scores as (
      select m.id as match_id, m.team_a, m.team_b,
        sum(case when pms.team = m.team_a then pms.goals else 0 end)
          + sum(case when pms.team = m.team_b then pms.own_goals else 0 end) as goals_a,
        sum(case when pms.team = m.team_b then pms.goals else 0 end)
          + sum(case when pms.team = m.team_a then pms.own_goals else 0 end) as goals_b
      from public.matches m
      join public.trainings t on t.id = m.training_id
      left join public.player_match_stats pms on pms.match_id = m.id
      where t.group_id = v_group.id and m.is_published = true
        and m.created_at >= v_month_start and m.created_at < v_month_end
      group by m.id, m.team_a, m.team_b
    ),
    player_wins as (
      select pms.user_id, count(*)::int as total
      from public.player_match_stats pms
      join match_scores ms on ms.match_id = pms.match_id
      where (pms.team = ms.team_a and ms.goals_a > ms.goals_b)
         or (pms.team = ms.team_b and ms.goals_b > ms.goals_a)
      group by pms.user_id
    ),
    max_wins as (select max(total) as max_total from player_wins)
    insert into public.monthly_awards (group_id, user_id, month, award_type, value)
    select v_group.id, user_id, v_month_key, 'top_wins', total
    from player_wins, max_wins
    where player_wins.total = max_wins.max_total and player_wins.total > 0;

    select max(value) into v_max
    from public.monthly_awards
    where group_id = v_group.id and month = v_month_key and award_type = 'top_wins';

    if v_max is not null then
      select string_agg(p.name, ', ') into v_winners
      from public.monthly_awards ma
      join public.profiles p on p.id = ma.user_id
      where ma.group_id = v_group.id and ma.month = v_month_key and ma.award_type = 'top_wins';

      v_word := public.plural_form(v_max, 'победа', 'победы', 'побед');
      v_line := v_line || E'\n🥇 Больше всего побед: <b>' || v_winners || '</b> — ' || v_max || ' ' || v_word;
    end if;

    -- ===== 2. ЛУЧШИЙ БОМБАРДИР =====
    with stats as (
      select pms.user_id, sum(pms.goals)::int as total
      from public.player_match_stats pms
      join public.matches m on m.id = pms.match_id
      join public.trainings t on t.id = m.training_id
      where t.group_id = v_group.id and m.is_published = true
        and m.created_at >= v_month_start and m.created_at < v_month_end
      group by pms.user_id
    ),
    max_stat as (select max(total) as max_total from stats)
    insert into public.monthly_awards (group_id, user_id, month, award_type, value)
    select v_group.id, user_id, v_month_key, 'top_scorer', total
    from stats, max_stat
    where stats.total = max_stat.max_total and stats.total > 0;

    select max(value) into v_max
    from public.monthly_awards
    where group_id = v_group.id and month = v_month_key and award_type = 'top_scorer';

    if v_max is not null then
      select string_agg(p.name, ', ') into v_winners
      from public.monthly_awards ma
      join public.profiles p on p.id = ma.user_id
      where ma.group_id = v_group.id and ma.month = v_month_key and ma.award_type = 'top_scorer';

      v_word := public.plural_form(v_max, 'гол', 'гола', 'голов');
      v_line := v_line || E'\n⚽ Лучший бомбардир: <b>' || v_winners || '</b> — ' || v_max || ' ' || v_word;
    end if;

    -- ===== 3. ЛУЧШИЙ АССИСТЕНТ =====
    with stats as (
      select pms.user_id, sum(pms.assists)::int as total
      from public.player_match_stats pms
      join public.matches m on m.id = pms.match_id
      join public.trainings t on t.id = m.training_id
      where t.group_id = v_group.id and m.is_published = true
        and m.created_at >= v_month_start and m.created_at < v_month_end
      group by pms.user_id
    ),
    max_stat as (select max(total) as max_total from stats)
    insert into public.monthly_awards (group_id, user_id, month, award_type, value)
    select v_group.id, user_id, v_month_key, 'top_assister', total
    from stats, max_stat
    where stats.total = max_stat.max_total and stats.total > 0;

    select max(value) into v_max
    from public.monthly_awards
    where group_id = v_group.id and month = v_month_key and award_type = 'top_assister';

    if v_max is not null then
      select string_agg(p.name, ', ') into v_winners
      from public.monthly_awards ma
      join public.profiles p on p.id = ma.user_id
      where ma.group_id = v_group.id and ma.month = v_month_key and ma.award_type = 'top_assister';

      v_word := public.plural_form(v_max, 'передача', 'передачи', 'передач');
      v_line := v_line || E'\n🎯 Лучший ассистент: <b>' || v_winners || '</b> — ' || v_max || ' ' || v_word;
    end if;

    -- ===== 4. ЛУЧШИЙ ГОЛ + ПАС =====
    with stats as (
      select pms.user_id, sum(pms.goals + pms.assists)::int as total
      from public.player_match_stats pms
      join public.matches m on m.id = pms.match_id
      join public.trainings t on t.id = m.training_id
      where t.group_id = v_group.id and m.is_published = true
        and m.created_at >= v_month_start and m.created_at < v_month_end
      group by pms.user_id
    ),
    max_stat as (select max(total) as max_total from stats)
    insert into public.monthly_awards (group_id, user_id, month, award_type, value)
    select v_group.id, user_id, v_month_key, 'top_g_plus_a', total
    from stats, max_stat
    where stats.total = max_stat.max_total and stats.total > 0;

    select max(value) into v_max
    from public.monthly_awards
    where group_id = v_group.id and month = v_month_key and award_type = 'top_g_plus_a';

    if v_max is not null then
      select string_agg(p.name, ', ') into v_winners
      from public.monthly_awards ma
      join public.profiles p on p.id = ma.user_id
      where ma.group_id = v_group.id and ma.month = v_month_key and ma.award_type = 'top_g_plus_a';

      v_word := public.plural_form(v_max, 'очко', 'очка', 'очков');
      v_line := v_line || E'\n⚡ Лучший по системе «гол + пас»: <b>' || v_winners || '</b> — ' || v_max || ' ' || v_word;
    end if;

    -- ===== 5. САМЫЙ ПОЛЕЗНЫЙ =====
    with player_utility as (
      select user_id, sum(player_stats_internal.match_utility(
        score_for - score_against, goals, assists, own_goals,
        v_month_start >= date '2026-12-01'
          or (v_month_start = date '2026-11-01' and v_group.name = 'Кудрово')
      ))::int as total
      from player_stats_internal.scored_matches(v_group.id, v_month_start, v_month_end - 1, null)
      group by user_id
    ),
    max_util as (select max(total) as max_total from player_utility)
    insert into public.monthly_awards (group_id, user_id, month, award_type, value)
    select v_group.id, user_id, v_month_key, 'top_utility', total
    from player_utility, max_util
    where player_utility.total = max_util.max_total and player_utility.total > 0;

    select max(value) into v_max
    from public.monthly_awards
    where group_id = v_group.id and month = v_month_key and award_type = 'top_utility';

    if v_max is not null then
      select string_agg(p.name, ', ') into v_winners
      from public.monthly_awards ma
      join public.profiles p on p.id = ma.user_id
      where ma.group_id = v_group.id and ma.month = v_month_key and ma.award_type = 'top_utility';

      v_line := v_line || E'\n👑 Самый полезный: <b>' || v_winners || '</b> — полезность: ' || v_max;
    end if;

    -- Отправляем, только если есть хотя бы одна номинация
    if v_line <> '' then
      perform telegram_private.send_message(v_group.id, v_message || v_line);
    end if;

  end loop;
end;$function$;

-- Refresh the existing November award only if its holder still leads.
with november_totals as (
  select g.id as group_id, s.user_id,
         sum(player_stats_internal.match_utility(
           s.score_for - s.score_against, s.goals, s.assists, s.own_goals
         ))::integer as total
  from public.groups g
  cross join lateral player_stats_internal.scored_matches(
    g.id, date '2026-11-01', date '2026-11-30', null
  ) s
  where g.name = 'Кудрово'
  group by g.id, s.user_id
)
update public.monthly_awards a
set value = t.total
from november_totals t
join public.profiles p on p.id = t.user_id
where a.group_id = t.group_id and a.user_id = t.user_id
  and a.month = '2026-11' and a.award_type = 'top_utility'
  and p.name = 'Анас' and t.total > 0
  and not exists (
    select 1 from november_totals other
    where other.group_id = t.group_id and other.user_id <> t.user_id
      and other.total >= t.total
  );
