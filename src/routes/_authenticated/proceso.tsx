import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Target,
  NotebookPen,
  ClipboardList,
  ListChecks,
  ExternalLink,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { formatLongDateCO } from "@/lib/schedule";

export const Route = createFileRoute("/_authenticated/proceso")({
  head: () => ({
    meta: [
      { title: "Mi proceso · Rúben Castellanos" },
      {
        name: "description",
        content:
          "Tu plan de trabajo, los resúmenes de tus sesiones y tu historial clínico.",
      },
    ],
  }),
  component: Proceso,
});

interface Goal {
  id: string;
  title: string;
  description: string | null;
  progress: number;
}

interface SessionRow {
  id: string;
  session_date: string;
  public_summary: string | null;
  shared_tasks: string | null;
}

interface History {
  canva_url: string | null;
}

function Proceso() {
  const { user } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [history, setHistory] = useState<History | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("treatment_goals")
      .select("id, title, description, progress")
      .eq("patient_id", user.id)
      .order("sort_order", { ascending: true })
      .then(({ data }) => setGoals((data ?? []) as Goal[]));
    supabase
      .from("sessions")
      .select("id, session_date, public_summary, shared_tasks")
      .eq("patient_id", user.id)
      .order("session_date", { ascending: false })
      .then(({ data }) => setSessions((data ?? []) as SessionRow[]));
    supabase
      .from("clinical_history")
      .select("canva_url")
      .eq("patient_id", user.id)
      .maybeSingle()
      .then(({ data }) => setHistory((data as History) ?? null));
  }, [user]);

  const summaries = sessions.filter(
    (s) => s.public_summary || s.shared_tasks,
  );

  return (
    <MobileShell>
      <div className="space-y-7">
        <header>
          <h1 className="text-2xl font-semibold text-foreground">Mi proceso</h1>
          <p className="text-sm text-muted-foreground">
            Tu plan de trabajo, resúmenes de sesión e historial.
          </p>
        </header>

        <section>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
            <Target className="h-4 w-4 text-primary" />
            Plan de trabajo
          </h2>
          {goals.length === 0 ? (
            <p className="rounded-2xl bg-muted/60 p-4 text-center text-sm text-muted-foreground">
              Rubén aún no ha definido tu plan de trabajo.
            </p>
          ) : (
            <div className="space-y-3">
              {goals.map((g) => (
                <div key={g.id} className="rounded-3xl bg-card p-4 shadow-soft">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-foreground">
                      {g.title}
                    </p>
                    <span className="text-xs font-semibold text-primary">
                      {g.progress}%
                    </span>
                  </div>
                  {g.description && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {g.description}
                    </p>
                  )}
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${g.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
            <NotebookPen className="h-4 w-4 text-primary" />
            Resúmenes post-sesión
          </h2>
          {summaries.length === 0 ? (
            <p className="rounded-2xl bg-muted/60 p-4 text-center text-sm text-muted-foreground">
              Aquí verás el resumen y las tareas que Rubén comparte después de
              cada sesión.
            </p>
          ) : (
            <div className="space-y-3">
              {summaries.map((s) => (
                <article
                  key={s.id}
                  className="space-y-3 rounded-[1.75rem] bg-card p-5 shadow-soft"
                >
                  <p className="text-xs font-semibold capitalize text-primary">
                    {formatLongDateCO(new Date(`${s.session_date}T12:00:00`))}
                  </p>
                  {s.public_summary && (
                    <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                      {s.public_summary}
                    </p>
                  )}
                  {s.shared_tasks && (
                    <div className="rounded-2xl bg-secondary/40 p-3.5">
                      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-secondary-foreground">
                        <ListChecks className="h-3.5 w-3.5" />
                        Para esta semana
                      </p>
                      <p className="whitespace-pre-line text-sm text-secondary-foreground">
                        {s.shared_tasks}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
            <ClipboardList className="h-4 w-4 text-primary" />
            Mi historial clínico
          </h2>
          {history?.canva_url ? (
            <a
              href={history.canva_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-[1.75rem] bg-card p-5 shadow-soft transition active:scale-[0.99]"
            >
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Ver mi historial clínico
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Documento con el historial de cada sesión.
                </p>
              </div>
              <ExternalLink className="h-5 w-5 shrink-0 text-primary" />
            </a>
          ) : (
            <p className="rounded-2xl bg-muted/60 p-4 text-center text-sm text-muted-foreground">
              Rubén aún no ha compartido tu historial clínico.
            </p>
          )}
        </section>
      </div>
    </MobileShell>
  );
}