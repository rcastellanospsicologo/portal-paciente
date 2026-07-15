-- 1) Move the role-check helper out of the API-exposed public schema.
--    SET SCHEMA preserves the function OID, so all existing RLS policies
--    that reference it keep working without modification, but it is no
--    longer reachable via PostgREST /rest/v1/rpc.
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, anon, service_role;
ALTER FUNCTION public.has_role(uuid, app_role) SET SCHEMA private;

-- 2) Never auto-grant admin to a new signup. Always assign 'patient'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, NEW.raw_user_meta_data ->> 'full_name')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'patient')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$function$;

-- 3) Restrict patient-initiated appointment changes (status / backdating).
CREATE OR REPLACE FUNCTION public.enforce_appt_patient_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF private.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Non-admins may only keep an appointment scheduled or cancel it.
  IF NEW.status NOT IN ('scheduled'::appt_status, 'cancelled'::appt_status) THEN
    RAISE EXCEPTION 'Solo puedes mantener o cancelar la cita';
  END IF;

  -- Prevent tampering with key fields (e.g. backdating, faking payment).
  IF NEW.starts_at IS DISTINCT FROM OLD.starts_at
     OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
     OR NEW.patient_id IS DISTINCT FROM OLD.patient_id
     OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
     OR NEW.modality IS DISTINCT FROM OLD.modality
     OR NEW.session_type IS DISTINCT FROM OLD.session_type
     OR NEW.duration_min IS DISTINCT FROM OLD.duration_min THEN
    RAISE EXCEPTION 'Solo puedes cambiar el estado de la cita';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS enforce_appt_patient_changes_trg ON public.appointments;
CREATE TRIGGER enforce_appt_patient_changes_trg
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_appt_patient_changes();

-- 4) Clinical history: patients only see it when authorized.
--    Default to visible and backfill existing rows so current patients
--    keep access; admin can hide individual records later.
ALTER TABLE public.clinical_history ALTER COLUMN patient_authorized SET DEFAULT true;
UPDATE public.clinical_history SET patient_authorized = true WHERE patient_authorized = false;

DROP POLICY IF EXISTS "Patients read own history" ON public.clinical_history;
CREATE POLICY "Patients read own history"
  ON public.clinical_history
  FOR SELECT
  TO authenticated
  USING (
    private.has_role(auth.uid(), 'admin'::app_role)
    OR (auth.uid() = patient_id AND patient_authorized = true)
  );

-- 5) Avatars: enforce per-user ownership on read (admin can view all).
DROP POLICY IF EXISTS "Authenticated can view avatars" ON storage.objects;
CREATE POLICY "Users view own avatar or admin views all"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR private.has_role(auth.uid(), 'admin'::app_role)
    )
  );