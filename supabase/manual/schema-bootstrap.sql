-- =====================================================================
--  BOOTSTRAP COMPLETO DEL ESQUEMA — Rúben · Agenda Clínica
-- ---------------------------------------------------------------------
--  Ejecuta este archivo COMPLETO en el SQL Editor de tu NUEVO proyecto
--  de Supabase (Dashboard -> SQL Editor -> New query -> pegar -> Run).
--
--  Recrea todo el esquema actual: esquemas auxiliares, enums, funciones,
--  tablas, GRANTs, RLS, políticas, triggers, bucket de storage y el
--  contenido inicial de bienestar. NO migra usuarios (se registrarán de
--  nuevo). Es idempotente: puede ejecutarse más de una vez sin romperse.
-- =====================================================================

-- ============ ESQUEMAS AUXILIARES ============
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA extensions TO authenticated, anon, service_role;
GRANT USAGE ON SCHEMA private TO authenticated, anon, service_role;

-- ============ EXTENSIONES ============
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

-- ============ ENUMS ============
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'patient');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE public.appt_modality AS ENUM ('virtual', 'presencial');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE public.appt_status AS ENUM ('scheduled', 'completed', 'cancelled', 'no_show');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============ FUNCIÓN updated_at COMPARTIDA ============
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- ============ COMPROBACIÓN DE ROL (privada, SECURITY INVOKER) ============
-- Vive en el esquema `private` para no exponerla vía la API REST.
-- SECURITY INVOKER: la RLS de user_roles se evalúa como el usuario que llama.
CREATE OR REPLACE FUNCTION private.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;
REVOKE ALL ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated;

-- ============ ALTA AUTOMÁTICA DE PERFIL + ROL EN EL REGISTRO ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, NEW.raw_user_meta_data ->> 'full_name')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'patient')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- =====================================================================
--  TABLAS
-- =====================================================================

-- ============ PROFILES ============
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone TEXT,
  birth_date DATE,
  emergency_contact_name TEXT,
  emergency_contact_relation TEXT,
  emergency_contact_phone TEXT,
  avatar_url TEXT,
  notify_whatsapp BOOLEAN NOT NULL DEFAULT true,
  notify_email BOOLEAN NOT NULL DEFAULT true,
  notify_push BOOLEAN NOT NULL DEFAULT false,
  onboarding_complete BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Patients view own profile" ON public.profiles;
