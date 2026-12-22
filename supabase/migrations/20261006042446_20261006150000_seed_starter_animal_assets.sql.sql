/*
# Activate the starter animal artwork catalog

1. Existing catalog records
- Uses the existing `animal_families`, `animal_variants`, and `animal_assets` tables created by the profile foundation.
- Activates the Bunny and Dachshund families and their Girl and Boy variants.

2. New asset records
- Adds twelve approved asset records: avatar, character, and profile-pet artwork for each starter variant.
- `storage_path` points to the bundled public artwork under `/assets/animals/`.
- Records include accessible alt text and the artwork dimensions.

3. Safety and repeatability
- Inserts are keyed by existing slugs and asset paths, so re-running this migration does not duplicate records.
- No existing users, profiles, or selections are changed.
- Existing public read policies continue to expose only active families, variants, and assets.

4. Important note
- The files are shipped with the website and the database stores their catalog metadata and public paths. No private upload bucket is needed for these curated, public assets.
*/

UPDATE public.animal_families
SET active = true
WHERE slug IN ('bunny', 'dachshund');

UPDATE public.animal_variants v
SET active = true
FROM public.animal_families f
WHERE v.family_id = f.id
  AND f.slug IN ('bunny', 'dachshund')
  AND v.slug IN ('girl', 'boy');

INSERT INTO public.animal_assets (variant_id, asset_type, storage_path, alt_text, width, height, active, version)
SELECT v.id, seed.asset_type, seed.storage_path, seed.alt_text, seed.width, seed.height, true, 1
FROM public.animal_variants v
JOIN public.animal_families f ON f.id = v.family_id
JOIN (
  VALUES
    ('bunny', 'girl', 'avatar', 'assets/animals/avatars/bunny_girl_avatar.png', 'Bunny girl avatar', 1024, 1024),
    ('bunny', 'girl', 'character', 'assets/animals/characters/bunny_girl_character.png', 'Bunny girl character', 1024, 1536),
    ('bunny', 'girl', 'profile_pet', 'assets/animals/profile_pets/bunny_girl_profile_pet.png', 'Bunny girl profile pet', 1024, 1024),
    ('bunny', 'boy', 'avatar', 'assets/animals/avatars/bunny_boy_avatar.png', 'Bunny boy avatar', 1024, 1024),
    ('bunny', 'boy', 'character', 'assets/animals/characters/bunny_boy_character.png', 'Bunny boy character', 1024, 1536),
    ('bunny', 'boy', 'profile_pet', 'assets/animals/profile_pets/bunny_boy_profile_pet.png', 'Bunny boy profile pet', 1024, 1024),
    ('dachshund', 'girl', 'avatar', 'assets/animals/avatars/dachshund_girl_avatar.png', 'Dachshund girl avatar', 1024, 1024),
    ('dachshund', 'girl', 'character', 'assets/animals/characters/dachshund_girl_character.png', 'Dachshund girl character', 1024, 1536),
    ('dachshund', 'girl', 'profile_pet', 'assets/animals/profile_pets/dachshund_girl_profile_pet.png', 'Dachshund girl profile pet', 1024, 1024),
    ('dachshund', 'boy', 'avatar', 'assets/animals/avatars/dachshund_boy_avatar.png', 'Dachshund boy avatar', 1024, 1024),
    ('dachshund', 'boy', 'character', 'assets/animals/characters/dachshund_boy_character.png', 'Dachshund boy character', 1024, 1536),
    ('dachshund', 'boy', 'profile_pet', 'assets/animals/profile_pets/dachshund_boy_profile_pet.png', 'Dachshund boy profile pet', 1024, 1024)
) AS seed(family_slug, variant_slug, asset_type, storage_path, alt_text, width, height)
  ON f.slug = seed.family_slug
 AND v.slug = seed.variant_slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.animal_assets existing WHERE existing.storage_path = seed.storage_path
);
