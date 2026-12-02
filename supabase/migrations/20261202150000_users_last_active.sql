-- "Last active" for the Users list: the later of the last password sign-in and
-- the last session refresh. The crew app keeps people signed in for weeks, so
-- last_sign_in_at alone says "Aug" for someone who used the app today.
-- auth.* isn't exposed to the API, hence a SECURITY DEFINER function, limited
-- to the people who can open Settings → Users.
CREATE OR REPLACE FUNCTION public.users_last_active()
RETURNS TABLE (user_id uuid, last_active timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.id,
         GREATEST(
           u.last_sign_in_at,
           (SELECT max(COALESCE(s.refreshed_at AT TIME ZONE 'UTC', s.updated_at, s.created_at))
              FROM auth.sessions s
             WHERE s.user_id = u.id)
         )
    FROM auth.users u
   WHERE public.is_admin() OR public.has_permission('settings:roles');
$$;

REVOKE ALL ON FUNCTION public.users_last_active() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.users_last_active() TO authenticated;