CREATE POLICY "Patients view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Patients update own profile" ON public.profiles;
CREATE POLICY "Patients update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR private.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = id OR private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ USER ROLES ============
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own roles" ON public.user_roles;
CREATE POLICY "Users view own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- ============ TRIGGER: perfil + rol al crear usuario ============
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ APPOINTMENTS ============
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  modality public.appt_modality NOT NULL,
  session_type TEXT NOT NULL DEFAULT 'Terapia individual',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  duration_min SMALLINT NOT NULL DEFAULT 60,
  status public.appt_status NOT NULL DEFAULT 'scheduled',
  payment_status TEXT NOT NULL DEFAULT 'pendiente',
  reminder_sent_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT appt_time_valid CHECK (ends_at > starts_at),
  CONSTRAINT appointments_payment_status_check CHECK (payment_status IN ('pendiente', 'confirmado'))
);
-- Evita solapamiento de citas activas (un solo psicólogo).
ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_no_overlap;
ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (tstzrange(starts_at, ends_at) WITH &&) WHERE (status = 'scheduled');
GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointments TO authenticated;
GRANT ALL ON public.appointments TO service_role;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Patients view own appointments" ON public.appointments;
CREATE POLICY "Patients view own appointments" ON public.appointments
  FOR SELECT USING (auth.uid() = patient_id OR private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Patients create own appointments" ON public.appointments;
CREATE POLICY "Patients create own appointments" ON public.appointments
  FOR INSERT WITH CHECK (auth.uid() = patient_id OR private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Patients update own appointments" ON public.appointments;
CREATE POLICY "Patients update own appointments" ON public.appointments
  FOR UPDATE USING (auth.uid() = patient_id OR private.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = patient_id OR private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin delete appointments" ON public.appointments;
CREATE POLICY "Admin delete appointments" ON public.appointments
  FOR DELETE USING (private.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS appointments_updated_at ON public.appointments;
CREATE TRIGGER appointments_updated_at BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Restringe cambios de cita iniciados por el paciente (estado / backdating).
CREATE OR REPLACE FUNCTION public.enforce_appt_patient_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF private.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  IF NEW.status NOT IN ('scheduled'::appt_status, 'cancelled'::appt_status) THEN
    RAISE EXCEPTION 'Solo puedes mantener o cancelar la cita';
  END IF;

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
$$;
REVOKE EXECUTE ON FUNCTION public.enforce_appt_patient_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_appt_patient_changes_trg ON public.appointments;
CREATE TRIGGER enforce_appt_patient_changes_trg
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_appt_patient_changes();

-- ============ SESSIONS (campos visibles para el paciente) ============
CREATE TABLE IF NOT EXISTS public.sessions (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
  session_date DATE NOT NULL DEFAULT current_date,
  public_summary TEXT,
  shared_tasks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sessions TO authenticated;
GRANT ALL ON public.sessions TO service_role;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Patients read own session summaries" ON public.sessions;
CREATE POLICY "Patients read own session summaries" ON public.sessions
  FOR SELECT USING (auth.uid() = patient_id OR private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin manage sessions insert" ON public.sessions;
CREATE POLICY "Admin manage sessions insert" ON public.sessions
  FOR INSERT WITH CHECK (private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin manage sessions update" ON public.sessions;
CREATE POLICY "Admin manage sessions update" ON public.sessions
  FOR UPDATE USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin manage sessions delete" ON public.sessions;
CREATE POLICY "Admin manage sessions delete" ON public.sessions
  FOR DELETE USING (private.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS sessions_updated_at ON public.sessions;
CREATE TRIGGER sessions_updated_at BEFORE UPDATE ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ NOTAS PRIVADAS (aisladas del paciente) ============
CREATE TABLE IF NOT EXISTS public.session_private_notes (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL UNIQUE REFERENCES public.sessions(id) ON DELETE CASCADE,
  notas_internas TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.session_private_notes TO authenticated;
GRANT ALL ON public.session_private_notes TO service_role;
ALTER TABLE public.session_private_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only admin reads private notes" ON public.session_private_notes;
CREATE POLICY "Only admin reads private notes" ON public.session_private_notes
  FOR SELECT USING (private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Only admin writes private notes" ON public.session_private_notes;
CREATE POLICY "Only admin writes private notes" ON public.session_private_notes
  FOR INSERT WITH CHECK (private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Only admin updates private notes" ON public.session_private_notes;
CREATE POLICY "Only admin updates private notes" ON public.session_private_notes
  FOR UPDATE USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Only admin deletes private notes" ON public.session_private_notes;
CREATE POLICY "Only admin deletes private notes" ON public.session_private_notes
  FOR DELETE USING (private.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS session_notes_updated_at ON public.session_private_notes;
CREATE TRIGGER session_notes_updated_at BEFORE UPDATE ON public.session_private_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ HISTORIA CLÍNICA ============
CREATE TABLE IF NOT EXISTS public.clinical_history (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  antecedentes TEXT,
  diagnosticos TEXT,
  motivo_consulta TEXT,
  canva_url TEXT,
  patient_authorized BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clinical_history TO authenticated;
GRANT ALL ON public.clinical_history TO service_role;
ALTER TABLE public.clinical_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Patients read own history" ON public.clinical_history;
CREATE POLICY "Patients read own history" ON public.clinical_history
  FOR SELECT TO authenticated USING (
    private.has_role(auth.uid(), 'admin'::app_role)
    OR (auth.uid() = patient_id AND patient_authorized = true)
  );
DROP POLICY IF EXISTS "Admin insert history" ON public.clinical_history;
CREATE POLICY "Admin insert history" ON public.clinical_history
  FOR INSERT WITH CHECK (private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin update history" ON public.clinical_history;
CREATE POLICY "Admin update history" ON public.clinical_history
  FOR UPDATE USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin delete history" ON public.clinical_history;
CREATE POLICY "Admin delete history" ON public.clinical_history
  FOR DELETE USING (private.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS clinical_history_updated_at ON public.clinical_history;
CREATE TRIGGER clinical_history_updated_at BEFORE UPDATE ON public.clinical_history
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ OBJETIVOS DE TRATAMIENTO ============
CREATE TABLE IF NOT EXISTS public.treatment_goals (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  progress SMALLINT NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  sort_order SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.treatment_goals TO authenticated;
GRANT ALL ON public.treatment_goals TO service_role;
ALTER TABLE public.treatment_goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Patients read own goals" ON public.treatment_goals;
CREATE POLICY "Patients read own goals" ON public.treatment_goals
  FOR SELECT USING (auth.uid() = patient_id OR private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin insert goals" ON public.treatment_goals;
CREATE POLICY "Admin insert goals" ON public.treatment_goals
  FOR INSERT WITH CHECK (private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin update goals" ON public.treatment_goals;
CREATE POLICY "Admin update goals" ON public.treatment_goals
  FOR UPDATE USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin delete goals" ON public.treatment_goals;
CREATE POLICY "Admin delete goals" ON public.treatment_goals
  FOR DELETE USING (private.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS treatment_goals_updated_at ON public.treatment_goals;
CREATE TRIGGER treatment_goals_updated_at BEFORE UPDATE ON public.treatment_goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ REGISTROS DE ÁNIMO ============
CREATE TABLE IF NOT EXISTS public.mood_logs (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mood SMALLINT NOT NULL CHECK (mood >= 1 AND mood <= 5),
  note TEXT,
  log_date DATE NOT NULL DEFAULT current_date,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (patient_id, log_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mood_logs TO authenticated;
GRANT ALL ON public.mood_logs TO service_role;
ALTER TABLE public.mood_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Patients manage own mood logs" ON public.mood_logs;
CREATE POLICY "Patients manage own mood logs" ON public.mood_logs
  FOR ALL USING (auth.uid() = patient_id OR private.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = patient_id);

DROP TRIGGER IF EXISTS mood_logs_updated_at ON public.mood_logs;
CREATE TRIGGER mood_logs_updated_at BEFORE UPDATE ON public.mood_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ CONTENIDO (POSTS DE BIENESTAR) ============
CREATE TABLE IF NOT EXISTS public.content_posts (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  excerpt TEXT,
  body TEXT,
  media_url TEXT,
  category TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  reading_time TEXT,
  relevance INTEGER NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT true,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_posts TO authenticated;
GRANT ALL ON public.content_posts TO service_role;
ALTER TABLE public.content_posts ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS content_posts_relevance_idx
  ON public.content_posts (relevance DESC, published_at DESC);
CREATE INDEX IF NOT EXISTS content_posts_category_idx
  ON public.content_posts (category);

DROP POLICY IF EXISTS "Authenticated read published posts" ON public.content_posts;
CREATE POLICY "Authenticated read published posts" ON public.content_posts
  FOR SELECT USING (published = true OR private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin insert posts" ON public.content_posts;
CREATE POLICY "Admin insert posts" ON public.content_posts
  FOR INSERT WITH CHECK (private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin update posts" ON public.content_posts;
CREATE POLICY "Admin update posts" ON public.content_posts
  FOR UPDATE USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admin delete posts" ON public.content_posts;
CREATE POLICY "Admin delete posts" ON public.content_posts
  FOR DELETE USING (private.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS content_posts_updated_at ON public.content_posts;
CREATE TRIGGER content_posts_updated_at BEFORE UPDATE ON public.content_posts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ FAVORITOS DE CONTENIDO ============
CREATE TABLE IF NOT EXISTS public.content_favorites (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id UUID NOT NULL REFERENCES public.content_posts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, post_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_favorites TO authenticated;
GRANT ALL ON public.content_favorites TO service_role;
ALTER TABLE public.content_favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own favorites" ON public.content_favorites;
CREATE POLICY "Users manage own favorites" ON public.content_favorites
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============ MÉTODOS DE PAGO (solo metadatos de visualización) ============
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  brand TEXT NOT NULL,
  last4 TEXT NOT NULL,
  exp_month SMALLINT,
  exp_year SMALLINT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_methods TO authenticated;
GRANT ALL ON public.payment_methods TO service_role;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own payment methods" ON public.payment_methods;
CREATE POLICY "Users manage own payment methods" ON public.payment_methods
  FOR ALL USING (auth.uid() = user_id OR private.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = user_id);

-- =====================================================================
--  STORAGE: bucket de avatares + políticas
-- =====================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users view own avatar or admin views all" ON storage.objects;
CREATE POLICY "Users view own avatar or admin views all"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR private.has_role(auth.uid(), 'admin'::app_role)
    )
  );

DROP POLICY IF EXISTS "Users can upload their own avatar" ON storage.objects;
CREATE POLICY "Users can upload their own avatar"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can update their own avatar" ON storage.objects;
CREATE POLICY "Users can update their own avatar"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete their own avatar" ON storage.objects;
CREATE POLICY "Users can delete their own avatar"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- =====================================================================
--  CONTENIDO INICIAL DE BIENESTAR (opcional — se puede omitir)
-- =====================================================================
INSERT INTO public.content_posts (title, excerpt, body, media_url, category, tags, reading_time, published, published_at)
SELECT * FROM (VALUES
(
  'Respiración 4-7-8 para calmar la ansiedad',
  'Una técnica breve para recuperar la calma en momentos de tensión.',
  E'La respiración 4-7-8 ayuda a activar el sistema nervioso parasimpático.\n\n1. Inhala por la nariz contando hasta 4.\n2. Mantén el aire contando hasta 7.\n3. Exhala lentamente por la boca contando hasta 8.\n\nRepite el ciclo 4 veces. Practícalo dos veces al día y cuando sientas que la ansiedad sube.',
  NULL::text,
  'Ansiedad',
  ARRAY['ansiedad','respiración','calma'],
  '4 min',
  true,
  now() - interval '1 day'
),
(
  'Cómo poner límites sanos sin sentir culpa',
  'Aprende a comunicar tus necesidades cuidando tus vínculos.',
  E'Poner límites no es rechazar a los demás, es cuidarte.\n\n- Identifica qué situaciones te agotan.\n- Usa frases en primera persona: "yo necesito...".\n- Permítete decir "no" sin justificarte en exceso.\n\nLa culpa inicial es normal y disminuye con la práctica.',
  NULL,
  'Relaciones',
  ARRAY['límites','autocuidado','relaciones'],
  '6 min',
  true,
  now() - interval '3 day'
),
(
  'Higiene del sueño: descansa de verdad',
  'Hábitos sencillos para dormir mejor y despertar con energía.',
  E'Mejorar el sueño empieza por la rutina:\n\n- Acuéstate y levántate a la misma hora.\n- Evita pantallas una hora antes de dormir.\n- Mantén el dormitorio fresco y oscuro.\n- Reduce la cafeína después del mediodía.',
  NULL,
  'Bienestar',
  ARRAY['sueño','hábitos','descanso'],
  '5 min',
  true,
  now() - interval '5 day'
),
(
  'Meditación guiada de 5 minutos',
  'Un espacio breve para reconectar con tu respiración y el presente.',
  E'Encuentra un lugar tranquilo, siéntate cómodo y acompaña esta meditación guiada. Ideal para empezar o cerrar el día.',
  'https://www.youtube.com/watch?v=inpok4MKVLM',
  'Mindfulness',
  ARRAY['meditación','mindfulness','video'],
  '5 min',
  true,
  now() - interval '2 day'
)
) AS seed(title, excerpt, body, media_url, category, tags, reading_time, published, published_at)
WHERE NOT EXISTS (SELECT 1 FROM public.content_posts);

-- =====================================================================
--  FIN DEL BOOTSTRAP
-- =====================================================================