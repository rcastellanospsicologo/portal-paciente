import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Video,
  MapPin,
  MoonStar,
  Loader2,
  Clock,
  CheckCircle2,
  CalendarDays,
  BadgeDollarSign,
  CalendarCheck,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { PaymentSheet } from "@/components/PaymentSheet";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { googleCalendarUrl } from "@/lib/appointments";
import { useServerFn } from "@tanstack/react-start";
import { sendAppointmentEmail } from "@/lib/email/appointment-emails.functions";
import {
  type Modality,
  type BusyRange,
  type Slot,
  SESSION_DURATION_MIN,
  BUFFER_MIN,
  generateSlots,
  isOpen,
  startOfTodayCO,
  addDaysCO,
  weekdayShortCO,
  toCOParts,
  formatLongDateCO,
  formatInstantTimeCO,
} from "@/lib/schedule";

export const Route = createFileRoute("/_authenticated/agendar")({
  head: () => ({
    meta: [
      { title: "Agendar cita · Rúben Castellanos" },
      {
        name: "description",
        content:
          "Reserva tu sesión con el psicólogo Rúben Castellanos: elige modalidad, fecha y hora disponible.",
      },
    ],
  }),
  component: Agendar,
});

const SESSION_TYPES = [
  "Terapia individual",
  "Terapia de pareja",
  "Primera consulta",
  "Seguimiento",
];

