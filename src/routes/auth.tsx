import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  Mail,
  Lock,
  User as UserIcon,
  Phone,
  Calendar,
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import logo from "@/assets/logo.png";
import { Toaster } from "@/components/ui/sonner";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Acceso · Rúben Castellanos" },
      {
        name: "description",
        content:
          "Inicia sesión o crea tu cuenta para agendar y acompañar tu proceso terapéutico con Rúben Castellanos.",
      },
    ],
  }),
  component: AuthPage,
});

const inputClass =
  "w-full rounded-2xl border border-input bg-card py-3.5 pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground/70 shadow-soft outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30";

const credsSchema = z.object({
  email: z.string().trim().email("Correo no válido").max(120),
  password: z.string().min(8, "Mínimo 8 caracteres").max(72),
});

const detailsSchema = z.object({
  full_name: z.string().trim().min(2, "Escribe tu nombre completo").max(80),
  phone: z
    .string()
    .trim()
    .min(7, "Teléfono no válido")
    .max(20)
    .regex(/^[+\d\s()-]+$/, "Teléfono no válido"),
  birth_date: z.string().min(1, "Selecciona tu fecha de nacimiento"),
});

type Mode = "login" | "register";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [acceptTele, setAcceptTele] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/" });
    });
  }, [navigate]);

  async function oauth(provider: "google" | "apple") {
    setBusy(true);
    try {
      if (provider === "google") {
        // Flujo estándar de Supabase Auth (sin broker de Lovable) para
        // funcionar en dominios propios como agenda.rubencastellanos.co.
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: window.location.origin,
            queryParams: { prompt: "select_account" },
          },
        });
        if (error) {
          toast.error("No se pudo iniciar con Google");
          setBusy(false);
        }
        // El navegador redirige a Google; no navegamos manualmente.
        return;
      }
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        toast.error("No se pudo iniciar con " + provider);
        setBusy(false);
        return;
      }
      if (result.redirected) return;
      navigate({ to: "/" });
    } catch {
      toast.error("Error de autenticación");
      setBusy(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const parsed = credsSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    setBusy(false);
    if (error) {
      toast.error("Credenciales incorrectas");
      return;
    }
    navigate({ to: "/" });
  }

  async function handleStep1(e: React.FormEvent) {
    e.preventDefault();
    const parsed = credsSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: { emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (error) {
      toast.error(
        error.message.includes("registered")
          ? "Este correo ya tiene cuenta. Inicia sesión."
          : error.message,
      );
      return;
    }
    setStep(2);
  }

  function handleStep2(e: React.FormEvent) {
    e.preventDefault();
    const parsed = detailsSchema.safeParse({
      full_name: fullName,
      phone,
      birth_date: birthDate,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setStep(3);
  }

  async function handleStep3(e: React.FormEvent) {
    e.preventDefault();
    if (!acceptTerms || !acceptPrivacy || !acceptTele) {
      toast.error("Debes aceptar los tres documentos para continuar.");
      return;
    }
    setBusy(true);
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) {
      setBusy(false);
      toast.error("Sesión expirada, intenta de nuevo.");
      setStep(1);
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        phone,
        birth_date: birthDate,
        onboarding_complete: true,
      })
      .eq("id", uid);
    setBusy(false);
    if (error) {
      toast.error("No se pudo guardar tu perfil.");
      return;
    }
    toast.success("¡Bienvenido/a! Tu cuenta está lista.");
    navigate({ to: "/" });
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-6 pb-10 pt-[max(2rem,env(safe-area-inset-top))]">
        <div className="flex flex-1 flex-col justify-center">
          <div className="mb-8 flex flex-col items-center text-center">
            <img src={logo} alt="Rúben Dario Castellanos" className="h-12 w-auto" />
            <p className="mt-3 font-display text-lg italic text-muted-foreground">
              {mode === "login"
                ? "Bienvenido/a de nuevo"
                : "Comienza tu proceso"}
            </p>
          </div>

          {mode === "register" && (
            <Stepper step={step} />
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <Field
                icon={<Mail className="h-4 w-4" />}
                type="email"
                placeholder="Correo electrónico"
                value={email}
                onChange={setEmail}
                autoComplete="email"
              />
              <Field
                icon={<Lock className="h-4 w-4" />}
                type="password"
                placeholder="Contraseña"
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
              />
              <PrimaryButton busy={busy}>Iniciar sesión</PrimaryButton>
              <OAuthButtons onClick={oauth} busy={busy} />
              <p className="pt-2 text-center text-sm text-muted-foreground">
                ¿No tienes cuenta?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setStep(1);
                  }}
                  className="font-semibold text-primary"
                >
                  Regístrate
                </button>
              </p>
            </form>
          )}

          {mode === "register" && step === 1 && (
            <form onSubmit={handleStep1} className="space-y-4">
              <Field
                icon={<Mail className="h-4 w-4" />}
                type="email"
                placeholder="Correo electrónico"
                value={email}
                onChange={setEmail}
                autoComplete="email"
              />
              <Field
                icon={<Lock className="h-4 w-4" />}
                type="password"
                placeholder="Contraseña (mín. 8 caracteres)"
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
              />
              <PrimaryButton busy={busy}>
                Continuar <ArrowRight className="h-4 w-4" />
              </PrimaryButton>
              <OAuthButtons onClick={oauth} busy={busy} />
              <p className="pt-2 text-center text-sm text-muted-foreground">
                ¿Ya tienes cuenta?{" "}
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-semibold text-primary"
                >
                  Inicia sesión
                </button>
              </p>
            </form>
          )}

          {mode === "register" && step === 2 && (
            <form onSubmit={handleStep2} className="space-y-4">
              <Field
                icon={<UserIcon className="h-4 w-4" />}
                type="text"
                placeholder="Nombre completo"
                value={fullName}
                onChange={setFullName}
                autoComplete="name"
              />
              <Field
                icon={<Phone className="h-4 w-4" />}
                type="tel"
                placeholder="Teléfono (WhatsApp)"
                value={phone}
                onChange={setPhone}
                autoComplete="tel"
              />
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Fecha de nacimiento
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <SecondaryButton onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4" /> Atrás
                </SecondaryButton>
                <PrimaryButton busy={false}>
                  Continuar <ArrowRight className="h-4 w-4" />
                </PrimaryButton>
              </div>
            </form>
          )}

          {mode === "register" && step === 3 && (
            <form onSubmit={handleStep3} className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Para finalizar, lee y acepta los siguientes documentos:
              </p>
              <ConsentRow
                checked={acceptTerms}
                onChange={setAcceptTerms}
                title="Términos y Condiciones"
                desc="He leído y acepto los términos de uso del servicio."
              />
              <ConsentRow
                checked={acceptPrivacy}
                onChange={setAcceptPrivacy}
                title="Aviso de Privacidad"
                desc="Autorizo el tratamiento de mis datos personales y clínicos."
              />
              <ConsentRow
                checked={acceptTele}
                onChange={setAcceptTele}
                title="Consentimiento de Teleconsulta"
                desc="Comprendo y acepto las condiciones de la atención virtual."
              />
              <div className="flex gap-3 pt-1">
                <SecondaryButton onClick={() => setStep(2)}>
                  <ArrowLeft className="h-4 w-4" /> Atrás
                </SecondaryButton>
                <PrimaryButton busy={busy}>
                  <Check className="h-4 w-4" /> Crear cuenta
                </PrimaryButton>
              </div>
            </form>
          )}
        </div>
      </div>
      <Toaster position="top-center" />
    </div>
  );
}

