/*
# Create accounts, profiles, roles, and curated animal foundation

1. New tables
- `profiles`: one public-facing profile record per authenticated account, including the immutable auth user ID, username, display name, profile type, publication status, and selected display settings.
- `profile_roles`: self-selected public music-world roles. Staff roles cannot be self-awarded.
- `profile_details`: optional fan/artist profile answers and public creative details owned by the profile owner.
- `profile_links`: validated public social and music links owned by the profile owner.
- `username_history`: reserved prior usernames so old profile links can be redirected safely later.
- `animal_families`: curated animal families such as bunny and dachshund.
- `animal_variants`: selectable styles such as girl, boy, rapper, and DJ for each family.
- `animal_assets`: individual approved avatar, character, and profile-pet files. No catalog-sheet URLs are inserted.
- `user_animal_selection`: the coordinated animal assets selected by each account.
- `profile_reports`: user-submitted reports for public profiles.
- `user_blocks`: private user-to-user blocks used by directory and profile queries.

2. Security
- Every new table has row-level security enabled.
- Profile owners can manage only their own private records.
- Public visitors can read only published, safe profile fields through `public_profiles`.
- Public roles are visible only when marked public.
- Self-selected roles are allowlisted; verified staff roles are excluded from browser writes.
- Animal catalog records are publicly readable only when active, while animal assets are publicly readable only when active and attached to an active family and variant.
- Reports and blocks are private to the authenticated users involved.

3. Data integrity
- `profiles.user_id` is the immutable Supabase Auth identity and defaults to `auth.uid()`.
- Usernames are lowercase URL-safe handles with a case-insensitive unique index and reserved-name enforcement.
- Animal selections reference real family, variant, and asset records and are constrained to one owner.
- Existing tables and data are not changed or deleted.

4. Important notes
- The twelve individual starter animal PNG files are not present in the project yet, so no asset rows are seeded and every family remains inactive until an approved file is uploaded.
- The public view deliberately omits email, UUIDs, private answers, billing data, moderation notes, and other private fields.
*/

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.profiles (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 40),
  profile_type text NOT NULL DEFAULT 'fan' CHECK (profile_type IN ('fan', 'artist')),
  artist_name text CHECK (artist_name IS NULL OR char_length(artist_name) <= 60),
  profile_photo_path text,
  primary_profile_image_type text NOT NULL DEFAULT 'animal_avatar' CHECK (primary_profile_image_type IN ('real_photo', 'animal_avatar')),
  avatar_asset_id uuid,
  character_asset_id uuid,
  profile_pet_asset_id uuid,
  short_bio text CHECK (short_bio IS NULL OR char_length(short_bio) <= 500),
  country_code text CHECK (country_code IS NULL OR char_length(country_code) = 2),
  profile_theme text,
  public_status text NOT NULL DEFAULT 'private' CHECK (public_status IN ('private', 'unlisted', 'published')),
  onboarding_step integer NOT NULL DEFAULT 1 CHECK (onboarding_step BETWEEN 1 AND 4),
  onboarding_completed_at timestamptz,
  username_changed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_username_format CHECK (username = lower(username) AND username ~ '^[a-z0-9_]{3,24}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_idx ON public.profiles (lower(username));
CREATE INDEX IF NOT EXISTS profiles_public_status_idx ON public.profiles (public_status);
CREATE INDEX IF NOT EXISTS profiles_profile_type_idx ON public.profiles (profile_type);

CREATE TABLE IF NOT EXISTS public.profile_roles (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  role_key text NOT NULL,
  public boolean NOT NULL DEFAULT true,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_key),
  CONSTRAINT profile_roles_key_check CHECK (role_key IN ('fan','artist','producer','dj','musician','lyricist','visual_creator','parent','explorer','live_host','chat_host','moderator','eight_plus_team'))
);
CREATE INDEX IF NOT EXISTS profile_roles_role_key_idx ON public.profile_roles (role_key);

CREATE TABLE IF NOT EXISTS public.profile_details (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  genres text[] NOT NULL DEFAULT '{}',
  sound_in_three_words text[] NOT NULL DEFAULT '{}',
  fan_music_statement text,
  proudest_project text,
  world_choice text,
  creator_answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  parent_answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profile_details_words_limit CHECK (cardinality(sound_in_three_words) <= 3),
  CONSTRAINT profile_details_genres_limit CHECK (cardinality(genres) <= 5)
);