function Agendar() {
  const { user, profile } = useAuth();
  const sendEmail = useServerFn(sendAppointmentEmail);
  const today = useMemo(() => startOfTodayCO(), []);
  const days = useMemo(
    () => Array.from({ length: 21 }, (_, i) => addDaysCO(today, i)),
    [today],
  );

  const [modality, setModality] = useState<Modality>("virtual");
  const [selectedDay, setSelectedDay] = useState<Date>(days[0]);
  const [sessionType, setSessionType] = useState(SESSION_TYPES[0]);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState<BusyRange[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [booked, setBooked] = useState<{
    session_type: string;
    starts_at: string;
    modality: Modality;
  } | null>(null);
  const [payOpen, setPayOpen] = useState(false);

  // Cargar citas existentes (para anti-solapamiento) del día seleccionado.
  useEffect(() => {
    const dayStart = selectedDay;
    const dayEnd = addDaysCO(selectedDay, 1);
    supabase
      .from("appointments")
      .select("starts_at, ends_at")
      .eq("status", "scheduled")
      .gte("starts_at", dayStart.toISOString())
      .lt("starts_at", dayEnd.toISOString())
      .then(({ data }) => {
        setBusy(
          (data ?? []).map((a) => ({
            start: new Date(a.starts_at),
            end: new Date(a.ends_at),
          })),
        );
      });
  }, [selectedDay]);

  // El selector reacciona de inmediato al cambiar modalidad o día.
  const slots = useMemo(
    () => generateSlots(modality, selectedDay, busy),
    [modality, selectedDay, busy],
  );

  const closed = !isOpen(modality, selectedDay);

  function changeModality(next: Modality) {
    setModality(next);
    setSlot(null);
  }

  function changeDay(d: Date) {
    setSelectedDay(d);
    setSlot(null);
  }

  async function handleSubmit() {
    if (!user) return;
    if (closed) {
      toast.error("Rubén no atiende ese día en esta modalidad.");
      return;
    }
    if (!slot) {
      toast.error("Selecciona una hora disponible.");
      return;
    }
    setSubmitting(true);
    // ends_at = inicio + duración + buffer (fin de bloqueo); duration_min = sesión real
    const { data: inserted, error } = await supabase
      .from("appointments")
      .insert({
        patient_id: user.id,
        modality,
        session_type: sessionType,
        starts_at: slot.start.toISOString(),
        ends_at: slot.blockingEnd.toISOString(),
        duration_min: SESSION_DURATION_MIN,
        status: "scheduled",
      })
      .select("id")
      .single();
    setSubmitting(false);
    if (error) {
      if (error.code === "23P01") {
        toast.error("Ese horario acaba de ocuparse. Elige otro, por favor.");
        setSlot(null);
        // refrescar disponibilidad
        setSelectedDay((d) => new Date(d));
        return;
      }
      toast.error("No se pudo agendar la cita.");
      return;
    }
    toast.success("¡Cita reservada! Apártala con tu pago.");
    // Correo de confirmación (o de cambio de horario si viene de una reprogramación).
    if (inserted?.id) {
      const rescheduleFrom =
        typeof window !== "undefined"
          ? sessionStorage.getItem("reschedule_from_starts")
          : null;
      sendEmail({
        data: {
          appointmentId: inserted.id,
          type: rescheduleFrom ? "reschedule" : "confirmation",
          previousStartsAt: rescheduleFrom ?? undefined,
        },
      }).catch(() => {});
      if (rescheduleFrom) sessionStorage.removeItem("reschedule_from_starts");
    }
    setBooked({
      session_type: sessionType,
      starts_at: slot.start.toISOString(),
      modality,
    });
    setSlot(null);
  }

  if (booked) {
    const bd = new Date(booked.starts_at);
    return (
      <MobileShell>
        <div className="space-y-6">
          <div className="flex flex-col items-center gap-4 rounded-[2rem] bg-card p-8 text-center shadow-card">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CheckCircle2 className="h-9 w-9" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-semibold text-foreground">
                ¡Cita reservada!
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Apártala con tu pago para confirmarla.
              </p>
            </div>
            <div className="w-full space-y-2 rounded-2xl bg-secondary/40 p-4 text-left">
              <p className="text-sm font-semibold text-foreground">
                {booked.session_type}
              </p>
              <p className="flex items-center gap-2 text-sm capitalize text-muted-foreground">
                <CalendarCheck className="h-4 w-4 shrink-0 text-primary" />
                {formatLongDateCO(bd)}
              </p>
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4 shrink-0 text-primary" />
                {formatInstantTimeCO(bd)} (Colombia, GMT-5)
              </p>
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                {booked.modality === "virtual" ? (
                  <Video className="h-4 w-4 shrink-0 text-primary" />
                ) : (
                  <MapPin className="h-4 w-4 shrink-0 text-primary" />
                )}
                {booked.modality === "virtual" ? "Virtual" : "Presencial"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPayOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-3.5 text-sm font-semibold text-accent-foreground shadow-card transition active:scale-[0.98]"
          >
            <BadgeDollarSign className="h-4 w-4" />
            Apartar cita (pago)
          </button>

          <a
            href={googleCalendarUrl(booked)}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card py-3.5 text-sm font-semibold text-foreground shadow-soft transition active:scale-[0.98]"
          >
            <CalendarDays className="h-4 w-4 text-primary" />
            Agregar al calendario
          </a>

          <Link
            to="/citas"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98]"
          >
            Ver mis citas
          </Link>
          <button
            type="button"
            onClick={() => setBooked(null)}
            className="w-full text-center text-sm font-medium text-muted-foreground"
          >
            Agendar otra cita
          </button>
        </div>

        <PaymentSheet
          open={payOpen}
          onOpenChange={setPayOpen}
          patientName={profile?.full_name || "Paciente"}
          sessionType={booked.session_type}
          startsAt={booked.starts_at}
        />
      </MobileShell>
    );
  }

  return (
    <MobileShell>
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold text-foreground">Agendar una cita</h1>
          <p className="text-sm text-muted-foreground">
            Elige modalidad, fecha y hora disponible.
          </p>
        </header>

        {/* Switch modalidad */}
        <div
          role="group"
          aria-label="Modalidad"
          className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card p-1 shadow-soft"
        >
          {(
            [
              { value: "virtual", label: "Virtual", icon: Video },
              { value: "presencial", label: "Presencial", icon: MapPin },
            ] as const
          ).map(({ value, label, icon: Icon }) => {
            const active = modality === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => changeModality(value)}
                className={
                  "flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition " +
                  (active
                    ? "bg-primary text-primary-foreground shadow-soft"
                    : "text-muted-foreground")
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Tipo de sesión */}
        <div>
          <label className="mb-2 block text-sm font-medium text-foreground">
            Tipo de sesión
          </label>
          <div className="flex flex-wrap gap-2">
            {SESSION_TYPES.map((t) => {
              const active = sessionType === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSessionType(t)}
                  className={
                    "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition " +
                    (active
                      ? "border-transparent bg-secondary text-secondary-foreground shadow-soft"
                      : "border-border bg-card text-muted-foreground")
                  }
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selector de día */}
        <div>
          <label className="mb-2 block text-sm font-medium text-foreground">
            Fecha
          </label>
          <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex gap-3">
              {days.map((d) => {
                const active = toCOParts(d).day === toCOParts(selectedDay).day &&
                  toCOParts(d).month === toCOParts(selectedDay).month;
                const open = isOpen(modality, d);
                return (
                  <button
                    key={d.toISOString()}
                    type="button"
                    disabled={!open}
                    onClick={() => changeDay(d)}
                    className={
                      "flex h-[4.5rem] w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-3xl border transition " +
                      (active
                        ? "border-transparent bg-primary text-primary-foreground shadow-card"
                        : open
                          ? "border-border bg-card text-foreground shadow-soft"
                          : "border-transparent bg-muted/50 text-muted-foreground/40")
                    }
                  >
                    <span className="text-[0.7rem] font-medium uppercase">
                      {weekdayShortCO(d)}
                    </span>
                    <span className="text-lg font-semibold">{toCOParts(d).day}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <p className="mt-2 text-xs capitalize text-muted-foreground">
            {formatLongDateCO(selectedDay)}
          </p>
        </div>

        {/* Horas disponibles */}
        <div>
          <label className="mb-2 block text-sm font-medium text-foreground">
            Hora disponible{" "}
            <span className="font-normal text-muted-foreground">
              (Colombia, GMT-5)
            </span>
          </label>
          {closed ? (
            <div className="flex flex-col items-center gap-3 rounded-[2rem] bg-muted/60 p-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-card text-muted-foreground shadow-soft">
                <MoonStar className="h-6 w-6" />
              </span>
              <p className="font-display text-xl text-foreground">Cerrado</p>
              <p className="text-sm text-muted-foreground">
                Rubén no atiende este día en modalidad {modality}.
              </p>
            </div>
          ) : slots.length === 0 ? (
            <div className="rounded-[2rem] bg-muted/60 p-8 text-center text-sm text-muted-foreground">
              No quedan horas disponibles para este día.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {slots.map((s) => {
                const active = slot?.minutes === s.minutes;
                return (
                  <button
                    key={s.minutes}
                    type="button"
                    onClick={() => setSlot(s)}
                    className={
                      "rounded-2xl border py-2.5 text-sm font-semibold transition " +
                      (active
                        ? "border-transparent bg-primary text-primary-foreground shadow-card"
                        : "border-border bg-card text-foreground shadow-soft")
                    }
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          Sesión de {SESSION_DURATION_MIN} min · {BUFFER_MIN} min de descanso entre citas
        </p>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || closed || !slot}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98] disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            "Confirmar reserva"
          )}
        </button>
      </div>
    </MobileShell>
  );
}
