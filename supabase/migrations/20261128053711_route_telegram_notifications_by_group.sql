CREATE SCHEMA IF NOT EXISTS telegram_private;
REVOKE ALL ON SCHEMA telegram_private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION telegram_private.send_message(p_group_id uuid, p_message text)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  project_url text;
  shared_secret text;
BEGIN
  IF p_group_id IS NULL OR p_message IS NULL THEN
    RETURN;
  END IF;

  SELECT decrypted_secret INTO project_url
  FROM vault.decrypted_secrets WHERE name = 'telegram_notifications_project_url';
  SELECT decrypted_secret INTO shared_secret
  FROM vault.decrypted_secrets WHERE name = 'telegram_notifications_secret';

  IF nullif(btrim(project_url), '') IS NULL OR nullif(btrim(shared_secret), '') IS NULL THEN
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := rtrim(project_url, '/') || '/functions/v1/route-telegram-notification',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-notification-secret', shared_secret
    ),
    body := jsonb_build_object('group_id', p_group_id, 'message', p_message)
  );
END;
$$;

REVOKE ALL ON FUNCTION telegram_private.send_message(uuid, text) FROM PUBLIC, anon, authenticated;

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
      v_line := v_line || E'\n🥇 Больше всех побед: <b>' || v_winners || '</b> — ' || v_max || ' ' || v_word;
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
      v_line := v_line || E'\n⚽ ' ||
        case when v_winners like '%, %' then 'Бомбардиры' else 'Бомбардир' end ||
        ': <b>' || v_winners || '</b> — ' || v_max || ' ' || v_word;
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
      v_line := v_line || E'\n🎯 ' ||
        case when v_winners like '%, %' then 'Ассистенты' else 'Ассистент' end ||
        ': <b>' || v_winners || '</b> — ' || v_max || ' ' || v_word;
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
      v_line := v_line || E'\n⚡ ' ||
        case when v_winners like '%, %' then 'Лучшие по системе Гол+Пас' else 'Лучший по системе Гол+Пас' end ||
        ': <b>' || v_winners || '</b> — ' || v_max || ' ' || v_word;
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

      v_line := v_line || E'\n👑 ' ||
        case when v_winners like '%, %' then 'Самые полезные' else 'Самый полезный' end ||
        ': <b>' || v_winners || '</b> — полезность: ' || v_max;
    end if;

    -- Отправляем, только если есть хотя бы одна номинация
    if v_line <> '' then
      perform telegram_private.send_message(v_group.id, v_message || v_line);
    end if;

  end loop;
end;$function$;