CREATE TABLE IF NOT EXISTS public.profile_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  link_type text NOT NULL CHECK (link_type IN ('spotify','tiktok','instagram','youtube','soundcloud','website','booking')),
  url text NOT NULL CHECK (char_length(url) BETWEEN 1 AND 500),
  label text CHECK (label IS NULL OR char_length(label) <= 80),
  public boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS profile_links_user_idx ON public.profile_links (user_id, sort_order);

CREATE TABLE IF NOT EXISTS public.username_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  old_username text NOT NULL,
  new_username text NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now(),
  reserved_until timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS username_history_old_username_idx ON public.username_history (lower(old_username));

CREATE TABLE IF NOT EXISTS public.animal_families (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.animal_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.animal_families(id) ON DELETE RESTRICT,
  slug text NOT NULL,
  name text NOT NULL,
  style_key text NOT NULL CHECK (style_key IN ('girl','boy','rapper','dj','rocker','dreamy','classic','punk','other')),
  active boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (family_id, slug)
);
CREATE INDEX IF NOT EXISTS animal_variants_family_idx ON public.animal_variants (family_id, active);

CREATE TABLE IF NOT EXISTS public.animal_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES public.animal_variants(id) ON DELETE RESTRICT,
  asset_type text NOT NULL CHECK (asset_type IN ('avatar','character','profile_pet')),
  storage_path text NOT NULL UNIQUE,
  alt_text text NOT NULL,
  width integer NOT NULL CHECK (width > 0),
  height integer NOT NULL CHECK (height > 0),
  active boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (variant_id, asset_type)
);
CREATE INDEX IF NOT EXISTS animal_assets_variant_idx ON public.animal_assets (variant_id, asset_type, active);

CREATE TABLE IF NOT EXISTS public.user_animal_selection (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  family_id uuid NOT NULL REFERENCES public.animal_families(id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES public.animal_variants(id) ON DELETE RESTRICT,
  avatar_asset_id uuid NOT NULL REFERENCES public.animal_assets(id) ON DELETE RESTRICT,
  character_asset_id uuid NOT NULL REFERENCES public.animal_assets(id) ON DELETE RESTRICT,
  profile_pet_asset_id uuid NOT NULL REFERENCES public.animal_assets(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profile_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  reported_user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 80),
  details text CHECK (details IS NULL OR char_length(details) <= 1000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewing','resolved','dismissed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS profile_reports_status_idx ON public.profile_reports (status, created_at);

CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_user_id, blocked_user_id),
  CONSTRAINT user_blocks_not_self CHECK (blocker_user_id <> blocked_user_id)
);

CREATE OR REPLACE FUNCTION public.validate_profile_username()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.username := lower(btrim(NEW.username));
  IF NEW.username IN ('admin','administrator','api','auth','login','logout','signup','support','security','8plusmusic','official','spotify','tiktok','profiles','profile','account','upload','player','chart','charts','fans','fan','about','contact') THEN
    RAISE EXCEPTION 'username is reserved';
  END IF;
  IF NEW.username !~ '^[a-z0-9_]{3,24}$' THEN
    RAISE EXCEPTION 'username must be 3-24 lowercase letters, numbers, or underscores';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.username <> OLD.username THEN
    IF OLD.username_changed_at IS NOT NULL AND OLD.username_changed_at > now() - interval '30 days' THEN
      RAISE EXCEPTION 'username can only be changed every 30 days';
    END IF;
    INSERT INTO public.username_history (user_id, old_username, new_username, reserved_until)
    VALUES (OLD.user_id, OLD.username, NEW.username, now() + interval '90 days');
    NEW.username_changed_at := now();
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_validate_username ON public.profiles;
CREATE TRIGGER profiles_validate_username
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.validate_profile_username();

CREATE OR REPLACE VIEW public.public_profiles WITH (security_invoker = true) AS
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

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.username_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animal_families ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animal_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animal_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_animal_selection ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profile owners read profiles" ON public.profiles;
CREATE POLICY "profile owners read profiles" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "profile owners create profiles" ON public.profiles;
CREATE POLICY "profile owners create profiles" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "profile owners update profiles" ON public.profiles;
CREATE POLICY "profile owners update profiles" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "profile owners delete profiles" ON public.profiles;
CREATE POLICY "profile owners delete profiles" ON public.profiles FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "role owners read public roles" ON public.profile_roles;
CREATE POLICY "role owners read public roles" ON public.profile_roles FOR SELECT TO anon, authenticated USING (public = true OR auth.uid() = user_id);
DROP POLICY IF EXISTS "users create self roles" ON public.profile_roles;
CREATE POLICY "users create self roles" ON public.profile_roles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND role_key IN ('fan','artist','producer','dj','musician','lyricist','visual_creator','parent','explorer') AND verified = false);
DROP POLICY IF EXISTS "users update self roles" ON public.profile_roles;
CREATE POLICY "users update self roles" ON public.profile_roles FOR UPDATE TO authenticated USING (auth.uid() = user_id AND role_key IN ('fan','artist','producer','dj','musician','lyricist','visual_creator','parent','explorer')) WITH CHECK (auth.uid() = user_id AND role_key IN ('fan','artist','producer','dj','musician','lyricist','visual_creator','parent','explorer') AND verified = false);
DROP POLICY IF EXISTS "users delete self roles" ON public.profile_roles;
CREATE POLICY "users delete self roles" ON public.profile_roles FOR DELETE TO authenticated USING (auth.uid() = user_id AND role_key IN ('fan','artist','producer','dj','musician','lyricist','visual_creator','parent','explorer'));

