import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Clock, CalendarCheck, DoorOpen, Video, MapPin, Users } from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { psychologist } from "@/lib/clinic";
import {
  type ApptWithPatient,
  loadAdminAppointments,
} from "@/lib/appointments";
import {
  coDayKey,
  startOfTodayCO,
  formatInstantTimeCO,
} from "@/lib/schedule";

export function AdminDashboard() {
  const [appts, setAppts] = useState<ApptWithPatient[]>([]);

  useEffect(() => {
    loadAdminAppointments().then(setAppts);
  }, []);

  const todayKey = coDayKey(startOfTodayCO());
  const now = Date.now();
  const today = appts
    .filter(
      (a) =>
        a.status === "scheduled" &&
        coDayKey(new Date(a.starts_at)) === todayKey,
    )
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const next = today.find((a) => new Date(a.starts_at).getTime() >= now) ?? today[0];
  const pendingPay = appts.filter(
    (a) => a.status === "scheduled" && a.payment_status === "pendiente",
  ).length;

  return (
    <MobileShell>
      <div className="space-y-6">
        <div>
          <p className="text-sm text-muted-foreground">Hola de nuevo,</p>
          <h1 className="text-2xl font-semibold leading-tight text-foreground">
            {psychologist.name}
          </h1>
          <p className="font-display text-base italic text-muted-foreground">
            {psychologist.greeting}.
          </p>
        </div>

        <section className="grid grid-cols-2 gap-4">
          <div className="rounded-3xl bg-gradient-blush p-5 shadow-soft">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-card/60 text-blush-foreground">
              <CalendarCheck className="h-5 w-5" />
            </span>
            <p className="mt-4 font-display text-3xl font-semibold text-blush-foreground">
              {today.length}
            </p>
            <p className="text-sm font-medium text-blush-foreground/80">
              Citas de hoy
            </p>
          </div>
          <div className="rounded-3xl bg-gradient-sage p-5 shadow-soft">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-card/60 text-sage-foreground">
              <Clock className="h-5 w-5" />
            </span>
            <p className="mt-4 font-display text-3xl font-semibold text-sage-foreground">
              {pendingPay}
            </p>
            <p className="text-sm font-medium text-sage-foreground/80">
              Pagos pendientes
            </p>
          </div>
        </section>

        {next && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
              <DoorOpen className="h-4 w-4 text-muted-foreground" />
              Siguiente paciente en sala
            </h2>
            <div className="overflow-hidden rounded-[2rem] bg-primary p-6 text-primary-foreground shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-primary-foreground/70">
                    {next.session_type}
                  </p>
                  <p className="mt-1 truncate text-xl font-semibold">
                    {next.patient_name ?? "Paciente"}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-accent-foreground">
                  {formatInstantTimeCO(new Date(next.starts_at))}
                </span>
              </div>
              <Link
                to="/pacientes"
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-card py-3 text-sm font-semibold text-foreground transition active:scale-[0.98]"
              >
                <Users className="h-4 w-4" />
                Ver expedientes
              </Link>
            </div>
          </section>
        )}

        <section>
          <h2 className="mb-3 text-base font-semibold text-foreground">
            Agenda de hoy
          </h2>
          {today.length === 0 ? (
            <div className="rounded-3xl bg-muted/60 p-6 text-center text-sm text-muted-foreground">
              No hay citas para hoy.
            </div>
          ) : (
            <ol className="space-y-3">
              {today.map((appt) => (
                <li
                  key={appt.id}
                  className="flex items-center gap-4 rounded-3xl bg-card p-4 shadow-soft"
                >
                  <div className="flex w-16 shrink-0 flex-col items-center">
                    <span className="text-sm font-semibold text-foreground">
                      {formatInstantTimeCO(new Date(appt.starts_at)).replace(
                        /\s?(a\.m\.|p\.m\.)/,
                        "",
                      )}
                    </span>
                    <span className="text-[0.65rem] uppercase text-muted-foreground">
                      {formatInstantTimeCO(new Date(appt.starts_at)).match(
                        /a\.m\.|p\.m\./,
                      )?.[0]}
                    </span>
                  </div>
                  <div className="h-10 w-px bg-border" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {appt.patient_name ?? "Paciente"}
                    </p>
                    <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                      {appt.modality === "virtual" ? (
                        <Video className="h-3 w-3" />
                      ) : (
                        <MapPin className="h-3 w-3" />
                      )}
                      {appt.session_type}
                    </p>
                  </div>
                  <span
                    className={
                      "shrink-0 rounded-full px-2.5 py-1 text-[0.65rem] font-semibold " +
                      (appt.payment_status === "confirmado"
                        ? "bg-primary/10 text-primary"
                        : "bg-accent/40 text-accent-foreground")
                    }
                  >
                    {appt.payment_status === "confirmado" ? "Pagada" : "Pendiente"}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </MobileShell>
  );
}