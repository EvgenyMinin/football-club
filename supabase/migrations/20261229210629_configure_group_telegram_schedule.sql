-- Deploy the matching publish-training-poll function before switching the cron job.
alter table telegram_private.poll_settings
  add column chat_id text unique,
  add column days jsonb not null default '[]',
  add column revision integer not null default 0,
  add column verification_code uuid not null default gen_random_uuid(),
  add column effective_from timestamptz not null default now();

-- Preserve the existing switch, including a paused schedule.
update telegram_private.poll_settings set chat_id = '-1001806098289', days = '[
  {"day":2,"publishDay":1,"opens":"11:15","closes":"11:00","start":"21:15","topic":"197","venue":"в Новом Оккервиле"},
  {"day":4,"publishDay":3,"opens":"11:15","closes":"11:00","start":"21:15","topic":"200","venue":"в Новом Оккервиле"}
]' where group_id = 'e8fa74e1-e690-4a9d-b038-30d47c0c55c5';

alter table telegram_private.poll_settings add constraint connected_before_enabling
  check (not enabled or (chat_id is not null and jsonb_array_length(days) > 0));

create function telegram_private.poll_settings_changed()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.enabled, new.chat_id, new.days) is distinct from (old.enabled, old.chat_id, old.days) then
    new.revision := old.revision + 1;
    new.effective_from := now();
  end if;
  if new.chat_id is distinct from old.chat_id then new.verification_code := gen_random_uuid(); end if;
  return new;
end $$;
create trigger poll_settings_changed before update on telegram_private.poll_settings
for each row execute function telegram_private.poll_settings_changed();

create function public.telegram_poll_schedule(p_group_id uuid, p_enabled boolean default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.group_members where group_id = p_group_id
      and user_id = auth.uid() and role = 'owner') then
    raise insufficient_privilege;
  end if;
  insert into telegram_private.poll_settings(group_id) values(p_group_id) on conflict do nothing;
  if p_enabled is not null then
    perform public.telegram_training_polls(p_group_id, p_enabled);
  end if;
  return (select jsonb_build_object('owner',auth.uid(),'enabled',enabled,'chat',coalesce(chat_id,''),
    'days',days,'revision',revision,'code','FC-' || verification_code::text)
    from telegram_private.poll_settings where group_id=p_group_id);
end $$;
revoke all on function public.telegram_poll_schedule(uuid,boolean) from public,anon,authenticated;
grant execute on function public.telegram_poll_schedule(uuid,boolean) to authenticated;

