create or replace function public.merge_profiles(source_id uuid, target_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  merge_group_id uuid;
begin
  if caller_id is null or source_id is null or target_id is null or source_id = target_id then
    raise exception 'Недопустимый запрос на объединение профилей' using errcode = '42501';
  end if;

  -- Keep the existing RPC signature. The virtual player must belong to one group.
  select src.group_id into merge_group_id
  from public.group_members src
  join public.group_members dst on dst.group_id = src.group_id and dst.user_id = target_id
  join public.group_members actor on actor.group_id = src.group_id and actor.user_id = caller_id
  where src.user_id = source_id and actor.role = 'owner'
  for update of src
  for share of actor, dst;

  if not found then
    raise exception 'Объединять профили может только собственник общей группы игроков'
      using errcode = '42501';
  end if;

  -- A profile flag alone must never authorize removal of a registered account.
  perform 1
  from public.profiles src
  join public.profiles dst on dst.id = target_id
  where src.id = source_id and src.is_virtual is true and dst.is_virtual is false
    and not exists (select 1 from auth.users u where u.id = source_id)
    and exists (select 1 from auth.users u where u.id = target_id)
  for update of src, dst;

  if not found then
    raise exception 'Перенести данные можно только с виртуального профиля на зарегистрированный'
      using errcode = '42501';
  end if;

  -- Former memberships can leave history behind. Deleting a profile also cascades to votes and awards.
  if exists (
    select 1 from public.group_members where user_id = source_id and group_id <> merge_group_id
  ) or exists (
    select 1 from public.training_signups s
    join public.trainings t on t.id = s.training_id
    where s.user_id = source_id and t.group_id <> merge_group_id
  ) or exists (
    select 1 from public.player_match_stats s
    join public.matches m on m.id = s.match_id
    join public.trainings t on t.id = m.training_id
    where s.user_id = source_id and t.group_id <> merge_group_id
  ) or exists (
    select 1 from public.training_mvp_votes v
    join public.trainings t on t.id = v.training_id
    where source_id in (v.voter_id, v.candidate_id) and t.group_id <> merge_group_id
  ) or exists (
    select 1 from public.monthly_awards where user_id = source_id and group_id <> merge_group_id
  ) then
    raise exception 'У виртуального игрока есть данные в другой группе. Объединение отменено'
      using errcode = '42501';
  end if;

  -- Preserve the registered player's existing entries on overlap.
  delete from public.training_signups s
  using public.trainings t
  where t.id = s.training_id and t.group_id = merge_group_id and s.user_id = source_id
    and exists (
      select 1 from public.training_signups d
      where d.training_id = s.training_id and d.user_id = target_id
    );

  update public.training_signups s set user_id = target_id
  from public.trainings t
  where t.id = s.training_id and t.group_id = merge_group_id and s.user_id = source_id;

  delete from public.player_match_stats s
  using public.matches m, public.trainings t
  where m.id = s.match_id and t.id = m.training_id and t.group_id = merge_group_id
    and s.user_id = source_id
    and exists (
      select 1 from public.player_match_stats d
      where d.match_id = s.match_id and d.user_id = target_id
    );

  update public.player_match_stats s set user_id = target_id
  from public.matches m join public.trainings t on t.id = m.training_id
  where m.id = s.match_id and t.group_id = merge_group_id and s.user_id = source_id;

  delete from public.group_members where user_id = source_id and group_id = merge_group_id;
  delete from public.profiles where id = source_id;
end;
$$;

revoke all on function public.merge_profiles(uuid, uuid) from public, anon, service_role;
grant execute on function public.merge_profiles(uuid, uuid) to authenticated;
