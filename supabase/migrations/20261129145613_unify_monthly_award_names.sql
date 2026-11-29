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
      v_line := v_line || E'\n🥇 Лидер по победам: <b>' || v_winners || '</b> — ' || v_max || ' ' || v_word;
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
      v_line := v_line || E'\n⚡ Лидер по системе «гол + пас»: <b>' || v_winners || '</b> — ' || v_max || ' ' || v_word;
    end if;

    -- ===== 5. САМЫЙ ПОЛЕЗНЫЙ =====
    with match_scores as (
      select
        m.id as match_id, m.team_a, m.team_b,
        sum(case when pms.team = m.team_a then pms.goals else 0 end) as goals_a,
        sum(case when pms.team = m.team_b then pms.own_goals else 0 end) as own_a,
        sum(case when pms.team = m.team_b then pms.goals else 0 end) as goals_b,
        sum(case when pms.team = m.team_a then pms.own_goals else 0 end) as own_b
      from public.matches m
      join public.trainings t on t.id = m.training_id
      left join public.player_match_stats pms on pms.match_id = m.id
      where t.group_id = v_group.id and m.is_published = true
        and m.created_at >= v_month_start and m.created_at < v_month_end
      group by m.id, m.team_a, m.team_b
    ),
    player_utility as (
      select
        pms.user_id,
        sum(
          (case when pms.team = ms.team_a then (ms.goals_a + ms.own_b) - (ms.goals_b + ms.own_a)
                else (ms.goals_b + ms.own_a) - (ms.goals_a + ms.own_b) end)
          + pms.goals + pms.assists - pms.own_goals
        )::int as total
      from public.player_match_stats pms
      join match_scores ms on ms.match_id = pms.match_id
      group by pms.user_id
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

      v_line := v_line || E'\n👑 Лидер по полезности: <b>' || v_winners || '</b> — полезность: ' || v_max;
    end if;

    -- Отправляем, только если есть хотя бы одна номинация
    if v_line <> '' then
      perform telegram_private.send_message(v_group.id, v_message || v_line);
    end if;

  end loop;
end;$function$;
