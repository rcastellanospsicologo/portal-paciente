-- Patients can always read their own clinical history (no authorization gate)
DROP POLICY IF EXISTS "Patients read authorized history" ON public.clinical_history;

CREATE POLICY "Patients read own history"
ON public.clinical_history
FOR SELECT
TO authenticated
USING (
  auth.uid() = patient_id
  OR has_role(auth.uid(), 'admin'::app_role)
);