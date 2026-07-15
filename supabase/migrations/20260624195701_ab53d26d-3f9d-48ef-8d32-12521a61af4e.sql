
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS duration_min SMALLINT NOT NULL DEFAULT 60;

-- Restore overlap constraint on the stored [starts_at, ends_at) range.
-- ends_at is written by the app as starts_at + duration + buffer (blocking end).
ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_no_overlap;
ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (
    tstzrange(starts_at, ends_at) WITH &&
  ) WHERE (status = 'scheduled');
