-- Snapshot of the existing production schema. Replays after init_schema on a clean database.
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS pg_cron;

SET local check_function_bodies = off;

DROP POLICY "gm_insert_self" ON "public"."group_members";

DROP POLICY "groups_select_members" ON "public"."groups";

DROP POLICY "stats_insert_admin" ON "public"."player_match_stats";

DROP POLICY "stats_update_admin" ON "public"."player_match_stats";

DROP POLICY "signups_delete_staff" ON "public"."training_signups";

DROP POLICY "signups_insert_own" ON "public"."training_signups";

ALTER TABLE "public"."group_members"
  DROP CONSTRAINT "group_members_user_id_fkey";

ALTER TABLE "public"."matches"
  DROP CONSTRAINT "matches_mvp_user_id_fkey";

ALTER TABLE "public"."matches"
  DROP CONSTRAINT "matches_team_a_check";

ALTER TABLE "public"."matches"
  DROP CONSTRAINT "matches_team_b_check";

ALTER TABLE "public"."player_match_stats"
  DROP CONSTRAINT "player_match_stats_user_id_fkey";

ALTER TABLE "public"."profiles"
  DROP CONSTRAINT "profiles_id_fkey";

ALTER TABLE "public"."training_signups"
  DROP CONSTRAINT "training_signups_team_check";

ALTER TABLE "public"."training_signups"
  DROP CONSTRAINT "training_signups_user_id_fkey";

ALTER TABLE "public"."trainings"
  DROP CONSTRAINT "trainings_team_count_check";

DROP FUNCTION "public"."is_staff"(uuid, uuid);

ALTER TABLE "public"."trainings"
  ALTER COLUMN "max_players" DROP DEFAULT;

CREATE TABLE "public"."donate_clicks" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "user_id"    uuid                     NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "donate_clicks_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."donate_clicks"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."matches"
  REPLICA IDENTITY FULL;

CREATE TABLE "public"."monthly_awards" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "group_id"   uuid                     NOT NULL,
  "user_id"    uuid                     NOT NULL,
  "month"      text                     NOT NULL,
  "award_type" text                     NOT NULL,
  "value"      integer                  NOT NULL DEFAULT 0,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "monthly_awards_award_type_check"
    CHECK ((award_type = ANY (ARRAY['top_scorer'::text, 'top_assister'::text, 'top_g_plus_a'::text, 'top_utility'::text, 'top_wins'::text]))),
  CONSTRAINT "monthly_awards_group_id_user_id_month_award_type_key" UNIQUE (group_id, user_id, month, award_type),
  CONSTRAINT "monthly_awards_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."monthly_awards"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."mvp_announcements" (
  "training_id"  uuid                     NOT NULL,
  "announced_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "mvp_announcements_pkey" PRIMARY KEY (training_id)
);

ALTER TABLE "public"."mvp_announcements"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."player_match_stats"
  REPLICA IDENTITY FULL;

CREATE TABLE "public"."player_milestones" (
  "user_id"   uuid    NOT NULL,
  "metric"    text    NOT NULL,
  "milestone" integer NOT NULL,
  CONSTRAINT "player_milestones_pkey" PRIMARY KEY (user_id, metric)
);

ALTER TABLE "public"."player_milestones"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."telegram_sent_messages" (
  "id"           uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "chat_id"      text                     NOT NULL,
  "message_text" text                     NOT NULL,
  "parse_mode"   text                     DEFAULT 'HTML'::text,
  "sent_at"      timestamp with time zone DEFAULT now(),
  "status"       text                     NOT NULL DEFAULT 'sent'::text,
  "error_detail" text,
  CONSTRAINT "telegram_sent_messages_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."telegram_sent_messages"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."training_mvp_votes" (
  "id"           uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "training_id"  uuid                     NOT NULL,
  "voter_id"     uuid                     NOT NULL,
  "candidate_id" uuid                     NOT NULL,
  "created_at"   timestamp with time zone DEFAULT now(),
  CONSTRAINT "training_mvp_votes_pkey" PRIMARY KEY (id),
  CONSTRAINT "training_mvp_votes_training_id_voter_id_key" UNIQUE (training_id, voter_id)
);

