-- Open at 11:15 Moscow time on Mondays and Wednesdays.
-- Telegram closes each poll at 11:00 Moscow time the following day.
select cron.schedule(
  'publish-telegram-training-poll',
  '15 8 * * 1,3',
  $job$
  select net.http_post(
    url := rtrim(project_url.decrypted_secret, '/') || '/functions/v1/publish-training-poll',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-notification-secret', shared_secret.decrypted_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 15000
  )
  from vault.decrypted_secrets project_url
  cross join vault.decrypted_secrets shared_secret
  where project_url.name = 'telegram_notifications_project_url'
    and shared_secret.name = 'telegram_notifications_secret'
    and nullif(btrim(project_url.decrypted_secret), '') is not null
    and nullif(btrim(shared_secret.decrypted_secret), '') is not null;
  $job$
);
