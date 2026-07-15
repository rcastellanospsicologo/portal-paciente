import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

interface MoodOption {
  value: number;
  emoji: string;
  label: string;
}

const MOODS: MoodOption[] = [
  { value: 1, emoji: "😔", label: "Muy bajo" },
  { value: 2, emoji: "😕", label: "Bajo" },
  { value: 3, emoji: "😐", label: "Neutro" },
  { value: 4, emoji: "🙂", label: "Bien" },
  { value: 5, emoji: "😄", label: "Muy bien" },
];

interface MoodLog {
  id: string;
  mood: number;
  note: string | null;
  log_date: string;
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

export function MoodTracker() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<MoodLog[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const today = todayISO();

  useEffect(() => {
    if (!user) return;
    supabase
      .from("mood_logs")
      .select("id, mood, note, log_date")
      .eq("patient_id", user.id)
      .order("log_date", { ascending: false })
      .limit(14)
      .then(({ data }) => {
        const rows = (data ?? []) as MoodLog[];
        setLogs(rows);
        const todayLog = rows.find((r) => r.log_date === today);
        if (todayLog) {
          setSelected(todayLog.mood);
          setNote(todayLog.note ?? "");
        }
        setLoading(false);
      });
  }, [user, today]);

  async function handleSave() {
    if (!user || selected == null) {
      toast.error("Elige cómo te sientes hoy.");
      return;
    }
    setSaving(true);
    const existing = logs.find((r) => r.log_date === today);
    const payload = {
      patient_id: user.id,
      mood: selected,
      note: note.trim() || null,
      log_date: today,
    };
    const { data, error } = existing
      ? await supabase
          .from("mood_logs")
          .update(payload)
          .eq("id", existing.id)
          .select("id, mood, note, log_date")
          .single()
      : await supabase
          .from("mood_logs")
          .insert(payload)
          .select("id, mood, note, log_date")
          .single();
    setSaving(false);
    if (error || !data) {
      toast.error("No se pudo guardar tu registro.");
      return;
    }
    setLogs((prev) => {
      const rest = prev.filter((r) => r.log_date !== today);
      return [data as MoodLog, ...rest];
    });
    toast.success("Registro guardado.");
  }

  const recent = [...logs]
    .sort((a, b) => a.log_date.localeCompare(b.log_date))
    .slice(-7);

  return (
    <section className="rounded-[2rem] bg-card p-6 shadow-card">
      <h2 className="text-base font-semibold text-foreground">
        ¿Cómo te sientes hoy?
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Un registro breve y privado para acompañar tu proceso.
      </p>

      <div className="mt-4 flex items-center justify-between gap-1">
        {MOODS.map((m) => {
          const active = selected === m.value;
          return (
            <button
              key={m.value}
              type="button"
              aria-label={m.label}
              aria-pressed={active}
              onClick={() => setSelected(m.value)}
              className={
                "flex h-14 w-14 items-center justify-center rounded-2xl border text-2xl transition " +
                (active
                  ? "scale-105 border-transparent bg-primary shadow-card"
                  : "border-border bg-background shadow-soft active:scale-95")
              }
            >
              <span>{m.emoji}</span>
            </button>
          );
        })}
      </div>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        maxLength={280}
        placeholder="Añade una nota (opcional)…"
        className="mt-4 w-full resize-none rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground shadow-soft placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98] disabled:opacity-60"
      >
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        Guardar registro de hoy
      </button>

      {!loading && recent.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Últimos días
          </p>
          <div className="flex items-end justify-between gap-1">
            {recent.map((r) => {
              const m = MOODS.find((x) => x.value === r.mood);
              const d = new Date(r.log_date + "T00:00:00");
              return (
                <div key={r.id} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-xl">{m?.emoji ?? "·"}</span>
                  <span className="text-[0.6rem] text-muted-foreground">
                    {d.toLocaleDateString("es", { weekday: "short" })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}