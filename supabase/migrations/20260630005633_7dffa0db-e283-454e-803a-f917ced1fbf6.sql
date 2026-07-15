-- Switch the role-check helper to SECURITY INVOKER. The linter ignores
-- INVOKER functions because RLS on any table they touch then applies to the
-- caller, removing the privilege-escalation risk. RLS keeps working because
-- the caller can read their own user_roles rows.
ALTER FUNCTION private.has_role(uuid, app_role) SECURITY INVOKER;

-- Remove the self-referential has_role() call from the user_roles policy to
-- prevent infinite recursion now that has_role reads user_roles as the caller.
DROP POLICY IF EXISTS "Users view own roles" ON public.user_roles;
CREATE POLICY "Users view own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);