CREATE SCHEMA IF NOT EXISTS visit_analytics;
REVOKE ALL ON SCHEMA visit_analytics FROM PUBLIC, anon, authenticated;

CREATE TABLE visit_analytics.visits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL,
  group_ids uuid[] NOT NULL DEFAULT '{}'
);

ALTER TABLE visit_analytics.visits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE visit_analytics.visits FROM PUBLIC, anon, authenticated;
CREATE INDEX visits_user_last_seen_idx ON visit_analytics.visits (user_id, last_seen_at DESC);
CREATE INDEX visits_started_at_idx ON visit_analytics.visits (started_at DESC);

CREATE OR REPLACE FUNCTION public.record_app_visit(p_group_id uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller_id uuid := auth.uid();
  now_at timestamptz;
  visit_id bigint;
  visited_group_id uuid;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_group_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.group_members AS membership
    WHERE membership.group_id = p_group_id AND membership.user_id = caller_id
  ) THEN
    visited_group_id := p_group_id;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller_id::text, 458391));
  now_at := clock_timestamp();

  SELECT id INTO visit_id
  FROM visit_analytics.visits
  WHERE user_id = caller_id AND last_seen_at > now_at - interval '30 minutes'
  ORDER BY last_seen_at DESC, id DESC
  LIMIT 1;

  IF visit_id IS NULL THEN
    INSERT INTO visit_analytics.visits (user_id, started_at, last_seen_at, group_ids)
    VALUES (caller_id, now_at, now_at, CASE WHEN visited_group_id IS NULL THEN '{}'::uuid[] ELSE ARRAY[visited_group_id] END);
  ELSE
    UPDATE visit_analytics.visits
    SET last_seen_at = now_at,
        group_ids = CASE
          WHEN visited_group_id IS NULL OR visited_group_id = ANY(group_ids) THEN group_ids
          ELSE array_append(group_ids, visited_group_id)
        END
    WHERE id = visit_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_app_visit_analytics(p_days integer, p_group_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  today date := (now() AT TIME ZONE 'Europe/Moscow')::date;
  first_day date;
  report jsonb;
BEGIN
  IF auth.uid() IS DISTINCT FROM '7d874a51-1a7a-4f37-9899-3e4ebd5df82a'::uuid THEN
    RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
  END IF;
  IF p_days IS NULL OR p_days NOT IN (7, 30) THEN
    RAISE EXCEPTION 'Invalid period' USING ERRCODE = '22023';
  END IF;

  first_day := today - (p_days - 1);
  WITH selected_visits AS MATERIALIZED (
    SELECT user_id, started_at
    FROM visit_analytics.visits
    WHERE started_at >= first_day::timestamp AT TIME ZONE 'Europe/Moscow'
      AND (p_group_id IS NULL OR p_group_id = ANY(group_ids))
  ), per_player AS (
    SELECT visit.user_id, COALESCE(profile.name, 'Игрок') AS name,
           count(*) AS visits, max(visit.started_at) AS last_visit
    FROM selected_visits AS visit
    LEFT JOIN public.profiles AS profile ON profile.id = visit.user_id
    GROUP BY visit.user_id, profile.name
  ), per_day AS (
    SELECT (started_at AT TIME ZONE 'Europe/Moscow')::date AS day, count(*) AS visits
    FROM selected_visits GROUP BY 1
  )
  SELECT jsonb_build_object(
    'visits', (SELECT count(*) FROM selected_visits),
    'active_users', (SELECT count(*) FROM per_player),
    'players', (SELECT COALESCE(jsonb_agg(to_jsonb(player) ORDER BY player.last_visit DESC, player.user_id), '[]'::jsonb) FROM per_player AS player),
    'days', (
      SELECT jsonb_agg(jsonb_build_object('day', first_day + d, 'visits', COALESCE(totals.visits, 0)) ORDER BY d)
      FROM generate_series(0, p_days - 1) AS days(d)
      LEFT JOIN per_day AS totals ON totals.day = first_day + d
    ),
    'groups', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) ORDER BY g.name, g.id), '[]'::jsonb)
      FROM public.groups AS g
    )
  ) INTO report;

  RETURN report;
END;
$$;

REVOKE ALL ON FUNCTION public.record_app_visit(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_app_visit_analytics(integer, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_app_visit(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_app_visit_analytics(integer, uuid) TO authenticated;
