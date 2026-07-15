import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  User as UserIcon,
  Phone,
  Calendar,
  Mail,
  HeartPulse,
  Bell,
  Loader2,
  LogOut,
  Camera,
  CalendarCheck,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { uploadAvatar, signedAvatarUrl } from "@/lib/avatar";

export const Route = createFileRoute("/_authenticated/perfil")({
  head: () => ({
    meta: [
      { title: "Mi perfil · Rúben Castellanos" },
      {
        name: "description",
        content:
          "Gestiona tus datos personales, contacto de emergencia y preferencias de notificación.",
      },
    ],
  }),
  component: Perfil,
});

const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Escribe tu nombre completo").max(80),
  phone: z
    .string()
    .trim()
    .min(7, "Teléfono no válido")
    .max(20)
    .regex(/^[+\d\s()-]+$/, "Teléfono no válido"),
  birth_date: z.string().min(1, "Selecciona tu fecha de nacimiento"),
  emergency_contact_name: z.string().trim().max(80).optional().or(z.literal("")),
  emergency_contact_relation: z.string().trim().max(40).optional().or(z.literal("")),
  emergency_contact_phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[+\d\s()-]*$/, "Teléfono no válido")
    .optional()
    .or(z.literal("")),
});

const fieldClass =
  "w-full rounded-2xl border border-input bg-card py-3.5 pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground/70 shadow-soft outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30";