function Stepper({ step }: { step: number }) {
  return (
    <div className="mb-7 flex items-center justify-center gap-2">
      {[1, 2, 3].map((n) => (
        <div
          key={n}
          className={
            "h-1.5 rounded-full transition-all " +
            (n === step
              ? "w-8 bg-primary"
              : n < step
                ? "w-8 bg-primary/40"
                : "w-4 bg-border")
          }
        />
      ))}
    </div>
  );
}

function Field({
  icon,
  type,
  placeholder,
  value,
  onChange,
  autoComplete,
}: {
  icon: React.ReactNode;
  type: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">
        {icon}
      </span>
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        className={inputClass}
      />
    </div>
  );
}

function PrimaryButton({
  children,
  busy,
}: {
  children: React.ReactNode;
  busy: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="flex w-full flex-1 items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98] disabled:opacity-60"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : children}
    </button>
  );
}

function SecondaryButton({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center justify-center gap-1.5 rounded-2xl border border-border bg-card px-5 py-3.5 text-sm font-semibold text-foreground shadow-soft transition active:scale-[0.98]"
    >
      {children}
    </button>
  );
}

function OAuthButtons({
  onClick,
  busy,
}: {
  onClick: (p: "google" | "apple") => void;
  busy: boolean;
}) {
  return (
    <>
      <div className="flex items-center gap-3 py-1">
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">o continúa con</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="flex gap-3">
        <button
  type="button"
  disabled={busy}
  onClick={() => {
    console.log("Google button clicked");
    onClick("google");
  }}
  className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-border bg-card py-3 text-sm font-semibold text-foreground shadow-soft transition active:scale-[0.98] disabled:opacity-60"
>
  <GoogleIcon /> Google
</button>
        
        <button
          type="button"
          disabled={busy}
          onClick={() => onClick("apple")}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-border bg-card py-3 text-sm font-semibold text-foreground shadow-soft transition active:scale-[0.98] disabled:opacity-60"
        >
          <AppleIcon /> Apple
        </button>
      </div>
    </>
  );
}

function ConsentRow({
  checked,
  onChange,
  title,
  desc,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-start gap-3 rounded-2xl border border-border bg-card p-4 text-left shadow-soft transition active:scale-[0.99]"
    >
      <span
        className={
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition " +
          (checked
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-background")
        }
      >
        {checked && <Check className="h-3.5 w-3.5" />}
      </span>
      <span>
        <span className="block text-sm font-semibold text-foreground">{title}</span>
        <span className="block text-xs text-muted-foreground">{desc}</span>
      </span>
    </button>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.36 12.78c-.02-2.02 1.65-2.99 1.72-3.04-.94-1.37-2.4-1.56-2.92-1.58-1.24-.13-2.42.73-3.05.73-.63 0-1.6-.71-2.63-.69-1.35.02-2.6.79-3.29 2-1.4 2.43-.36 6.02 1 7.99.67.96 1.46 2.04 2.5 2 1-.04 1.38-.65 2.59-.65 1.21 0 1.55.65 2.61.63 1.08-.02 1.76-.98 2.42-1.95.76-1.12 1.07-2.2 1.09-2.26-.02-.01-2.09-.8-2.11-3.18zM14.4 6.84c.55-.67.92-1.6.82-2.53-.79.03-1.75.53-2.32 1.2-.51.59-.96 1.53-.84 2.43.88.07 1.78-.45 2.34-1.1z" />
    </svg>
  );
}
