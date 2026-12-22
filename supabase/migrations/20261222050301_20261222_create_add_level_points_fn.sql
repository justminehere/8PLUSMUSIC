-- Atomic server-side point accumulation. Called by edge functions only
-- (service role); browser roles have no execute grant.
CREATE OR REPLACE FUNCTION public.add_level_points(
  p_voter_id text,
  p_points integer,
  p_seconds integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_total integer;
BEGIN
  IF p_points IS NULL OR p_points <= 0 THEN RETURN 0; END IF;
  IF p_seconds IS NULL OR p_seconds < 0 THEN p_seconds := 0; END IF;

  INSERT INTO public.level_progress (voter_id, points, listening_seconds)
  VALUES (p_voter_id, p_points, p_seconds)
  ON CONFLICT (voter_id)
  DO UPDATE SET
    points = level_progress.points + p_points,
    listening_seconds = level_progress.listening_seconds + p_seconds,
    updated_at = now()
  RETURNING points INTO new_total;

  RETURN new_total;
END;
$$;

REVOKE ALL ON FUNCTION public.add_level_points(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_level_points(text, integer, integer) TO service_role;