ALTER TABLE "public"."training_mvp_votes"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."training_signups"
  REPLICA IDENTITY FULL;

ALTER TABLE "public"."matches"
  ADD COLUMN "round" integer DEFAULT 1;

ALTER TABLE "public"."matches"
  ADD COLUMN "match_order" integer DEFAULT 0;

ALTER TABLE "public"."player_match_stats"
  ADD COLUMN "own_goals" integer DEFAULT 0;

ALTER TABLE "public"."profiles"
  ADD COLUMN "is_virtual" boolean DEFAULT false;

ALTER TABLE "public"."trainings"
  ADD COLUMN "team_a_name" text DEFAULT 'Команда A'::text;

ALTER TABLE "public"."trainings"
  ADD COLUMN "team_b_name" text DEFAULT 'Команда B'::text;

ALTER TABLE "public"."trainings"
  ADD COLUMN "team_c_name" text DEFAULT 'Команда C'::text;

ALTER TABLE "public"."trainings"
  ADD COLUMN "team_d_name" text DEFAULT 'Команда D'::text;

ALTER TABLE "public"."trainings"
  ADD COLUMN "is_completed" boolean DEFAULT false;

ALTER TABLE "public"."trainings"
  ADD COLUMN "updated_at" timestamp WITH time zone DEFAULT now();

ALTER TABLE "public"."trainings"
  ADD COLUMN "completed_at" timestamp WITH time zone;

ALTER TABLE "public"."profiles"
  ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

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
      perform public.send_telegram_message(v_message || v_line);
    end if;

  end loop;
end;$function$;

