-- Foto de perfil del paciente
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text;

-- Estado de pago de la cita (transferencia / WhatsApp)
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pendiente';

ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_payment_status_check;
ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_payment_status_check
  CHECK (payment_status IN ('pendiente', 'confirmado'));