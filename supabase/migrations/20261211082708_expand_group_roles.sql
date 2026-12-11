alter policy "gm_insert_admin" on public.group_members
  with check (
    public.is_owner(group_id)
    or (
      role = 'player'
      and (
        user_id = (select auth.uid())
        or (
          public.is_admin(group_id)
          and exists (
            select 1 from public.profiles p
            where p.id = group_members.user_id and p.is_virtual
          )
        )
      )
    )
  );


create policy "gm_update_admin_assigned_roles" on public.group_members
  for update to authenticated
  using (public.is_admin(group_id) and role in ('player', 'captain'))
  with check (public.is_admin(group_id) and role in ('player', 'captain'));

create function public.protect_delegated_membership_update()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and not coalesce(public.is_owner(old.group_id), false)
     and (old.group_id, old.user_id, old.joined_at) is distinct from (new.group_id, new.user_id, new.joined_at) then
    raise exception 'Администратор может менять только роль участника' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.protect_delegated_membership_update() from public, anon, authenticated;

create trigger protect_delegated_membership_update
before update on public.group_members
for each row execute function public.protect_delegated_membership_update();

alter policy "trainings_insert_admin" on public.trainings
  with check (public.can_manage_teams(group_id));

alter policy "trainings_update_admin" on public.trainings
  using (public.can_manage_teams(group_id))
  with check (public.can_manage_teams(group_id));

-- The existing admin and self-service signup paths remain valid.
create policy "signups_manage_training_roster" on public.training_signups
  for all to authenticated
  using (
    exists (
      select 1 from public.trainings t
      where t.id = training_signups.training_id and public.can_manage_teams(t.group_id)
    )
  )
  with check (
    exists (
      select 1 from public.trainings t
      join public.group_members member on member.group_id = t.group_id
      where t.id = training_signups.training_id and member.user_id = training_signups.user_id
        and public.can_manage_teams(t.group_id)
    )
  );

create or replace function public.protect_team_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.team is not distinct from new.team or exists (
    select 1 from public.trainings t
    where t.id = new.training_id and public.can_manage_teams(t.group_id)
  ) then
    return new;
  end if;
  raise exception 'Менять команду может капитан, админ или владелец';
end;
$$;

alter policy "matches_select_admin" on public.matches
  using (exists (
    select 1 from public.trainings t
    where t.id = matches.training_id and public.can_manage_teams(t.group_id)
  ));

alter policy "matches_insert_admin" on public.matches
  with check (exists (
    select 1 from public.trainings t
    where t.id = matches.training_id and public.can_manage_teams(t.group_id)
  ));

alter policy "matches_update_admin" on public.matches
  using (exists (
    select 1 from public.trainings t
    where t.id = matches.training_id and public.can_manage_teams(t.group_id)
  ))
  with check (exists (
    select 1 from public.trainings t
    where t.id = matches.training_id and public.can_manage_teams(t.group_id)
  ));

alter policy "matches_delete_admin" on public.matches
  using (exists (
    select 1 from public.trainings t
    where t.id = matches.training_id and public.can_manage_teams(t.group_id)
  ));

alter policy "stats_select_admin" on public.player_match_stats
  using (exists (
    select 1 from public.matches m
    join public.trainings t on t.id = m.training_id
    where m.id = player_match_stats.match_id and public.can_manage_teams(t.group_id)
  ));

alter policy "stats_insert_admin" on public.player_match_stats
  with check (exists (
    select 1 from public.matches m
    join public.trainings t on t.id = m.training_id
    where m.id = player_match_stats.match_id and public.can_manage_teams(t.group_id)
  ));

alter policy "stats_update_admin" on public.player_match_stats
  using (exists (
    select 1 from public.matches m
    join public.trainings t on t.id = m.training_id
    where m.id = player_match_stats.match_id and public.can_manage_teams(t.group_id)
  ))
  with check (exists (
    select 1 from public.matches m
    join public.trainings t on t.id = m.training_id
    where m.id = player_match_stats.match_id and public.can_manage_teams(t.group_id)
  ));

alter policy "stats_delete_admin" on public.player_match_stats
  using (exists (
    select 1 from public.matches m
    join public.trainings t on t.id = m.training_id
    where m.id = player_match_stats.match_id and public.can_manage_teams(t.group_id)
  ));
