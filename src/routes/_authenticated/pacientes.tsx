import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ChevronLeft,
  Phone,
  Target,
  Plus,
  Trash2,
  Check,
  X,
  Video,
  MapPin,
  Loader2,
  FileText,
  Save,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { signedAvatarUrl } from "@/lib/avatar";
import { type ApptRow, APPT_SELECT } from "@/lib/appointments";
import { formatLongDateCO, formatInstantTimeCO } from "@/lib/schedule";

export const Route = createFileRoute("/_authenticated/pacientes")({
  head: () => ({
    meta: [
      { title: "Pacientes · Rubén" },
      {
        name: "description",
        content:
          "Expedientes de pacientes, citas agendadas y gestión de objetivos de tratamiento.",
      },
    ],
  }),
  component: Pacientes,
});

interface PatientRow {
  id: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
}

interface Goal {
  id: string;
  title: string;
  description: string | null;
  progress: number;
}

function Pacientes() {
  const { user } = useAuth();
  const [patients, setPatients] = useState<PatientRow[]>([]);
  const [selected, setSelected] = useState<PatientRow | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("id, full_name, phone, avatar_url")
      .neq("id", user.id)
      .order("full_name", { ascending: true })
      .then(({ data }) => setPatients((data ?? []) as PatientRow[]));
  }, [user]);

  if (selected) {
    return (
      <PatientDetail patient={selected} onBack={() => setSelected(null)} />
    );
  }

  return (
    <MobileShell>
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold text-foreground">Pacientes</h1>
          <p className="text-sm text-muted-foreground">
            Expedientes, citas y objetivos.
          </p>
        </header>
        {patients.length === 0 ? (
          <p className="rounded-2xl bg-muted/60 p-6 text-center text-sm text-muted-foreground">
            Aún no hay pacientes registrados.
          </p>
        ) : (
          <ul className="space-y-2">
            {patients.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelected(p)}
                  className="flex w-full items-center gap-3 rounded-3xl bg-card p-4 text-left shadow-soft transition active:scale-[0.99]"
                >
                  <Avatar path={p.avatar_url} name={p.full_name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {p.full_name ?? "Paciente"}
                    </p>
                    {p.phone && (
                      <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                        <Phone className="h-3 w-3" />
                        {p.phone}
                      </p>
                    )}
                  </div>
                  <ChevronLeft className="h-4 w-4 rotate-180 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </MobileShell>
  );
}

function Avatar({ path, name }: { path: string | null; name: string | null }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    signedAvatarUrl(path).then(setUrl);
  }, [path]);
  return url ? (
    <img
      src={url}
      alt={name ?? "Paciente"}
      className="h-11 w-11 shrink-0 rounded-full object-cover shadow-soft"
    />
  ) : (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary/60 text-sm font-semibold text-secondary-foreground">
      {(name ?? "?").charAt(0).toUpperCase()}
    </span>
  );
}

