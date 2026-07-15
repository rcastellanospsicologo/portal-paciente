import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Video, MapPin, History, Clock } from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { MonthCalendar } from "@/components/MonthCalendar";
import {
  type ApptWithPatient,
  loadAdminAppointments,
} from "@/lib/appointments";
import {
  coDayKey,
  startOfTodayCO,
  formatLongDateCO,
  formatInstantTimeCO,
} from "@/lib/schedule";

export const Route = createFileRoute("/_authenticated/agenda")({
  head: () => ({
    meta: [
      { title: "Agenda · Rubén" },
      {
        name: "description",
        content: "Calendario mensual de citas agendadas con tus pacientes.",
      },
    ],
  }),
  component: Agenda,
});

function Agenda() {
  const [appts, setAppts] = useState<ApptWithPatient[]>([]);
  const [month, setMonth] = useState<Date>(() => startOfTodayCO());
  const todayKey = coDayKey(startOfTodayCO());
  const [selectedKey, setSelectedKey] = useState<string | null>(todayKey);

  useEffect(() => {
    loadAdminAppointments().then(setAppts);
  }, []);

  const now = Date.now();
  const scheduled = useMemo(
    () => appts.filter((a) => a.status === "scheduled"),
    [appts],
  );
  const markedKeys = useMemo(
    () => new Set(scheduled.map((a) => coDayKey(new Date(a.starts_at)))),
    [scheduled],
  );

  const daySelection = selectedKey
    ? scheduled
        .filter((a) => coDayKey(new Date(a.starts_at)) === selectedKey)
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    : [];

  const past = appts
    .filter(
      (a) => a.status !== "scheduled" || new Date(a.starts_at).getTime() < now,
    )
    .reverse()
    .slice(0, 20);

  return (
    <MobileShell>
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold text-foreground">Agenda</h1>
          <p className="text-sm text-muted-foreground">
            Citas agendadas con tus pacientes.
          </p>
        </header>

        <MonthCalendar
          month={month}
          onMonthChange={setMonth}
          selectedKey={selectedKey}
          markedKeys={markedKeys}
          todayKey={todayKey}
          onSelectDay={(_, key) => setSelectedKey(key)}
        />

        <section>
          <h2 className="mb-3 text-base font-semibold capitalize text-foreground">
            {selectedKey
              ? formatLongDateCO(
                  daySelection[0]
                    ? new Date(daySelection[0].starts_at)
                    : new Date(),
                )
              : "Selecciona un día"}
          </h2>
          {selectedKey && daySelection.length === 0 ? (
            <div className="rounded-[2rem] bg-muted/60 p-8 text-center text-sm text-muted-foreground">
              Sin citas para este día.
            </div>
          ) : (
            <ul className="space-y-3">
              {daySelection.map((a) => {
                const d = new Date(a.starts_at);
                return (
                  <li
                    key={a.id}
                    className="flex items-center gap-4 rounded-3xl bg-card p-4 shadow-soft"
                  >
                    <div className="flex w-16 shrink-0 flex-col items-center rounded-2xl bg-secondary/60 py-2 text-secondary-foreground">
                      <span className="text-sm font-semibold leading-tight">
                        {formatInstantTimeCO(d).replace(/\s?(a\.m\.|p\.m\.)/, "")}
                      </span>
                      <span className="text-[0.6rem] uppercase">
                        {formatInstantTimeCO(d).match(/a\.m\.|p\.m\./)?.[0]}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {a.patient_name ?? "Paciente"}
                      </p>
                      <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                        {a.modality === "virtual" ? (
                          <Video className="h-3 w-3" />
                        ) : (
                          <MapPin className="h-3 w-3" />
                        )}
                        {a.session_type}
                      </p>
                    </div>
                    <span
                      className={
                        "shrink-0 rounded-full px-2.5 py-1 text-[0.65rem] font-semibold " +
                        (a.payment_status === "confirmado"
                          ? "bg-primary/10 text-primary"
                          : "bg-accent/40 text-accent-foreground")
                      }
                    >
                      {a.payment_status === "confirmado" ? "Pagada" : "Pendiente"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
            <History className="h-4 w-4 text-muted-foreground" />
            Historial
          </h2>
          {past.length === 0 ? (
            <p className="rounded-2xl bg-muted/60 p-4 text-center text-sm text-muted-foreground">
              Aún no hay citas pasadas.
            </p>
          ) : (
            <ol className="space-y-2">
              {past.map((a) => {
                const d = new Date(a.starts_at);
                return (
                  <li
                    key={a.id}
                    className="flex items-center gap-3 rounded-2xl bg-card p-3.5 shadow-soft"
                  >
                    <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {a.patient_name ?? "Paciente"}
                      </p>
                      <p className="truncate text-xs capitalize text-muted-foreground">
                        {formatLongDateCO(d)} · {formatInstantTimeCO(d)}
                      </p>
                    </div>
                    {a.status === "cancelled" && (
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
    </MobileShell>
  );
}