CREATE OR REPLACE FUNCTION public.can_manage_teams (
  gid uuid,
  uid uuid DEFAULT auth.uid()
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  AS $function$
  select public.user_role(gid, uid) in ('owner','admin','captain');
$function$;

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

    perform public.send_telegram_message(v_message);
  end if;
end;$function$;

CREATE OR REPLACE FUNCTION public.get_donate_stats()
  RETURNS TABLE (
    user_id    uuid,
    name       text,
    clicks     bigint,
    last_click timestamp with time zone
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
begin
  -- Проверяем, что запрашивает ВЛАДЕЛЕЦ (автор приложения)
  -- (проверяем, что он owner хотя бы в одной группе)
  if not exists (
    select 1 from public.group_members gm 
    where gm.user_id = auth.uid() and gm.role = 'owner'
  ) then
    raise exception 'Доступ запрещен';
  end if;

  return query
  select 
    dc.user_id, 
    p.name,
    count(dc.id)::bigint as clicks,
    max(dc.created_at) as last_click
  from public.donate_clicks dc
  join public.profiles p on p.id = dc.user_id
  group by dc.user_id, p.name
  order by count(dc.id) desc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_donate_stats (
  g_id uuid
)
  RETURNS TABLE (
    user_id    uuid,
    name       text,
    clicks     bigint,
    last_click timestamp with time zone
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
begin
  -- Проверка прав
  if not exists (
    select 1 from public.group_members gm 
    where gm.user_id = auth.uid() and gm.group_id = g_id and gm.role = 'owner'
  ) then
    raise exception 'Доступ запрещен';
  end if;

  -- Явно указываем таблицы для всех колонок, чтобы не было конфликтов
  return query
  select 
    dc.user_id, -- <-- Уточняем, что это из таблицы dc
    p.name,
    count(dc.id)::bigint as clicks, -- Приводим к bigint
    max(dc.created_at) as last_click
  from public.donate_clicks dc
  join public.profiles p on p.id = dc.user_id
  join public.group_members gm on gm.user_id = dc.user_id and gm.group_id = g_id
  group by dc.user_id, p.name
  order by count(dc.id) desc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
begin
  insert into public.profiles (id, name, is_virtual)
  values (new.id, new.raw_user_meta_data->>'name', false);
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.merge_profiles (
  source_id uuid,
  target_id uuid
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
declare
  v_source_is_virtual boolean;
  v_target_is_virtual boolean;
begin
  -- 1. Проверяем, что это разные ID
  if source_id = target_id then
    raise exception 'Нельзя объединить профиль с самим собой';
  end if;

  -- 2. Проверяем статусы
  select is_virtual into v_source_is_virtual from public.profiles where id = source_id;
  select is_virtual into v_target_is_virtual from public.profiles where id = target_id;

  if not v_source_is_virtual then
    raise exception 'Источник (кого удаляем) должен быть виртуальным профилем';
  end if;

  -- (Опционально) Можно запретить переносить на виртуальный профиль
  -- if v_target_is_virtual then
  --   raise exception 'Цель (кому оставляем) должна быть реальным профилем';
  -- end if;

  -- 3. Переносим записи на тренировки
  delete from public.training_signups 
  where user_id = source_id 
    and training_id in (select training_id from public.training_signups where user_id = target_id);
    
  update public.training_signups set user_id = target_id where user_id = source_id;

  -- 4. Переносим статистику матчей
  delete from public.player_match_stats 
  where user_id = source_id 
    and match_id in (select match_id from public.player_match_stats where user_id = target_id);

  update public.player_match_stats set user_id = target_id where user_id = source_id;

  -- 5. Очищаем членство в группах
  delete from public.group_members where user_id = source_id;

  -- 6. Удаляем пустой профиль донора
  delete from public.profiles where id = source_id;
end;
$function$;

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
    select t.id, t.date as training_date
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

      perform public.send_telegram_message(v_message);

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

  perform public.send_telegram_message(v_message);

  return NEW;
end;$function$;

CREATE OR REPLACE FUNCTION public.notify_training_completed()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
begin
  if NEW.is_completed = true and (TG_OP = 'INSERT' or OLD.is_completed = false) then
    perform public.check_player_milestones_for_training(NEW.id);
  end if;
  return NEW;
end;
$function$;

CREATE OR REPLACE FUNCTION public.plural_form (
  n    integer,
  one  text,
  few  text,
  many text
)
  RETURNS text
  LANGUAGE sql
  IMMUTABLE
  AS $function$
  select case
    when n % 10 = 1 and n % 100 <> 11 then one
    when n % 10 between 2 and 4
     and n % 100 not between 12 and 14 then few
    else many
  end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_team_change()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare
  gid uuid;
begin
  if old.team is not distinct from new.team then
    return new;
  end if;

  select group_id into gid from public.trainings where id = new.training_id;

  if public.is_admin(gid) then
    return new;
  end if;

  if public.user_role(gid) = 'captain' and new.user_id <> auth.uid() then
    return new;
  end if;

  raise exception 'Менять команду может только капитан (другим) или админ';
end;
$function$;

CREATE OR REPLACE FUNCTION public.remove_player_from_group (
  target_id uuid,
  g_id      uuid
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
declare
  v_is_owner boolean;
  v_is_admin boolean;
  v_is_virtual boolean;
begin
  -- Проверяем права текущего пользователя
  select exists(select 1 from public.group_members where user_id = auth.uid() and group_id = g_id and role = 'owner') into v_is_owner;
  select exists(select 1 from public.group_members where user_id = auth.uid() and group_id = g_id and role = 'admin') into v_is_admin;
  
  -- Узнаем, виртуальный ли это профиль
  select is_virtual into v_is_virtual from public.profiles where id = target_id;

  -- Проверка прав: Владелец может удалять всех, Админ - только виртуальных
  if not v_is_owner and not (v_is_admin and v_is_virtual) then
    raise exception 'У вас нет прав на удаление этого игрока из группы';
  end if;

  -- УДАЛЯЕМ ТОЛЬКО ЗАПИСЬ О ЧЛЕНСТВЕ В ГРУППЕ
  delete from public.group_members 
  where user_id = target_id and group_id = g_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
  RETURNS event_trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'pg_catalog'
  AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.send_telegram_message (
  message_text text
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
declare
  project_url text := nullif(current_setting('app.settings.supabase_url', true), '');
  function_url text;
  payload jsonb;
begin
  if project_url is null then
    return;
  end if;

  function_url := project_url || '/functions/v1/send-record-notification';
  payload := jsonb_build_object('message', message_text);

  perform net.http_post(
    url := function_url,
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := payload
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.user_role (
  gid uuid,
  uid uuid DEFAULT auth.uid()
)
  RETURNS text
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  AS $function$
  select role::text from public.group_members
  where group_id = gid and user_id = uid
  limit 1;
$function$;

ALTER TABLE "public"."donate_clicks"
  ADD CONSTRAINT "donate_clicks_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."matches"
  ADD CONSTRAINT "matches_team_a_check" CHECK ((team_a = ANY (ARRAY['A'::text, 'B'::text, 'C'::text, 'D'::text])));

ALTER TABLE "public"."matches"
  ADD CONSTRAINT "matches_team_b_check" CHECK ((team_b = ANY (ARRAY['A'::text, 'B'::text, 'C'::text, 'D'::text])));

ALTER TABLE "public"."monthly_awards"
  ADD CONSTRAINT "monthly_awards_group_id_fkey" FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE "public"."monthly_awards"
  ADD CONSTRAINT "monthly_awards_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."mvp_announcements"
  ADD CONSTRAINT "mvp_announcements_training_id_fkey" FOREIGN KEY (training_id) REFERENCES public.trainings(id);

ALTER TABLE "public"."player_match_stats"
  ADD CONSTRAINT "player_match_stats_own_goals_check" CHECK ((own_goals >= 0));

ALTER TABLE "public"."player_milestones"
  ADD CONSTRAINT "player_milestones_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."training_mvp_votes"
  ADD CONSTRAINT "training_mvp_votes_candidate_id_fkey" FOREIGN KEY (candidate_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."training_mvp_votes"
  ADD CONSTRAINT "training_mvp_votes_training_id_fkey" FOREIGN KEY (training_id) REFERENCES public.trainings(id) ON DELETE CASCADE;

ALTER TABLE "public"."training_mvp_votes"
  ADD CONSTRAINT "training_mvp_votes_voter_id_fkey" FOREIGN KEY (voter_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."training_signups"
  ADD CONSTRAINT "training_signups_team_check" CHECK ((team = ANY (ARRAY['A'::text, 'B'::text, 'C'::text, 'D'::text])));

ALTER TABLE "public"."trainings"
  ADD CONSTRAINT "trainings_team_count_check" CHECK (((team_count >= 2) AND (team_count <= 4)));

CREATE INDEX idx_group_members_user ON public.group_members USING btree (user_id);

CREATE INDEX idx_monthly_awards_group_month ON public.monthly_awards USING btree (group_id, month);

CREATE INDEX idx_monthly_awards_user ON public.monthly_awards USING btree (user_id);

CREATE TRIGGER on_member_join
  AFTER INSERT ON public.group_members
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_new_member();

CREATE TRIGGER trg_protect_team
  BEFORE UPDATE ON public.training_signups
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_team_change();

CREATE TRIGGER trg_training_completed
  AFTER UPDATE OF is_completed ON public.trainings
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_training_completed();

CREATE TRIGGER update_trainings_updated_at
  BEFORE UPDATE ON public.trainings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE POLICY "Only owners can view clicks" ON "public"."donate_clicks"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.group_members gm
  WHERE ((gm.user_id = auth.uid()) AND (gm.role = 'owner'::text)))));

CREATE POLICY "Users can log their own clicks" ON "public"."donate_clicks"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((user_id = auth.uid()));

CREATE POLICY "gm_insert_admin" ON "public"."group_members"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM public.group_members gm
  WHERE ((gm.group_id = group_members.group_id) AND (gm.user_id = auth.uid()) AND (gm.role = ANY (ARRAY['owner'::text, 'admin'::text])))))));

CREATE POLICY "groups_select_members" ON "public"."groups"
  FOR SELECT
  TO "authenticated"
  USING (((public.user_role(id) IS NOT NULL) OR (created_by = auth.uid())));

CREATE POLICY "Users can view awards of their groups" ON "public"."monthly_awards"
  FOR SELECT
  TO PUBLIC
  USING ((EXISTS ( SELECT 1
   FROM public.group_members gm
  WHERE ((gm.group_id = monthly_awards.group_id) AND (gm.user_id = auth.uid())))));

CREATE POLICY "stats_insert_admin" ON "public"."player_match_stats"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((EXISTS ( SELECT 1
   FROM ((public.matches m
     JOIN public.trainings t ON ((t.id = m.training_id)))
     JOIN public.group_members gm ON ((gm.group_id = t.group_id)))
  WHERE ((m.id = player_match_stats.match_id) AND (gm.user_id = auth.uid()) AND (gm.role = ANY (ARRAY['owner'::text, 'admin'::text]))))));

CREATE POLICY "stats_update_admin" ON "public"."player_match_stats"
  FOR UPDATE
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM ((public.matches m
     JOIN public.trainings t ON ((t.id = m.training_id)))
     JOIN public.group_members gm ON ((gm.group_id = t.group_id)))
  WHERE ((m.id = player_match_stats.match_id) AND (gm.user_id = auth.uid()) AND (gm.role = ANY (ARRAY['owner'::text, 'admin'::text]))))));