function PatientDetail({
  patient,
  onBack,
}: {
  patient: PatientRow;
  onBack: () => void;
}) {
  const [appts, setAppts] = useState<ApptRow[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [progress, setProgress] = useState(0);
  const [adding, setAdding] = useState(false);
  const [canvaUrl, setCanvaUrl] = useState("");
  const [savingHistory, setSavingHistory] = useState(false);

  async function loadGoals() {
    const { data } = await supabase
      .from("treatment_goals")
      .select("id, title, description, progress")
      .eq("patient_id", patient.id)
      .order("sort_order", { ascending: true });
    setGoals((data ?? []) as Goal[]);
  }

  async function loadHistory() {
    const { data } = await supabase
      .from("clinical_history")
      .select("canva_url")
      .eq("patient_id", patient.id)
      .maybeSingle();
    setCanvaUrl(data?.canva_url ?? "");
  }

  async function loadAppts() {
    const { data } = await supabase
      .from("appointments")
      .select(APPT_SELECT)
      .eq("patient_id", patient.id)
      .order("starts_at", { ascending: false });
    setAppts((data ?? []) as ApptRow[]);
  }

  useEffect(() => {
    loadGoals();
    loadAppts();
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id]);

  async function saveHistory() {
    setSavingHistory(true);
    const { error } = await supabase.from("clinical_history").upsert(
      {
        patient_id: patient.id,
        canva_url: canvaUrl.trim() || null,
      },
      { onConflict: "patient_id" },
    );
    setSavingHistory(false);
    if (error) {
      toast.error("No se pudo guardar el historial.");
      return;
    }
    toast.success("Historial guardado. El paciente ya puede verlo.");
  }

  async function addGoal() {
    if (title.trim().length < 2) {
      toast.error("Escribe un título para el objetivo.");
      return;
    }
    setAdding(true);
    const { error } = await supabase.from("treatment_goals").insert({
      patient_id: patient.id,
      title: title.trim(),
      description: desc.trim() || null,
      progress,
      sort_order: goals.length,
    });
    setAdding(false);
    if (error) {
      toast.error("No se pudo crear el objetivo.");
      return;
    }
    setTitle("");
    setDesc("");
    setProgress(0);
    toast.success("Objetivo creado.");
    loadGoals();
  }

  async function updateProgress(id: string, value: number) {
    setGoals((gs) => gs.map((g) => (g.id === id ? { ...g, progress: value } : g)));
    await supabase.from("treatment_goals").update({ progress: value }).eq("id", id);
  }

  async function removeGoal(id: string) {
    await supabase.from("treatment_goals").delete().eq("id", id);
    setGoals((gs) => gs.filter((g) => g.id !== id));
  }

  async function confirmPayment(id: string) {
    await supabase
      .from("appointments")
      .update({ payment_status: "confirmado" })
      .eq("id", id);
    toast.success("Pago confirmado.");
    loadAppts();
  }

  async function cancelAppt(id: string) {
    await supabase.from("appointments").update({ status: "cancelled" }).eq("id", id);
    toast.success("Cita cancelada.");
    loadAppts();
  }

  const now = Date.now();
  const upcoming = appts.filter(
    (a) => a.status === "scheduled" && new Date(a.starts_at).getTime() >= now,
  );

  return (
    <MobileShell>
      <div className="space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 text-sm font-semibold text-muted-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
          Pacientes
        </button>

        <header className="flex items-center gap-3">
          <Avatar path={patient.avatar_url} name={patient.full_name} />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold text-foreground">
              {patient.full_name ?? "Paciente"}
            </h1>
            {patient.phone && (
              <a
                href={`https://wa.me/${patient.phone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-xs text-primary"
              >
                <Phone className="h-3 w-3" />
                {patient.phone}
              </a>
            )}
          </div>
        </header>

        <section>
          <h2 className="mb-3 text-base font-semibold text-foreground">
            Próximas citas
          </h2>
          {upcoming.length === 0 ? (
            <p className="rounded-2xl bg-muted/60 p-4 text-center text-sm text-muted-foreground">
              Sin citas próximas.
            </p>
          ) : (
            <ul className="space-y-3">
              {upcoming.map((a) => {
                const d = new Date(a.starts_at);
                return (
                  <li
                    key={a.id}
                    className="space-y-3 rounded-3xl bg-card p-4 shadow-soft"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                          {a.modality === "virtual" ? (
                            <Video className="h-3.5 w-3.5" />
                          ) : (
                            <MapPin className="h-3.5 w-3.5" />
                          )}
                          {a.session_type}
                        </p>
                        <p className="mt-0.5 text-xs capitalize text-muted-foreground">
                          {formatLongDateCO(d)} · {formatInstantTimeCO(d)}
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
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {a.payment_status === "pendiente" && (
                        <button
                          type="button"
                          onClick={() => confirmPayment(a.id)}
                          className="flex items-center justify-center gap-1.5 rounded-2xl bg-primary py-2 text-xs font-semibold text-primary-foreground transition active:scale-[0.98]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Confirmar pago
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => cancelAppt(a.id)}
                        className="flex items-center justify-center gap-1.5 rounded-2xl border border-border py-2 text-xs font-semibold text-muted-foreground transition active:scale-[0.98]"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancelar
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
            <Target className="h-4 w-4 text-primary" />
            Objetivos de tratamiento
          </h2>

          <div className="space-y-3">
            {goals.map((g) => (
              <div key={g.id} className="rounded-3xl bg-card p-4 shadow-soft">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {g.title}
                    </p>
                    {g.description && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {g.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeGoal(g.id)}
                    aria-label="Eliminar objetivo"
                    className="shrink-0 text-muted-foreground transition active:scale-90"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={g.progress}
                    onChange={(e) => updateProgress(g.id, Number(e.target.value))}
                    className="h-2 flex-1 accent-[var(--color-primary,#000)]"
                  />
                  <span className="w-10 text-right text-xs font-semibold text-primary">
                    {g.progress}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 space-y-3 rounded-3xl border border-dashed border-border bg-card/60 p-4">
            <p className="text-sm font-semibold text-foreground">
              Nuevo objetivo
            </p>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título (ej. Reducir ansiedad)"
              className="w-full rounded-2xl border border-input bg-card px-4 py-3 text-sm text-foreground shadow-soft outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
            />
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Descripción (opcional)"
              rows={2}
              className="w-full resize-none rounded-2xl border border-input bg-card px-4 py-3 text-sm text-foreground shadow-soft outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
            />
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="h-2 flex-1"
              />
              <span className="w-10 text-right text-xs font-semibold text-muted-foreground">
                {progress}%
              </span>
            </div>
            <button
              type="button"
              onClick={addGoal}
              disabled={adding}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98] disabled:opacity-60"
            >
              {adding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Agregar objetivo
            </button>
          </div>
        </section>

        <section>
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-foreground">
            <FileText className="h-4 w-4 text-primary" />
            Historial clínico
          </h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Pega el enlace de Canva con el historial de sesiones. El paciente
            podrá abrirlo desde “Mi proceso”.
          </p>
          <div className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">
                Enlace de Canva
              </label>
              <input
                type="url"
                value={canvaUrl}
                onChange={(e) => setCanvaUrl(e.target.value)}
                placeholder="https://www.canva.com/design/..."
                className="w-full rounded-2xl border border-input bg-card px-4 py-3 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
              />
            </div>
            <button
              type="button"
              onClick={saveHistory}
              disabled={savingHistory}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98] disabled:opacity-60"
            >
              {savingHistory ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Guardar historial
            </button>
          </div>
        </section>
      </div>
    </MobileShell>
  );
}