DROP POLICY IF EXISTS "owners read profile details" ON public.profile_details;
CREATE POLICY "owners read profile details" ON public.profile_details FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners create profile details" ON public.profile_details;
CREATE POLICY "owners create profile details" ON public.profile_details FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners update profile details" ON public.profile_details;
CREATE POLICY "owners update profile details" ON public.profile_details FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners delete profile details" ON public.profile_details;
CREATE POLICY "owners delete profile details" ON public.profile_details FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "owners read profile links" ON public.profile_links;
CREATE POLICY "owners read profile links" ON public.profile_links FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners create profile links" ON public.profile_links;
CREATE POLICY "owners create profile links" ON public.profile_links FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners update profile links" ON public.profile_links;
CREATE POLICY "owners update profile links" ON public.profile_links FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners delete profile links" ON public.profile_links;
CREATE POLICY "owners delete profile links" ON public.profile_links FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "owners read username history" ON public.username_history;
CREATE POLICY "owners read username history" ON public.username_history FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners create username history" ON public.username_history;
CREATE POLICY "owners create username history" ON public.username_history FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners update username history" ON public.username_history;
CREATE POLICY "owners update username history" ON public.username_history FOR UPDATE TO authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "owners delete username history" ON public.username_history;
CREATE POLICY "owners delete username history" ON public.username_history FOR DELETE TO authenticated USING (false);

DROP POLICY IF EXISTS "public read active animal families" ON public.animal_families;
CREATE POLICY "public read active animal families" ON public.animal_families FOR SELECT TO anon, authenticated USING (active = true);
DROP POLICY IF EXISTS "public read active animal variants" ON public.animal_variants;
CREATE POLICY "public read active animal variants" ON public.animal_variants FOR SELECT TO anon, authenticated USING (active = true AND EXISTS (SELECT 1 FROM public.animal_families f WHERE f.id = family_id AND f.active = true));
DROP POLICY IF EXISTS "public read active animal assets" ON public.animal_assets;
CREATE POLICY "public read active animal assets" ON public.animal_assets FOR SELECT TO anon, authenticated USING (active = true AND EXISTS (SELECT 1 FROM public.animal_variants v JOIN public.animal_families f ON f.id = v.family_id WHERE v.id = variant_id AND v.active = true AND f.active = true));

