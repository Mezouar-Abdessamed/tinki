ALTER TABLE public.probe_apply_marker ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Profiles are publicly viewable" ON public.profiles;
CREATE POLICY "Profiles are publicly viewable"
ON public.profiles
FOR SELECT
TO public
USING (
  username IS NOT NULL
  AND username ~ '^[a-z0-9_-]{1,20}$'
);

DROP POLICY IF EXISTS "Social link settings are publicly viewable" ON public.social_link_settings;
CREATE POLICY "Social link settings are publicly viewable"
ON public.social_link_settings
FOR SELECT
TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles AS profile
    WHERE profile.id = social_link_settings.profile_id
      AND profile.username IS NOT NULL
      AND profile.username ~ '^[a-z0-9_-]{1,20}$'
  )
);

DROP POLICY IF EXISTS "Avatar images are publicly viewable" ON storage.objects;
CREATE POLICY "Users can read their own avatar"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'avatars'
  AND (
    owner_id = (select auth.uid()::text)
    OR (
      owner_id IS NULL
      AND (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  )
);

DROP POLICY IF EXISTS "Cover images are publicly readable" ON storage.objects;
CREATE POLICY "Users can read their own cover"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'covers'
  AND (
    owner_id = (select auth.uid()::text)
    OR (
      owner_id IS NULL
      AND (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  )
);