ALTER POLICY "Players can vote in their training" ON public.training_mvp_votes
  TO authenticated
  WITH CHECK (
    voter_id = (select auth.uid())
    and voter_id <> candidate_id
    and exists (
      select 1
      from public.training_signups ts
      join public.trainings t on t.id = ts.training_id
      where ts.training_id = training_mvp_votes.training_id
        and ts.user_id = training_mvp_votes.voter_id
        and ts.status = 'going'
        and ts.team is not null
        and t.is_completed
        and t.completed_at is not null
        and statement_timestamp() < ((t.date + 1 + time '12:00') at time zone 'Europe/Moscow')
    )
  );

-- The existing notify-mvp-results job runs daily at 09:00 UTC.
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
      and t.completed_at is not null
      and ((t.date + 1 + time '12:00') at time zone 'Europe/Moscow') <= now()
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