DROP POLICY IF EXISTS "owners read animal selections" ON public.user_animal_selection;
CREATE POLICY "owners read animal selections" ON public.user_animal_selection FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners create animal selections" ON public.user_animal_selection;
CREATE POLICY "owners create animal selections" ON public.user_animal_selection FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners update animal selections" ON public.user_animal_selection;
CREATE POLICY "owners update animal selections" ON public.user_animal_selection FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners delete animal selections" ON public.user_animal_selection;
CREATE POLICY "owners delete animal selections" ON public.user_animal_selection FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "reporters read own reports" ON public.profile_reports;
CREATE POLICY "reporters read own reports" ON public.profile_reports FOR SELECT TO authenticated USING (auth.uid() = reporter_user_id);
DROP POLICY IF EXISTS "users create reports" ON public.profile_reports;
CREATE POLICY "users create reports" ON public.profile_reports FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_user_id AND reporter_user_id <> reported_user_id);
DROP POLICY IF EXISTS "reports cannot be updated by users" ON public.profile_reports;
CREATE POLICY "reports cannot be updated by users" ON public.profile_reports FOR UPDATE TO authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "reports cannot be deleted by users" ON public.profile_reports;
CREATE POLICY "reports cannot be deleted by users" ON public.profile_reports FOR DELETE TO authenticated USING (false);

DROP POLICY IF EXISTS "blockers read own blocks" ON public.user_blocks;
CREATE POLICY "blockers read own blocks" ON public.user_blocks FOR SELECT TO authenticated USING (auth.uid() = blocker_user_id);
DROP POLICY IF EXISTS "users create blocks" ON public.user_blocks;
CREATE POLICY "users create blocks" ON public.user_blocks FOR INSERT TO authenticated WITH CHECK (auth.uid() = blocker_user_id AND blocker_user_id <> blocked_user_id);
DROP POLICY IF EXISTS "users update blocks" ON public.user_blocks;
CREATE POLICY "users update blocks" ON public.user_blocks FOR UPDATE TO authenticated USING (auth.uid() = blocker_user_id) WITH CHECK (auth.uid() = blocker_user_id AND blocked_user_id <> blocker_user_id);
DROP POLICY IF EXISTS "users delete blocks" ON public.user_blocks;
CREATE POLICY "users delete blocks" ON public.user_blocks FOR DELETE TO authenticated USING (auth.uid() = blocker_user_id);

INSERT INTO public.animal_families (slug, name, description, active, sort_order)
VALUES
  ('bunny','Bunny','Bright, playful, and music-loving.',false,1),
  ('dachshund','Dachshund','Small, bold, and full of groove.',false,2),
  ('rat','Rat','Creative and electric.',false,3),
  ('guinea_pig','Guinea Pig','Warm, kind, and always in rhythm.',false,4),
  ('dog','Dog','Loyal, expressive, and ready to perform.',false,5),
  ('cat','Cat','Cool, curious, and effortlessly musical.',false,6),
  ('fox','Fox','Clever, stylish, and always surprising.',false,7),
  ('raccoon','Raccoon','Resourceful, playful, and camera-ready.',false,8),
  ('spider','Spider','Inventive, rhythmic, and one of a kind.',false,9),
  ('snake','Snake','Smooth, focused, and magnetic.',false,10),
  ('tropical_fish','Tropical Fish','Colorful, fluid, and full of motion.',false,11),
  ('axolotl','Axolotl','Dreamy, gentle, and delightfully different.',false,12),
  ('tropical_bird','Tropical Bird','Bright, social, and born to sing.',false,13),
  ('frog','Frog','Bouncy, joyful, and rhythm-ready.',false,14),
  ('chameleon','Chameleon','Flexible, expressive, and always evolving.',false,15),
  ('dragon','Dragon','Powerful, imaginative, and unforgettable.',false,16)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.animal_variants (family_id, slug, name, style_key, active, sort_order)
SELECT f.id, v.slug, initcap(v.slug), v.slug, false, v.sort_order
FROM public.animal_families f
CROSS JOIN (VALUES ('girl',1),('boy',2),('rapper',3),('dj',4),('rocker',5),('dreamy',6),('classic',7),('punk',8)) AS v(slug, sort_order)
ON CONFLICT (family_id, slug) DO NOTHING;

GRANT SELECT ON public.public_profiles TO anon, authenticated;