CREATE POLICY "profiles_delete_admin" ON "public"."profiles"
  FOR DELETE
  TO "authenticated"
  USING (((EXISTS ( SELECT 1
   FROM public.group_members gm
  WHERE ((gm.user_id = auth.uid()) AND (gm.role = 'owner'::text)))) OR ((is_virtual = true) AND (EXISTS ( SELECT 1
   FROM public.group_members gm
  WHERE ((gm.user_id = auth.uid()) AND (gm.role = 'admin'::text)))))));

CREATE POLICY "profiles_insert_admin" ON "public"."profiles"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((EXISTS ( SELECT 1
   FROM public.group_members gm
  WHERE ((gm.user_id = auth.uid()) AND (gm.role = ANY (ARRAY['owner'::text, 'admin'::text]))))));

CREATE POLICY "profiles_select_admin" ON "public"."profiles"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "profiles_update_admin" ON "public"."profiles"
  FOR UPDATE
  TO "authenticated"
  USING (((EXISTS ( SELECT 1
   FROM public.group_members gm
  WHERE ((gm.user_id = auth.uid()) AND (gm.role = 'owner'::text)))) OR ((is_virtual = true) AND (EXISTS ( SELECT 1
   FROM public.group_members gm
  WHERE ((gm.user_id = auth.uid()) AND (gm.role = 'admin'::text)))))));

