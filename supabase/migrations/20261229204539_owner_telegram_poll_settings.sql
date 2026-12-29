-- Only groups with a server-configured Telegram destination have a row.
create table telegram_private.poll_settings (
  group_id uuid primary key references public.groups(id) on delete cascade,
  enabled boolean not null default false
);
alter table telegram_private.poll_settings enable row level security;
revoke all on telegram_private.poll_settings from public, anon, authenticated;

-- The existing publish-training-poll endpoint serves only Kudrovo.
insert into telegram_private.poll_settings (group_id)
select id from public.groups where id = 'e8fa74e1-e690-4a9d-b038-30d47c0c55c5';

-- Omit p_enabled to read. A null result means no configured destination.
create function public.telegram_training_polls(p_group_id uuid, p_enabled boolean default null)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  current_value boolean;
begin
  if not exists (
    select 1 from public.group_members
    where group_id = p_group_id and user_id = (select auth.uid()) and role = 'owner'
  ) then
    raise exception 'Only the group owner can manage Telegram polls' using errcode = '42501';
  end if;

  if p_enabled is null then
    select enabled into current_value
    from telegram_private.poll_settings where group_id = p_group_id;
  else
    update telegram_private.poll_settings set enabled = p_enabled
    where group_id = p_group_id returning enabled into current_value;
    if not found then
      raise exception 'Telegram polls are not configured for this group';
    end if;
  end if;
  return current_value;
end;
$$;
revoke all on function public.telegram_training_polls(uuid, boolean) from public, anon, authenticated;
grant execute on function public.telegram_training_polls(uuid, boolean) to authenticated;

-- Keep the existing schedule and credentials. Do not enqueue an HTTP request while paused.
do $$
declare
  poll_job bigint;
begin
  select jobid into strict poll_job from cron.job
  where jobname = 'publish-telegram-training-poll'
    and command like '%/functions/v1/publish-training-poll%'
    and schedule = '15 8 * * 1,3';

  perform cron.alter_job(job_id := poll_job, command := $job$
    select net.http_post(
      url := rtrim(project_url.decrypted_secret, '/') || '/functions/v1/publish-training-poll',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-notification-secret', shared_secret.decrypted_secret
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 15000
    )
    from telegram_private.poll_settings polls
    cross join vault.decrypted_secrets project_url
    cross join vault.decrypted_secrets shared_secret
    where polls.group_id = 'e8fa74e1-e690-4a9d-b038-30d47c0c55c5'
      and polls.enabled
      and project_url.name = 'telegram_notifications_project_url'
      and shared_secret.name = 'telegram_notifications_secret'
      and nullif(btrim(project_url.decrypted_secret), '') is not null
      and nullif(btrim(shared_secret.decrypted_secret), '') is not null;
  $job$);
end;
$$;