function Perfil() {
  const { user, profile, role, refresh, signOut } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [ecName, setEcName] = useState("");
  const [ecRelation, setEcRelation] = useState("");
  const [ecPhone, setEcPhone] = useState("");
  const [notifyWhatsapp, setNotifyWhatsapp] = useState(true);
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifyPush, setNotifyPush] = useState(false);
  const [saving, setSaving] = useState(false);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sessionCount, setSessionCount] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setPhone(profile.phone ?? "");
    setBirthDate(profile.birth_date ?? "");
    setEcName(profile.emergency_contact_name ?? "");
    setEcRelation(profile.emergency_contact_relation ?? "");
    setEcPhone(profile.emergency_contact_phone ?? "");
    setNotifyWhatsapp(profile.notify_whatsapp);
    setNotifyEmail(profile.notify_email);
    setNotifyPush(profile.notify_push);
  }, [profile]);

  useEffect(() => {
    signedAvatarUrl(profile?.avatar_url).then(setAvatar);
  }, [profile?.avatar_url]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("patient_id", user.id)
      .then(({ count }) => setSessionCount(count ?? 0));
  }, [user]);

  async function handleAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("La imagen no debe superar 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const path = await uploadAvatar(user.id, file);
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: path })
        .eq("id", user.id);
      if (error) throw error;
      await refresh();
      setAvatar(await signedAvatarUrl(path));
      toast.success("Foto de perfil actualizada.");
    } catch {
      toast.error("No se pudo subir la foto.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const parsed = profileSchema.safeParse({
      full_name: fullName,
      phone,
      birth_date: birthDate,
      emergency_contact_name: ecName,
      emergency_contact_relation: ecRelation,
      emergency_contact_phone: ecPhone,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: parsed.data.full_name,
        phone: parsed.data.phone,
        birth_date: parsed.data.birth_date,
        emergency_contact_name: ecName.trim() || null,
        emergency_contact_relation: ecRelation.trim() || null,
        emergency_contact_phone: ecPhone.trim() || null,
        notify_whatsapp: notifyWhatsapp,
        notify_email: notifyEmail,
        notify_push: notifyPush,
      })
      .eq("id", user.id);
    setSaving(false);
    if (error) {
      toast.error("No se pudo guardar tu perfil.");
      return;
    }
    await refresh();
    toast.success("Perfil actualizado.");
  }

  async function handleSignOut() {
    await signOut();
    navigate({ to: "/auth" });
  }

  return (
    <MobileShell>
      <form onSubmit={handleSave} className="space-y-7">
        <header>
          <h1 className="text-2xl font-semibold text-foreground">Mi perfil</h1>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Mail className="h-3.5 w-3.5" />
            {user?.email}
          </p>
        </header>

        <section className="flex items-center gap-4 rounded-[2rem] bg-card p-6 shadow-card">
          <div className="relative">
            {avatar ? (
              <img
                src={avatar}
                alt="Tu foto de perfil"
                className="h-20 w-20 rounded-full object-cover shadow-soft ring-2 ring-background"
              />
            ) : (
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary/60 text-2xl font-semibold text-secondary-foreground shadow-soft">
                {(fullName || "?").charAt(0).toUpperCase()}
              </span>
            )}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              aria-label="Cambiar foto de perfil"
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card transition active:scale-90"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleAvatar}
              className="hidden"
            />
          </div>
          {role !== "admin" && (
            <div className="flex-1">
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <CalendarCheck className="h-3.5 w-3.5" />
                Sesiones agendadas
              </p>
              <p className="font-display text-3xl font-semibold text-foreground">
                {sessionCount ?? "—"}
              </p>
              <p className="text-xs text-muted-foreground">hasta la fecha</p>
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-[2rem] bg-card p-6 shadow-card">
          <h2 className="text-base font-semibold text-foreground">
            Datos personales
          </h2>
          <Field icon={<UserIcon className="h-4 w-4" />}>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nombre completo"
              autoComplete="name"
              className={fieldClass}
            />
          </Field>
          <Field icon={<Phone className="h-4 w-4" />}>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Teléfono (WhatsApp)"
              autoComplete="tel"
              className={fieldClass}
            />
          </Field>
          <Field icon={<Calendar className="h-4 w-4" />}>
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className={fieldClass}
            />
          </Field>
        </section>

        {role !== "admin" && (
          <section className="space-y-4 rounded-[2rem] bg-card p-6 shadow-card">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <HeartPulse className="h-4 w-4 text-primary" />
              Contacto de emergencia
            </h2>
            <p className="-mt-2 text-xs text-muted-foreground">
              Opcional. Solo se usará en caso de necesidad.
            </p>
            <Field icon={<UserIcon className="h-4 w-4" />}>
              <input
                type="text"
                value={ecName}
                onChange={(e) => setEcName(e.target.value)}
                placeholder="Nombre del contacto"
                className={fieldClass}
              />
            </Field>
            <Field icon={<HeartPulse className="h-4 w-4" />}>
              <input
                type="text"
                value={ecRelation}
                onChange={(e) => setEcRelation(e.target.value)}
                placeholder="Parentesco (madre, pareja…)"
                className={fieldClass}
              />
            </Field>
            <Field icon={<Phone className="h-4 w-4" />}>
              <input
                type="tel"
                value={ecPhone}
                onChange={(e) => setEcPhone(e.target.value)}
                placeholder="Teléfono del contacto"
                className={fieldClass}
              />
            </Field>
          </section>
        )}

        <section className="space-y-1 rounded-[2rem] bg-card p-6 shadow-card">
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
            <Bell className="h-4 w-4 text-primary" />
            Notificaciones
          </h2>
          <Toggle
            label="Recordatorios por WhatsApp"
            checked={notifyWhatsapp}
            onChange={setNotifyWhatsapp}
          />
          <Toggle
            label="Avisos por correo"
            checked={notifyEmail}
            onChange={setNotifyEmail}
          />
          <Toggle
            label="Notificaciones push"
            checked={notifyPush}
            onChange={setNotifyPush}
          />
        </section>

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98] disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Guardar cambios
        </button>

        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card py-3 text-sm font-semibold text-muted-foreground shadow-soft transition active:scale-[0.98]"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </form>
    </MobileShell>
  );
}

function Field({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">
        {icon}
      </span>
      {children}
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between py-2.5 text-left"
    >
      <span className="text-sm text-foreground">{label}</span>
      <span
        className={
          "relative h-6 w-11 shrink-0 rounded-full transition " +
          (checked ? "bg-primary" : "bg-muted")
        }
      >
        <span
          className={
            "absolute top-0.5 h-5 w-5 rounded-full bg-card shadow-soft transition " +
            (checked ? "left-[1.375rem]" : "left-0.5")
          }
        />
      </span>
    </button>
  );
}