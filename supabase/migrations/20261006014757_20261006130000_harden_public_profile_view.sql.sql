/*
# Harden public profile visibility without owner-privilege views

1. Public profile access
- Changes `public_profiles` to an invoker-security view.
- Adds a published-only profile read policy.
- Grants anonymous visitors only the public profile columns needed by the view.
- Private profile columns, user UUIDs, onboarding data, and timestamps used for account management stay unavailable to anonymous callers.

2. Roles
- The public view returns an empty role list until a dedicated public-role projection is added. This prevents exposing internal user IDs through the role table.

3. Security
- Removes the security-definer view finding while preserving public directory reads.
*/

DROP VIEW IF EXISTS public.public_profiles;
CREATE VIEW public.public_profiles WITH (security_invoker = true) AS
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
  '[]'::jsonb AS roles
FROM public.profiles p
WHERE p.public_status = 'published';

DROP POLICY IF EXISTS "public visitors read published profiles" ON public.profiles;
CREATE POLICY "public visitors read published profiles" ON public.profiles FOR SELECT TO anon, authenticated USING (public_status = 'published' OR auth.uid() = user_id);

REVOKE SELECT ON public.profiles FROM anon;
GRANT SELECT (username, display_name, profile_type, artist_name, profile_photo_path, primary_profile_image_type, avatar_asset_id, character_asset_id, profile_pet_asset_id, short_bio, country_code, profile_theme, created_at) ON public.profiles TO anon;
GRANT SELECT ON public.public_profiles TO anon, authenticated;
