import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarPlus,
  MapPin,
  Video,
  MessageCircle,
  Clock,
  ArrowRight,
  BookOpen,
  Sparkles,
  BadgeDollarSign,
  CheckCircle2,
} from "lucide-react";
import ruben from "@/assets/ruben.jpg";
import { MobileShell } from "@/components/MobileShell";
import { PaymentSheet } from "@/components/PaymentSheet";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { consultorio, whatsappUrl, psychologist } from "@/lib/clinic";
import { formatLongDateCO, formatInstantTimeCO } from "@/lib/schedule";
import { type ContentPost, tintForIndex, youTubeThumb } from "@/lib/content";
import { signedAvatarUrl } from "@/lib/avatar";

interface NextAppt {
  id: string;
  starts_at: string;
  modality: "virtual" | "presencial";
  session_type: string;
  payment_status: "pendiente" | "confirmado";
}

export function PatientHome() {
  const { user, profile } = useAuth();
  const [appt, setAppt] = useState<NextAppt | null>(null);
  const [posts, setPosts] = useState<ContentPost[]>([]);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [payOpen, setPayOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("appointments")
      .select("id, starts_at, modality, session_type, payment_status")
      .eq("patient_id", user.id)
      .eq("status", "scheduled")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setAppt((data as NextAppt) ?? null));

    supabase
      .from("content_posts")
      .select("id, title, excerpt, body, media_url, category, tags, reading_time, published_at")
      .eq("published", true)
      .order("published_at", { ascending: false })
      .limit(3)
      .then(({ data }) => setPosts((data ?? []) as ContentPost[]));
  }, [user]);

  useEffect(() => {
    signedAvatarUrl(profile?.avatar_url).then(setAvatar);
  }, [profile?.avatar_url]);

  const apptDate = appt ? new Date(appt.starts_at) : null;
  const isVirtual = appt?.modality === "virtual";
  const firstName = (profile?.full_name ?? "").split(" ")[0] || "Hola";

  return (
    <MobileShell>
      <div className="space-y-7">
        <section className="flex items-center gap-3">
          {avatar ? (
            <img
              src={avatar}
              alt="Tu foto de perfil"
              className="h-12 w-12 rounded-full object-cover shadow-soft ring-2 ring-background"
            />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary/60 text-base font-semibold text-secondary-foreground shadow-soft">
              {firstName.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Bienvenido
            </p>
            <p className="truncate text-lg font-semibold text-foreground">
              {profile?.full_name || "Paciente"}
            </p>
          </div>
        </section>

        <section className="overflow-hidden rounded-[2rem] bg-card p-6 shadow-card">
          <div className="flex items-center gap-4">
            <img
              src={ruben}
              alt="Rúben Castellanos, psicólogo clínico"
              width={1024}
              height={1024}
              className="h-16 w-16 rounded-full object-cover object-top shadow-soft ring-2 ring-background"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Te acompaña
              </p>
              <h1 className="truncate text-xl font-semibold leading-tight text-foreground">
                Rúben Castellanos
              </h1>
              <p className="text-sm text-muted-foreground">
                {psychologist.title}
              </p>
            </div>
          </div>
          <Link
            to="/agendar"
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98]"
          >
            <CalendarPlus className="h-4 w-4" />
            Agendar una cita
          </Link>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-foreground">
            Mi próxima cita
          </h2>
          {!appt || !apptDate ? (
            <div className="rounded-[2rem] bg-card p-6 text-center shadow-soft">
              <p className="text-sm text-muted-foreground">
                No tienes citas próximas.
              </p>
              <Link
                to="/agendar"
                className="mt-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98]"
              >
                <CalendarPlus className="h-4 w-4" />
                Agendar ahora
              </Link>
            </div>
          ) : (
          <div className="space-y-4 rounded-[2rem] bg-primary p-6 text-primary-foreground shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-primary-foreground/70">
                  {appt.session_type}
                </p>
                <p className="mt-1 font-display text-lg font-semibold capitalize">
                  {formatLongDateCO(apptDate)}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-accent-foreground">
                <Clock className="h-3.5 w-3.5" />
                {formatInstantTimeCO(apptDate)}
              </span>
            </div>

            {appt.payment_status === "pendiente" ? (
              <button
                type="button"
                onClick={() => setPayOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-3 text-sm font-semibold text-accent-foreground shadow-soft transition active:scale-[0.98]"
              >
                <BadgeDollarSign className="h-4 w-4" />
                Apartar cita (pago)
              </button>
            ) : (
              <p className="flex items-center justify-center gap-1.5 rounded-2xl bg-card/10 py-2.5 text-xs font-medium text-primary-foreground/90 ring-1 ring-primary-foreground/15">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Pago confirmado
              </p>
            )}

            {isVirtual ? (
              <a
                href={consultorio.meetUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-2xl bg-card/10 p-4 ring-1 ring-primary-foreground/15 transition active:scale-[0.99]"
              >
                <Video className="h-5 w-5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">Sesión online</p>
                  <p className="text-xs text-primary-foreground/70">
                    Conectarse por Google Meet
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 opacity-70" />
              </a>
            ) : (
              <a
                href={consultorio.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="block overflow-hidden rounded-2xl ring-1 ring-primary-foreground/15 transition active:scale-[0.99]"
              >
                <div
                  className="relative h-28 w-full"
                  style={{
                    backgroundColor: "oklch(0.9 0.02 200)",
                    backgroundImage:
                      "linear-gradient(oklch(0.86 0.02 220 / 0.6) 1px, transparent 1px), linear-gradient(90deg, oklch(0.86 0.02 220 / 0.6) 1px, transparent 1px)",
                    backgroundSize: "26px 26px",
                  }}
                >
                  <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-full items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card ring-2 ring-card">
                    <MapPin className="h-4 w-4" />
                  </span>
                </div>
                <div className="flex items-center gap-3 bg-card/10 p-3.5">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <p className="min-w-0 flex-1 truncate text-xs text-primary-foreground/85">
                    {consultorio.address}
                  </p>
                  <ArrowRight className="h-4 w-4 opacity-70" />
                </div>
              </a>
            )}

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-card py-3 text-sm font-semibold text-foreground transition active:scale-[0.98]"
            >
              <MessageCircle className="h-4 w-4" />
              Contactar para cancelar
            </a>
          </div>
          )}
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <BookOpen className="h-4 w-4 text-muted-foreground" />
              Consejos de bienestar
            </h2>
            <Link
              to="/bienestar"
              className="flex items-center gap-1 text-[0.75rem] font-semibold text-primary"
            >
              Ver todo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="space-y-4">
            {posts.map((post, i) => {
              const thumb = post.media_url ? youTubeThumb(post.media_url) : null;
              return (
                <Link
                  key={post.id}
                  to="/bienestar"
                  className="block overflow-hidden rounded-3xl bg-card shadow-soft"
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={post.title}
                      className="h-24 w-full object-cover"
                    />
                  ) : (
                    <div className={"flex h-24 items-end p-4 " + tintForIndex(i)}>
                      {post.category && (
                        <span className="rounded-full bg-card/70 px-3 py-1 text-[0.7rem] font-semibold">
                          {post.category}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="p-4">
                    <h3 className="text-sm font-semibold leading-snug text-foreground">
                      {post.title}
                    </h3>
                    {post.excerpt && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {post.excerpt}
                      </p>
                    )}
                    {post.reading_time && (
                      <p className="mt-3 flex items-center gap-1.5 text-[0.7rem] font-medium text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {post.reading_time}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
          <Link
            to="/bienestar"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card py-3 text-sm font-semibold text-foreground shadow-soft transition active:scale-[0.98]"
          >
            <Sparkles className="h-4 w-4 text-primary" />
            Registrar mi estado de ánimo
          </Link>
        </section>
      </div>

      {appt && apptDate && (
        <PaymentSheet
          open={payOpen}
          onOpenChange={setPayOpen}
          patientName={profile?.full_name || "Paciente"}
          sessionType={appt.session_type}
          startsAt={appt.starts_at}
        />
      )}
    </MobileShell>
  );
}