CREATE POLICY "Group members can view votes" ON "public"."training_mvp_votes"
  FOR SELECT
  TO PUBLIC
  USING ((EXISTS ( SELECT 1
   FROM (public.trainings t
     JOIN public.group_members gm ON ((gm.group_id = t.group_id)))
  WHERE ((t.id = training_mvp_votes.training_id) AND (gm.user_id = auth.uid())))));

CREATE POLICY "Players can vote in their training" ON "public"."training_mvp_votes"
  FOR INSERT
  TO PUBLIC
  WITH CHECK (((voter_id = auth.uid()) AND (voter_id <> candidate_id) AND (EXISTS ( SELECT 1
   FROM (public.training_signups ts
     JOIN public.trainings t ON ((t.id = ts.training_id)))
  WHERE ((ts.training_id = ts.training_id) AND (ts.user_id = auth.uid()) AND (ts.team IS NOT NULL) AND (age(now(), t.updated_at) < '24:00:00'::interval))))));

CREATE POLICY "signups_all_access" ON "public"."training_signups"
  FOR ALL
  TO "authenticated"
  USING (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM (public.trainings t
     JOIN public.group_members gm ON ((gm.group_id = t.group_id)))
  WHERE ((t.id = training_signups.training_id) AND (gm.user_id = auth.uid()) AND (gm.role = ANY (ARRAY['owner'::text, 'admin'::text])))))))
  WITH CHECK (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM (public.trainings t
     JOIN public.group_members gm ON ((gm.group_id = t.group_id)))
  WHERE ((t.id = training_signups.training_id) AND (gm.user_id = auth.uid()) AND (gm.role = ANY (ARRAY['owner'::text, 'admin'::text])))))));

