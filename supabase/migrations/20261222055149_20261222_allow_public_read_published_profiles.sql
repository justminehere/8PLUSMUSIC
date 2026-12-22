-- Fix: published profiles were unreadable by visitors.
-- The public_profiles view runs as the caller (security_invoker), but visitors
-- had no SELECT grant on profiles and no policy allowed reading published rows,
-- so every public profile lookup returned nothing.
GRANT SELECT ON public.profiles TO anon;

DROP POLICY IF EXISTS "public read published profiles" ON public.profiles;
CREATE POLICY "public read published profiles"
  ON public.profiles FOR SELECT
  TO anon, authenticated
  USING (public_status = 'published');