CREATE OR REPLACE FUNCTION public.check_player_milestones_for_training (
  p_training_id uuid
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$declare
  r record;
  v_metric text;
  v_total int;
  v_prev int;
  v_ms int;
  v_label text;
  v_lines text[] := '{}';
  v_message text;
begin
  for r in
    select distinct
      pms.user_id,
      coalesce(pr.name, 'Неизвестный') as name
    from public.player_match_stats pms
    join public.matches m on m.id = pms.match_id
    left join public.profiles pr on pr.id = pms.user_id
    where m.training_id = p_training_id
  loop
    for v_metric, v_total in
      select * from (
        select 'goals' as metric, coalesce(sum(pms.goals), 0) as total
        from public.player_match_stats pms
        join public.matches m on m.id = pms.match_id
        join public.trainings t on t.id = m.training_id
        where pms.user_id = r.user_id and m.is_published = true and t.is_completed = true
        union all
        select 'assists', coalesce(sum(pms.assists), 0)
        from public.player_match_stats pms
        join public.matches m on m.id = pms.match_id
        join public.trainings t on t.id = m.training_id
        where pms.user_id = r.user_id and m.is_published = true and t.is_completed = true
        union all
        select 'matches', count(distinct pms.match_id)::int
        from public.player_match_stats pms
        join public.matches m on m.id = pms.match_id
        join public.trainings t on t.id = m.training_id
        where pms.user_id = r.user_id and m.is_published = true and t.is_completed = true
      ) s
    loop
      v_ms := floor(greatest(v_total, 0) / 100.0)::int * 100;

      if v_ms > 0 then
        select coalesce(milestone, 0) into v_prev
        from public.player_milestones
        where user_id = r.user_id and metric = v_metric;

        if v_prev is null then
          v_prev := 0;
        end if;

        if v_ms > v_prev then
          -- Базовая форма слова
          v_label := case v_metric
                       when 'goals'   then 'гол'
                       when 'assists' then 'пас'
                       else 'матч'
                     end;

          -- Правильный вызов plural_form под твою логику
          v_lines := array_append(
            v_lines,
            '<b>' || r.name || '</b> — ' || v_ms || ' ' || plural_form(v_ms, v_label, v_label || 'а', v_label || 'ов')
          );

          insert into public.player_milestones (user_id, metric, milestone)
          values (r.user_id, v_metric, v_ms)
          on conflict (user_id, metric)
          do update set milestone = excluded.milestone;
        end if;
      end if;
    end loop;
  end loop;

  if array_length(v_lines, 1) > 0 then
    if array_length(v_lines, 1) = 1 then
      v_message := '🏆 Новый рекорд!' || E'\n\n' || v_lines[1];
    else
      v_message := '🏆 Новые рекорды!' || E'\n\n' || array_to_string(v_lines, E'\n');
    end if;

    perform telegram_private.send_message((select group_id from public.trainings where id = p_training_id), v_message);
  end if;
end;$function$;

CREATE OR REPLACE FUNCTION public.notify_mvp_results()
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare
  v_training record;
  rec record;
  v_max int;
  v_winners text;
  v_winner_count int;
  v_candidates_count int;
  v_total_votes int;
  v_message text;
begin
  for v_training in
    select t.id, t.group_id, t.date as training_date
    from public.trainings t
    where t.is_completed = true
      and t.completed_at <= now() - interval '12 hours'
      and not exists (select 1 from public.mvp_announcements a where a.training_id = t.id)
      and exists (select 1 from public.training_mvp_votes v where v.training_id = t.id)
  loop
    -- Максимум голосов среди кандидатов этой тренировки
    select max(cnt) into v_max
    from (
      select count(*)::int as cnt
      from public.training_mvp_votes
      where training_id = v_training.id
      group by candidate_id
    ) s;

    -- Общее число голосов
    select sum(cnt) into v_total_votes
    from (
      select count(*)::int as cnt
      from public.training_mvp_votes
      where training_id = v_training.id
      group by candidate_id
    ) s;

    -- Сколько игроков делят максимум
    select count(*)::int into v_winner_count
    from (
      select candidate_id
      from public.training_mvp_votes
      where training_id = v_training.id
      group by candidate_id
      having count(*) = v_max
    ) s;

    -- Имена всех лидеров
    select string_agg(
             replace(replace(replace(coalesce(p.name, 'Неизвестный игрок'), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'),
             ', '
           ) into v_winners
    from (
      select v.candidate_id, count(*)::int as cnt
      from public.training_mvp_votes v
      where v.training_id = v_training.id
      group by v.candidate_id
    ) agg
    left join public.profiles p on p.id = agg.candidate_id
    where agg.cnt = v_max;

    if v_winners is not null then
      -- Заголовок с датой
      v_message := 'Итоги MVP-голосования за <b>' || to_char(v_training.training_date, 'DD.MM.YYYY') || '</b>' || E'\n\n';

      if v_winner_count = 1 then
        v_message := v_message
          || '⭐ MVP: <b>' || v_winners || '</b> — <b>' || v_max || ' '
          || plural_form(v_max, 'голос', 'голоса', 'голосов') || '</b>' || E'\n';
      else
        v_message := v_message
          || '⭐ MVP: ' || v_winners || ' — по <b>' || v_max || ' '
          || plural_form(v_max, 'голос', 'голоса', 'голосов') || '</b>' || E'\n';
      end if;

      -- Считаем, сколько всего РАЗНЫХ кандидатов получили голоса
      select count(distinct candidate_id)::int into v_candidates_count
      from public.training_mvp_votes
      where training_id = v_training.id;

      -- Распределение голосов: только если кандидатов больше одного
      if v_candidates_count > 1 then
        v_message := v_message || E'\nРаспределение голосов:' || E'\n';

        for rec in
          select coalesce(p.name, 'Неизвестный игрок') as name, count(*)::int as votes
          from public.training_mvp_votes v
          left join public.profiles p on p.id = v.candidate_id
          where v.training_id = v_training.id
          group by p.id, coalesce(p.name, 'Неизвестный игрок')
          order by votes desc
        loop
          v_message := v_message
            || replace(replace(replace(rec.name, '&', '&amp;'), '<', '&lt;'), '>', '&gt;')
            || ' — ' || rec.votes || ' '
            || plural_form(rec.votes, 'голос', 'голоса', 'голосов') || E'\n';
        end loop;
      end if;

      v_message := v_message || E'\nВсего проголосовало: <b>' || coalesce(v_total_votes, 0) || ' '
        || plural_form(v_total_votes, 'игрок', 'игрока', 'игроков') || '</b> ✅';

      perform telegram_private.send_message(v_training.group_id, v_message);

      insert into public.mvp_announcements (training_id)
      values (v_training.id);
    end if;
  end loop;
end;
$function$;

CREATE OR REPLACE FUNCTION public.notify_new_member()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$declare
  v_player_name text;
  v_group_name  text;
  v_is_virtual  boolean;
  v_message     text;
begin
  -- Пропускаем владельца группы
  if NEW.role = 'owner' then
    return NEW;
  end if;

  select name, is_virtual into v_player_name, v_is_virtual
  from public.profiles
  where id = NEW.user_id;

  -- Отправляем только для реальных игроков (не виртуальных)
  if coalesce(v_is_virtual, false) then
    return NEW;
  end if;

  select name into v_group_name
  from public.groups
  where id = NEW.group_id;

  v_message := '👋 <b>' || coalesce(v_player_name, 'Новый игрок') ||
               '</b> присоединился к группе <b>' || coalesce(v_group_name, '') || '</b>!';

  perform telegram_private.send_message(NEW.group_id, v_message);

  return NEW;
end;$function$;

REVOKE EXECUTE ON FUNCTION public.send_telegram_message(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.calculate_awards_for_last_month() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_player_milestones_for_training(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_mvp_results() FROM PUBLIC, anon, authenticated;
