-- Only group members can listen. Clients reload the changed data under their own RLS policies.
create policy "Group members receive football updates"
on realtime.messages for select to authenticated
using (
  extension = 'broadcast' and exists (
    select 1 from public.group_members gm
    where gm.user_id = (select auth.uid())
      and 'football:' || gm.group_id::text = (select realtime.topic())
  )
);

create function public.broadcast_football_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  group_key uuid;
  training_key uuid;
begin
  case tg_table_name
    when 'profiles' then
      perform realtime.send(
        jsonb_build_object('table', tg_table_name),
        'change', 'football:' || gm.group_id::text, true
      )
      from public.group_members gm where gm.user_id = new.id;
      return null;
    when 'group_members' then
      group_key := coalesce(new.group_id, old.group_id);
    when 'trainings' then
      group_key := coalesce(new.group_id, old.group_id);
      training_key := coalesce(new.id, old.id);
    when 'training_signups', 'matches' then
      training_key := coalesce(new.training_id, old.training_id);
    when 'player_match_stats' then
      select training_id into training_key from public.matches
      where id = coalesce(new.match_id, old.match_id);
  end case;

  if group_key is null then
    select group_id into group_key from public.trainings where id = training_key;
  end if;

  -- During a cascading delete the parent already sends its own notification.
  if group_key is not null then
    perform realtime.send(
      jsonb_build_object('trainingId', training_key, 'table', tg_table_name),
      'change', 'football:' || group_key::text, true
    );
  end if;
  return null;
end;
$$;

revoke all on function public.broadcast_football_update() from public, anon, authenticated;

create trigger broadcast_training_change
after insert or update or delete on public.trainings
for each row execute function public.broadcast_football_update();

create trigger broadcast_signup_change
after insert or update or delete on public.training_signups
for each row execute function public.broadcast_football_update();

create trigger broadcast_match_change
after insert or update or delete on public.matches
for each row execute function public.broadcast_football_update();

create trigger broadcast_stats_change
after insert or update or delete on public.player_match_stats
for each row execute function public.broadcast_football_update();

create trigger broadcast_membership_change
after insert or update or delete on public.group_members
for each row execute function public.broadcast_football_update();

create trigger broadcast_profile_change
after update of name, avatar_url on public.profiles
for each row when (old.name is distinct from new.name or old.avatar_url is distinct from new.avatar_url)
execute function public.broadcast_football_update();