CREATE POLICY "signups_delete_staff" ON "public"."training_signups"
  FOR DELETE
  TO "authenticated"
  USING (public.can_manage_teams(( SELECT trainings.group_id
   FROM public.trainings
  WHERE (trainings.id = training_signups.training_id))));

CREATE POLICY "Public read for avatars" ON "storage"."objects"
  FOR SELECT
  TO PUBLIC
  USING ((bucket_id = 'avatars'::text));

CREATE POLICY "Users can delete avatars" ON "storage"."objects"
  FOR DELETE
  TO "authenticated"
  USING ((bucket_id = 'avatars'::text));

CREATE POLICY "Users can upload avatars" ON "storage"."objects"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((bucket_id = 'avatars'::text));

ALTER PUBLICATION "supabase_realtime" ADD TABLE "public"."matches";

ALTER PUBLICATION "supabase_realtime" ADD TABLE "public"."player_match_stats";

ALTER PUBLICATION "supabase_realtime" ADD TABLE "public"."training_signups";

GRANT EXECUTE ON FUNCTION "public"."calculate_awards_for_last_month"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."calculate_awards_for_last_month"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."calculate_awards_for_last_month"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."calculate_awards_for_last_month"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."can_manage_teams"(uuid, uuid) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."can_manage_teams"(uuid, uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."can_manage_teams"(uuid, uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."can_manage_teams"(uuid, uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."check_player_milestones_for_training"(uuid) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."check_player_milestones_for_training"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."check_player_milestones_for_training"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."check_player_milestones_for_training"(uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."get_donate_stats"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."get_donate_stats"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_donate_stats"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_donate_stats"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."get_donate_stats"(uuid) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."get_donate_stats"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_donate_stats"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_donate_stats"(uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."handle_updated_at"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."handle_updated_at"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_updated_at"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_updated_at"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."merge_profiles"(uuid, uuid) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."merge_profiles"(uuid, uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."merge_profiles"(uuid, uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."merge_profiles"(uuid, uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."notify_mvp_results"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."notify_mvp_results"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."notify_mvp_results"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."notify_mvp_results"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."notify_new_member"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."notify_new_member"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."notify_new_member"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."notify_new_member"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."notify_training_completed"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."notify_training_completed"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."notify_training_completed"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."notify_training_completed"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."plural_form"(integer, text, text, text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."plural_form"(integer, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."plural_form"(integer, text, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."plural_form"(integer, text, text, text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."protect_team_change"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."protect_team_change"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."protect_team_change"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."protect_team_change"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."remove_player_from_group"(uuid, uuid) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."remove_player_from_group"(uuid, uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."remove_player_from_group"(uuid, uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."remove_player_from_group"(uuid, uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."rls_auto_enable"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."rls_auto_enable"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."rls_auto_enable"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."rls_auto_enable"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."send_telegram_message"(text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."send_telegram_message"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."send_telegram_message"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."send_telegram_message"(text) TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."donate_clicks" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."donate_clicks" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."donate_clicks" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."donate_clicks" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."monthly_awards" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."monthly_awards" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."monthly_awards" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."monthly_awards" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."mvp_announcements" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."mvp_announcements" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."mvp_announcements" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."mvp_announcements" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."player_milestones" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."player_milestones" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."player_milestones" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."player_milestones" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."telegram_sent_messages" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."telegram_sent_messages" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."telegram_sent_messages" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."telegram_sent_messages" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."training_mvp_votes" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."training_mvp_votes" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."training_mvp_votes" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."training_mvp_votes" TO "service_role";

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, public = EXCLUDED.public;

CREATE EVENT TRIGGER ensure_rls ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  EXECUTE FUNCTION public.rls_auto_enable();

SELECT cron.schedule(
  'calculate-monthly-awards',
  '0 7 1 * *',
  'SELECT public.calculate_awards_for_last_month();'
);

SELECT cron.schedule(
  'notify-mvp-results',
  '0 9 * * *',
  'SELECT public.notify_mvp_results();'
);
