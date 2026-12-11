create table telegram_private.training_recap_jobs (
  training_id uuid primary key references public.trainings(id) on delete cascade,
  claimed_at timestamptz,
  published_text text
);

alter table telegram_private.training_recap_jobs enable row level security;
revoke all on telegram_private.training_recap_jobs from public, anon, authenticated;

create function public.get_training_recap(p_training_id uuid)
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

create function public.claim_training_recap(p_training_id uuid)
returns boolean
language sql security definer set search_path = ''
as $$
  with claimed as (
    update telegram_private.training_recap_jobs
    set claimed_at = now()
    where training_id = p_training_id and claimed_at is null
    returning training_id
  )
  select exists (select 1 from claimed);
$$;

create function public.record_training_recap(p_training_id uuid, p_text text)
returns void
language sql security definer set search_path = ''
as $$
  update telegram_private.training_recap_jobs
  set published_text = p_text
  where training_id = p_training_id and published_text is null;
$$;

revoke all on function public.get_training_recap(uuid) from public, anon, authenticated;
revoke all on function public.claim_training_recap(uuid) from public, anon, authenticated;
revoke all on function public.record_training_recap(uuid, text) from public, anon, authenticated;
grant execute on function public.get_training_recap(uuid) to service_role;
grant execute on function public.claim_training_recap(uuid) to service_role;
grant execute on function public.record_training_recap(uuid, text) to service_role;

create function telegram_private.enqueue_training_recap()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  project_url text;
  shared_secret text;
begin
  if extract(isodow from new.date) not in (2, 4) then
    return new;
  end if;

  select decrypted_secret into project_url from vault.decrypted_secrets
    where name = 'telegram_notifications_project_url';
  select decrypted_secret into shared_secret from vault.decrypted_secrets
    where name = 'telegram_notifications_secret';

  if nullif(btrim(project_url), '') is null or nullif(btrim(shared_secret), '') is null then
    return new;
  end if;

  insert into telegram_private.training_recap_jobs (training_id)
  values (new.id)
  on conflict do nothing;
  if not found then
    return new;
  end if;

  perform net.http_post(
    url := rtrim(project_url, '/') || '/functions/v1/publish-training-recap',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-notification-secret', shared_secret),
    body := jsonb_build_object('training_id', new.id, 'publish', true),
    timeout_milliseconds := 20000
  );
  return new;
end;
$$;

revoke all on function telegram_private.enqueue_training_recap() from public, anon, authenticated;

create trigger enqueue_training_recap
after update of is_completed on public.trainings
for each row
when (new.is_completed is true and old.is_completed is distinct from true)
execute function telegram_private.enqueue_training_recap();
