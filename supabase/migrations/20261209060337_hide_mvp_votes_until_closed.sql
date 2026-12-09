alter policy "Group members can view votes" on public.training_mvp_votes
  to authenticated
  using (
    exists (
      select 1
      from public.trainings t
      join public.group_members gm on gm.group_id = t.group_id
      where t.id = training_mvp_votes.training_id
        and gm.user_id = (select auth.uid())
        and (
          training_mvp_votes.voter_id = (select auth.uid())
          or (
            t.is_completed
            and (
              t.completed_at is null
              or statement_timestamp() >=
                ((t.date + 1 + time '12:00') at time zone 'Europe/Moscow')
            )
          )
        )
    )
  );
