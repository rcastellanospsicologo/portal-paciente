import { createFileRoute } from "@tanstack/react-router";
import { Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Video,
  MapPin,
  Clock,
  CheckCircle2,
  History,
  CalendarPlus,
  CalendarX,
  CalendarClock,
  BadgeDollarSign,
  CalendarDays,
  Loader2,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { MonthCalendar } from "@/components/MonthCalendar";
import { PaymentSheet } from "@/components/PaymentSheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { consultorio } from "@/lib/clinic";
import { useServerFn } from "@tanstack/react-start";
import { sendAppointmentEmail } from "@/lib/email/appointment-emails.functions";
import {
  type ApptRow,
  APPT_SELECT,
  cancelAppointment,
  googleCalendarUrl,
} from "@/lib/appointments";
import {
  coDayKey,
  startOfTodayCO,
  formatLongDateCO,
  formatInstantTimeCO,
} from "@/lib/schedule";

export const Route = createFileRoute("/_authenticated/citas")({
  head: () => ({
    meta: [
      { title: "Mis citas · Rúben Castellanos" },
      {
        name: "description",
        content:
          "Consulta tu calendario de citas, tu historial de sesiones y tus objetivos de terapia.",
      },
    ],
  }),
  component: Citas,
});

function Citas() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const sendEmail = useServerFn(sendAppointmentEmail);
  const [appts, setAppts] = useState<ApptRow[]>([]);
  const [month, setMonth] = useState<Date>(() => startOfTodayCO());
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [payFor, setPayFor] = useState<ApptRow | null>(null);
  const [confirm, setConfirm] = useState<{ appt: ApptRow; mode: "cancel" | "reschedule" } | null>(
    null,
  );
  const [working, setWorking] = useState(false);

  const load = useCallback(() => {
    if (!user) return;
    supabase
      .from("appointments")
      .select(APPT_SELECT)
      .eq("patient_id", user.id)
      .order("starts_at", { ascending: true })
      .then(({ data }) => setAppts((data ?? []) as ApptRow[]));
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleConfirm() {
    if (!confirm) return;
    setWorking(true);
    const appt = confirm.appt;
    const mode = confirm.mode;
    const ok = await cancelAppointment(confirm.appt.id);
    setWorking(false);
    if (!ok) {
      toast.error("No se pudo procesar. Intenta de nuevo.");
      return;
    }
    setConfirm(null);
    load();
    if (mode === "reschedule") {
      // Guarda el horario anterior para enviar el correo de "cambio de horario"
      // cuando el paciente elija su nuevo horario.
      if (typeof window !== "undefined") {
        sessionStorage.setItem("reschedule_from_starts", appt.starts_at);
      }
      toast.success("Cita liberada. Elige un nuevo horario.");
      navigate({ to: "/agendar" });
    } else {
      // Correo de cancelación.
      sendEmail({
        data: { appointmentId: appt.id, type: "cancellation" },
      }).catch(() => {});
      toast.success("Tu cita fue cancelada.");
    }
  }

  const now = Date.now();
  const markedKeys = useMemo(
    () =>
      new Set(
        appts
          .filter((a) => a.status === "scheduled")
          .map((a) => coDayKey(new Date(a.starts_at))),
      ),
    [appts],
  );
  const todayKey = coDayKey(startOfTodayCO());

  const upcoming = appts.filter(
    (a) => a.status === "scheduled" && new Date(a.starts_at).getTime() >= now,
  );
  const past = appts
    .filter(
      (a) => a.status !== "scheduled" || new Date(a.starts_at).getTime() < now,
    )
    .reverse();

  const daySelection = selectedKey
    ? upcoming.filter((a) => coDayKey(new Date(a.starts_at)) === selectedKey)
    : [];

  return (
    <MobileShell>
      <div className="space-y-7">
        <header>
          <h1 className="text-2xl font-semibold text-foreground">Mis citas</h1>
          <p className="text-sm text-muted-foreground">
            Tu calendario, historial y objetivos.
          </p>
        </header>

        <MonthCalendar
          month={month}
          onMonthChange={setMonth}
          selectedKey={selectedKey}
          markedKeys={markedKeys}
          todayKey={todayKey}
          onSelectDay={(_, key) =>
            setSelectedKey((prev) => (prev === key ? null : key))
          }
        />

        {selectedKey && (
          <section className="space-y-3">
            {daySelection.length === 0 ? (
              <p className="rounded-2xl bg-muted/60 p-4 text-center text-sm text-muted-foreground">
                No tienes citas ese día.
              </p>
            ) : (
              daySelection.map((a) => (
                <ApptCard
                  key={a.id}
                  appt={a}
                  onPay={() => setPayFor(a)}
                  onCancel={() => setConfirm({ appt: a, mode: "cancel" })}
                  onReschedule={() => setConfirm({ appt: a, mode: "reschedule" })}
                />
              ))
            )}
          </section>
        )}

        <section>
          <h2 className="mb-3 text-base font-semibold text-foreground">
            Próximas citas
          </h2>
          {upcoming.length === 0 ? (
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
            <div className="space-y-3">
              {upcoming.map((a) => (
                <ApptCard
                  key={a.id}
                  appt={a}
                  onPay={() => setPayFor(a)}
                  onCancel={() => setConfirm({ appt: a, mode: "cancel" })}
                  onReschedule={() => setConfirm({ appt: a, mode: "reschedule" })}
                />
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
            <History className="h-4 w-4 text-muted-foreground" />
            Historial de citas
          </h2>
          {past.length === 0 ? (
            <p className="rounded-2xl bg-muted/60 p-4 text-center text-sm text-muted-foreground">
              Aún no tienes citas pasadas.
            </p>
          ) : (
            <ol className="space-y-2">
              {past.map((a) => {
                const d = new Date(a.starts_at);
                const cancelled = a.status === "cancelled";
                return (
                  <li
                    key={a.id}
                    className="flex items-center gap-3 rounded-2xl bg-card p-3.5 shadow-soft"
                  >
                    <span
                      className={
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full " +
                        (cancelled
                          ? "bg-muted text-muted-foreground"
                          : "bg-secondary/60 text-secondary-foreground")
                      }
                    >
                      {cancelled ? (
                        <CalendarX className="h-4 w-4" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {a.session_type}
                      </p>
                      <p className="truncate text-xs capitalize text-muted-foreground">
                        {formatLongDateCO(d)} · {formatInstantTimeCO(d)}
                      </p>
                    </div>
                    {cancelled && (
                      <span className="shrink-0 text-[0.65rem] font-semibold uppercase text-muted-foreground">
                        Cancelada
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      {payFor && (
        <PaymentSheet
          open={!!payFor}
          onOpenChange={(o) => !o && setPayFor(null)}
          patientName={profile?.full_name || "Paciente"}
          sessionType={payFor.session_type}
          startsAt={payFor.starts_at}
        />
      )}

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent className="rounded-[2rem]">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.mode === "reschedule" ? "Reprogramar cita" : "Cancelar cita"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.mode === "reschedule"
                ? "Se liberará este horario y podrás elegir uno nuevo. ¿Continuar?"
                : "Esta acción liberará tu horario. Si ya pagaste, escríbele a Rubén por WhatsApp."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Volver</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleConfirm();
              }}
              disabled={working}
            >
              {working ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : confirm?.mode === "reschedule" ? (
                "Sí, reprogramar"
              ) : (
                "Sí, cancelar"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MobileShell>
  );
}

function ApptCard({
  appt,
  onPay,
  onCancel,
  onReschedule,
}: {
  appt: ApptRow;
  onPay: () => void;
  onCancel: () => void;
  onReschedule: () => void;
}) {
  const d = new Date(appt.starts_at);
  const isVirtual = appt.modality === "virtual";
  const paid = appt.payment_status === "confirmado";
  return (
    <div className="space-y-3 rounded-[2rem] bg-card p-5 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{appt.session_type}</p>
          <p className="mt-0.5 font-display text-base font-semibold capitalize text-foreground">
            {formatLongDateCO(d)}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary/60 px-3 py-1 text-xs font-semibold text-secondary-foreground">
          <Clock className="h-3 w-3" />
          {formatInstantTimeCO(d)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[0.7rem] font-medium text-muted-foreground">
          {isVirtual ? (
            <Video className="h-3 w-3" />
          ) : (
            <MapPin className="h-3 w-3" />
          )}
          {isVirtual ? "Virtual" : "Presencial"}
        </span>
        <span
          className={
            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.7rem] font-semibold " +
            (paid
              ? "bg-primary/10 text-primary"
              : "bg-accent/40 text-accent-foreground")
          }
        >
          {paid ? (
            <CheckCircle2 className="h-3 w-3" />
          ) : (
            <BadgeDollarSign className="h-3 w-3" />
          )}
          {paid ? "Pago confirmado" : "Pago pendiente"}
        </span>
      </div>

      {!paid && (
        <button
          type="button"
          onClick={onPay}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-2.5 text-sm font-semibold text-accent-foreground shadow-soft transition active:scale-[0.98]"
        >
          <BadgeDollarSign className="h-4 w-4" />
          Apartar cita (pago)
        </button>
      )}

      <a
        href={isVirtual ? consultorio.meetUrl : consultorio.mapsUrl}
        target="_blank"
        rel="noreferrer"
        className="flex items-center justify-center gap-2 rounded-2xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition active:scale-[0.98]"
      >
        {isVirtual ? (
          <Video className="h-4 w-4" />
        ) : (
          <MapPin className="h-4 w-4" />
        )}
        {isVirtual ? "Conectarse a la sesión" : "Ver ubicación"}
      </a>

      <a
        href={googleCalendarUrl(appt)}
        target="_blank"
        rel="noreferrer"
        className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card py-2.5 text-sm font-semibold text-foreground transition active:scale-[0.98]"
      >
        <CalendarDays className="h-4 w-4 text-primary" />
        Agregar al calendario
      </a>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onReschedule}
          className="flex items-center justify-center gap-2 rounded-2xl bg-muted py-2.5 text-sm font-semibold text-foreground transition active:scale-[0.98]"
        >
          <CalendarClock className="h-4 w-4" />
          Reprogramar
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center justify-center gap-2 rounded-2xl bg-muted py-2.5 text-sm font-semibold text-destructive transition active:scale-[0.98]"
        >
          <CalendarX className="h-4 w-4" />
          Cancelar
        </button>
      </div>
    </div>
  );
}