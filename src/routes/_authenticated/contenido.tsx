import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Plus,
  Trash2,
  Loader2,
  Save,
  Eye,
  EyeOff,
  ArrowDownWideNarrow,
  Star,
  Sparkles,
  ChevronLeft,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { supabase } from "@/integrations/supabase/client";
import {
  type WellnessSort,
  WELLNESS_CATEGORIES,
  sortPosts,
} from "@/lib/content";

export const Route = createFileRoute("/_authenticated/contenido")({
  head: () => ({
    meta: [
      { title: "Bienestar · Gestión" },
      {
        name: "description",
        content:
          "Organiza los consejos de bienestar: categorías, relevancia y publicación.",
      },
    ],
  }),
  component: Contenido,
});

interface PostRow {
  id: string;
  title: string;
  excerpt: string | null;
  body: string | null;
  media_url: string | null;
  category: string | null;
  reading_time: string | null;
  relevance: number;
  published: boolean;
  published_at: string;
}

const empty = {
  title: "",
  excerpt: "",
  body: "",
  media_url: "",
  category: "",
  reading_time: "",
  relevance: 0,
  published: true,
};

type Draft = typeof empty;

function Contenido() {
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<WellnessSort>("relevancia");
  const [editing, setEditing] = useState<PostRow | null>(null);
  const [creating, setCreating] = useState(false);

  async function load() {
    const { data } = await supabase
      .from("content_posts")
      .select(
        "id, title, excerpt, body, media_url, category, reading_time, relevance, published, published_at",
      )
      .order("relevance", { ascending: false });
    setPosts((data ?? []) as PostRow[]);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const sorted = useMemo(() => sortPosts(posts, sort), [posts, sort]);

  if (creating || editing) {
    return (
      <Editor
        row={editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSaved={() => {
          setCreating(false);
          setEditing(null);
          load();
        }}
      />
    );
  }

  return (
    <MobileShell>
      <div className="space-y-6">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-semibold text-foreground">
              <Sparkles className="h-5 w-5 text-primary" />
              Bienestar
            </h1>
            <p className="text-sm text-muted-foreground">
              Organiza tus consejos por categoría y relevancia.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setSort((s) => (s === "recientes" ? "relevancia" : "recientes"))
            }
            className="mt-1 flex shrink-0 items-center gap-1.5 rounded-full bg-secondary/60 px-3 py-1.5 text-[0.7rem] font-semibold text-secondary-foreground transition active:scale-95"
          >
            <ArrowDownWideNarrow className="h-3.5 w-3.5" />
            {sort === "recientes" ? "Recientes" : "Relevancia"}
          </button>
        </header>

        <button
          type="button"
          onClick={() => setCreating(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Nuevo consejo
        </button>

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-3xl bg-muted/60" />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <p className="rounded-2xl bg-muted/60 p-6 text-center text-sm text-muted-foreground">
            Aún no hay consejos. Crea el primero.
          </p>
        ) : (
          <ul className="space-y-3">
            {sorted.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setEditing(p)}
                  className="w-full rounded-3xl bg-card p-4 text-left shadow-soft transition active:scale-[0.99]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
                      {p.title}
                    </p>
                    <span
                      className={
                        "shrink-0 rounded-full px-2 py-0.5 text-[0.6rem] font-semibold " +
                        (p.published
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground")
                      }
                    >
                      {p.published ? "Publicado" : "Oculto"}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {p.category && (
                      <span className="rounded-full bg-secondary/60 px-2.5 py-0.5 text-[0.65rem] font-semibold text-secondary-foreground">
                        {p.category}
                      </span>
                    )}
                    <span className="flex items-center gap-1 text-[0.65rem] font-medium text-muted-foreground">
                      <Star className="h-3 w-3" />
                      Relevancia {p.relevance}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </MobileShell>
  );
}

function Editor({
  row,
  onClose,
  onSaved,
}: {
  row: PostRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [d, setD] = useState<Draft>(
    row
      ? {
          title: row.title,
          excerpt: row.excerpt ?? "",
          body: row.body ?? "",
          media_url: row.media_url ?? "",
          category: row.category ?? "",
          reading_time: row.reading_time ?? "",
          relevance: row.relevance,
          published: row.published,
        }
      : { ...empty },
  );
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setD((prev) => ({ ...prev, [key]: value }));
  }

  async function save() {
    if (d.title.trim().length < 2) {
      toast.error("Escribe un título.");
      return;
    }
    setSaving(true);
    const payload = {
      title: d.title.trim(),
      excerpt: d.excerpt.trim() || null,
      body: d.body.trim() || null,
      media_url: d.media_url.trim() || null,
      category: d.category.trim() || null,
      reading_time: d.reading_time.trim() || null,
      relevance: d.relevance,
      published: d.published,
    };
    const { error } = row
      ? await supabase.from("content_posts").update(payload).eq("id", row.id)
      : await supabase.from("content_posts").insert(payload);
    setSaving(false);
    if (error) {
      toast.error("No se pudo guardar el consejo.");
      return;
    }
    toast.success(row ? "Consejo actualizado." : "Consejo publicado.");
    onSaved();
  }

  async function remove() {
    if (!row) return;
    setRemoving(true);
    const { error } = await supabase
      .from("content_posts")
      .delete()
      .eq("id", row.id);
    setRemoving(false);
    if (error) {
      toast.error("No se pudo eliminar.");
      return;
    }
    toast.success("Consejo eliminado.");
    onSaved();
  }

  const field =
    "w-full rounded-2xl border border-input bg-card px-4 py-3 text-sm text-foreground shadow-soft outline-none focus:border-ring focus:ring-2 focus:ring-ring/30";
  const label = "text-xs font-semibold text-muted-foreground";

  return (
    <MobileShell>
      <div className="space-y-5">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1 text-sm font-semibold text-muted-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
          Bienestar
        </button>

        <h1 className="text-xl font-semibold text-foreground">
          {row ? "Editar consejo" : "Nuevo consejo"}
        </h1>

        <div className="space-y-1.5">
          <label className={label}>Título</label>
          <input
            type="text"
            value={d.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="Ej. Cómo calmar la ansiedad"
            className={field}
          />
        </div>

        <div className="space-y-1.5">
          <label className={label}>Categoría</label>
          <div className="-mx-1 flex flex-wrap gap-2 px-1">
            {WELLNESS_CATEGORIES.map((c) => {
              const active = d.category === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => set("category", active ? "" : c)}
                  className={
                    "rounded-full px-3 py-1.5 text-[0.72rem] font-semibold transition active:scale-95 " +
                    (active
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary/60 text-secondary-foreground")
                  }
                >
                  {c}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={d.category}
            onChange={(e) => set("category", e.target.value)}
            placeholder="O escribe una categoría propia"
            className={field}
          />
        </div>

        <div className="space-y-1.5">
          <label className={label}>Resumen</label>
          <textarea
            value={d.excerpt}
            onChange={(e) => set("excerpt", e.target.value)}
            rows={2}
            placeholder="Breve descripción del consejo"
            className={field + " resize-none"}
          />
        </div>

        <div className="space-y-1.5">
          <label className={label}>Contenido (texto)</label>
          <textarea
            value={d.body}
            onChange={(e) => set("body", e.target.value)}
            rows={5}
            placeholder="Texto completo del artículo (opcional si es video)"
            className={field + " resize-none"}
          />
        </div>

        <div className="space-y-1.5">
          <label className={label}>Video de YouTube (URL)</label>
          <input
            type="url"
            value={d.media_url}
            onChange={(e) => set("media_url", e.target.value)}
            placeholder="https://youtu.be/..."
            className={field}
          />
        </div>

        <div className="space-y-1.5">
          <label className={label}>Tiempo de lectura / duración</label>
          <input
            type="text"
            value={d.reading_time}
            onChange={(e) => set("reading_time", e.target.value)}
            placeholder="Ej. 4 min · 8:20"
            className={field}
          />
        </div>

        <div className="space-y-2 rounded-3xl bg-card p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Star className="h-4 w-4 text-primary" />
              Relevancia
            </label>
            <span className="w-8 text-right text-sm font-semibold text-primary">
              {d.relevance}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={10}
            step={1}
            value={d.relevance}
            onChange={(e) => set("relevance", Number(e.target.value))}
            className="h-2 w-full"
          />
          <p className="text-[0.7rem] text-muted-foreground">
            A mayor número, más arriba aparece al ordenar por relevancia.
          </p>
        </div>

        <button
          type="button"
          onClick={() => set("published", !d.published)}
          className="flex w-full items-center justify-between rounded-3xl bg-card p-4 shadow-soft"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
            {d.published ? (
              <Eye className="h-4 w-4 text-primary" />
            ) : (
              <EyeOff className="h-4 w-4 text-muted-foreground" />
            )}
            {d.published ? "Visible para pacientes" : "Oculto"}
          </span>
          <span
            className={
              "relative h-6 w-11 rounded-full transition " +
              (d.published ? "bg-primary" : "bg-muted")
            }
          >
            <span
              className={
                "absolute top-0.5 h-5 w-5 rounded-full bg-card shadow transition " +
                (d.published ? "left-[1.375rem]" : "left-0.5")
              }
            />
          </span>
        </button>

        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-card transition active:scale-[0.98] disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {row ? "Guardar cambios" : "Publicar consejo"}
        </button>

        {row && (
          <button
            type="button"
            onClick={remove}
            disabled={removing}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-border py-3 text-sm font-semibold text-muted-foreground transition active:scale-[0.98] disabled:opacity-60"
          >
            {removing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Eliminar consejo
          </button>
        )}
      </div>
    </MobileShell>
  );
}