-- Only the Edge Function may bind a chat, after checking Telegram ownership.
create function public.save_verified_poll_schedule(
  p_group_id uuid, p_owner uuid, p_revision integer, p_chat text, p_days jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  clock_pattern constant text := '^([01][0-9]|2[0-3]):[0-5][0-9]$';
begin
  if not exists (select 1 from public.group_members where group_id=p_group_id
      and user_id=p_owner and role='owner') then raise insufficient_privilege; end if;
  if p_chat is null or p_chat !~ '^-[1-9][0-9]{4,15}$' or jsonb_typeof(p_days) is distinct from 'array'
    or jsonb_array_length(p_days) not between 1 and 7
    or (select count(distinct value->>'day') from jsonb_array_elements(p_days)) <> jsonb_array_length(p_days)
  then raise exception 'invalid_schedule'; end if;

  for item in select value from jsonb_array_elements(p_days) loop
    if not coalesce(
      jsonb_typeof(item->'day')='number' and item->>'day' ~ '^[1-7]$'
      and jsonb_typeof(item->'publishDay')='number' and item->>'publishDay' ~ '^[1-7]$'
      and item->>'opens' ~ clock_pattern and item->>'closes' ~ clock_pattern and item->>'start' ~ clock_pattern
      and jsonb_typeof(item->'topic')='string' and item->>'topic' ~ '^([1-9][0-9]{0,9})?$'
      and coalesce(nullif(item->>'topic','')::bigint,0) <= 2147483647
      and jsonb_typeof(item->'venue')='string' and length(btrim(item->>'venue')) between 1 and 120,
      false
    ) then raise exception 'invalid_schedule'; end if;
    if item->>'closes' >= item->>'start' or
      (item->>'day'=item->>'publishDay' and (item->>'closes')::time - (item->>'opens')::time < interval '2 minutes')
    then raise exception 'invalid_time'; end if;
  end loop;

  update telegram_private.poll_settings set chat_id=p_chat, days=p_days
    where group_id=p_group_id and revision=p_revision;
  if not found then raise exception 'schedule_changed'; end if;
end $$;
revoke all on function public.save_verified_poll_schedule(uuid,uuid,integer,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_verified_poll_schedule(uuid,uuid,integer,text,jsonb) to service_role;

create table telegram_private.poll_claims (
  group_id uuid references public.groups(id) on delete cascade,
  game_date date,
  claimed_at timestamptz not null default now(),
  primary key(group_id,game_date)
);
alter table telegram_private.poll_claims enable row level security;
revoke all on telegram_private.poll_claims from public,anon,authenticated;

create function telegram_private.due_polls(at_time timestamptz)
returns table(group_id uuid,game_date date,chat_id text,rule jsonb,close_at bigint)
language sql stable set search_path='' as $$
  with publications as (
    select s.group_id, s.chat_id, d.rule, s.effective_from, local_date::date as publish_date
    from telegram_private.poll_settings s cross join lateral jsonb_array_elements(s.days) d(rule)
    cross join lateral (values (at_time at time zone 'Europe/Moscow'),
      ((at_time - interval '5 minutes') at time zone 'Europe/Moscow')) dt(local_date)
    where s.enabled and extract(isodow from local_date)=(d.rule->>'publishDay')::int
  ), times as (
    select distinct p.*,
      publish_date + (((rule->>'day')::int - (rule->>'publishDay')::int + 7) % 7) as game_date,
      (publish_date + (rule->>'opens')::time) at time zone 'Europe/Moscow' as opens
    from publications p
  )
  select t.group_id,t.game_date,t.chat_id,t.rule,extract(epoch from c.closes)::bigint
  from times t cross join lateral (select
    (t.game_date + (t.rule->>'closes')::time) at time zone 'Europe/Moscow' as closes) c
  where t.opens >= t.effective_from and at_time >= t.opens and at_time < t.opens + interval '5 minutes'
    and c.closes > at_time + interval '10 seconds'
    and not exists(select 1 from telegram_private.poll_claims l
      where l.group_id=t.group_id and l.game_date=t.game_date)
$$;
revoke all on function telegram_private.due_polls(timestamptz) from public,anon,authenticated;

-- Claim once per group and game date, even if requests overlap or the rule is edited.
create function public.claim_scheduled_group_polls() returns jsonb
language sql security definer set search_path='' as $$
  with due as materialized (select * from telegram_private.due_polls(now())),
  claimed as (
    insert into telegram_private.poll_claims(group_id,game_date)
    select group_id,game_date from due order by group_id,game_date
    on conflict do nothing returning group_id,game_date
  )
  select coalesce(jsonb_agg(jsonb_build_object('chat',d.chat_id,'closeAt',d.close_at,'rule',d.rule)), '[]'::jsonb)
  from due d join claimed using(group_id,game_date)
$$;
revoke all on function public.claim_scheduled_group_polls() from public,anon,authenticated;
grant execute on function public.claim_scheduled_group_polls() to service_role;

do $$
declare poll_job bigint;
begin
  select jobid into strict poll_job from cron.job where jobname='publish-telegram-training-poll';
  perform cron.alter_job(job_id:=poll_job,schedule:='* * * * *',command:=$job$
    select net.http_post(
      url := rtrim(project_url.decrypted_secret, '/') || '/functions/v1/publish-training-poll',
      headers := jsonb_build_object('Content-Type','application/json',
        'x-notification-secret',shared_secret.decrypted_secret),
      body := '{}'::jsonb, timeout_milliseconds := 20000
    )
    from vault.decrypted_secrets project_url cross join vault.decrypted_secrets shared_secret
    where project_url.name='telegram_notifications_project_url'
      and shared_secret.name='telegram_notifications_secret'
      and nullif(btrim(project_url.decrypted_secret),'') is not null
      and nullif(btrim(shared_secret.decrypted_secret),'') is not null
      and exists(select 1 from telegram_private.due_polls(now()));
  $job$);
end $$;
