-- Trigger functions are invoked by the system, not by callers, so they do not
-- need EXECUTE granted to API roles. Revoke to clear the SECURITY DEFINER
-- executable-by-anon/authenticated linter findings without affecting the trigger.
REVOKE EXECUTE ON FUNCTION public.enforce_appt_patient_changes() FROM PUBLIC, anon, authenticated;