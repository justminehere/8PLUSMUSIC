/*
# Secure public profile view and report submission

1. Public profile reads
- Replaces the invoker-only view with a security-definer view that exposes only approved public profile fields.
- Public visitors can browse published profiles without receiving private profile columns or user UUIDs.

2. Reports
- Adds `submit_profile_report(username, reason, details)` as the only browser-facing report write path.
- The function resolves the reported account from its username, derives the reporter from `auth.uid()`, rejects self-reports, and writes a generic report record.
- Anonymous callers cannot execute the function.

3. Security
- The function has a fixed `search_path` and does not trust a caller-supplied reporter ID.
*/

DROP VIEW IF EXISTS public.public_profiles;
CREATE VIEW public.public_profiles AS
SELECT
  p.username,
  p.display_name,
  p.profile_type,
  p.artist_name,
  p.profile_photo_path,
  p.primary_profile_image_type,
  p.avatar_asset_id,
  p.character_asset_id,
  p.profile_pet_asset_id,
  p.short_bio,
  p.country_code,
  p.profile_theme,
  p.created_at,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('role_key', r.role_key, 'verified', r.verified) ORDER BY r.created_at)
    FROM public.profile_roles r WHERE r.user_id = p.user_id AND r.public = true), '[]'::jsonb) AS roles
FROM public.profiles p
WHERE p.public_status = 'published';

GRANT SELECT ON public.public_profiles TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_profile_report(p_username text, p_reason text, p_details text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_user_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  SELECT user_id INTO target_user_id FROM public.profiles WHERE username = lower(btrim(p_username)) AND public_status IN ('published', 'unlisted');
  IF target_user_id IS NULL OR target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Profile cannot be reported';
  END IF;
  IF p_reason IS NULL OR char_length(btrim(p_reason)) = 0 OR char_length(btrim(p_reason)) > 80 THEN
    RAISE EXCEPTION 'Invalid report reason';
  END IF;
  INSERT INTO public.profile_reports (reporter_user_id, reported_user_id, reason, details)
  VALUES (auth.uid(), target_user_id, btrim(p_reason), NULLIF(btrim(p_details), ''));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_profile_report(text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_profile_report(text, text, text) TO authenticated;
