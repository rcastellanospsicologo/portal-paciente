import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Clock, PlayCircle, BookOpen, Sparkles, ArrowDownWideNarrow } from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { MoodTracker } from "@/components/patient/MoodTracker";
import { supabase } from "@/integrations/supabase/client";
import {
  type ContentPost,
  type WellnessSort,
  sortPosts,
  youTubeEmbedUrl,
  youTubeThumb,
  tintForIndex,
} from "@/lib/content";

export const Route = createFileRoute("/_authenticated/bienestar")({
  head: () => ({
    meta: [
      { title: "Bienestar · Rúben Castellanos" },
      {
        name: "description",
        content:
          "Registra tu estado de ánimo y accede a recursos de bienestar emocional seleccionados por Rúben Castellanos.",
      },
    ],
  }),
  component: Bienestar,
});

function Bienestar() {
  const [posts, setPosts] = useState<ContentPost[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<string>("todas");
  const [sort, setSort] = useState<WellnessSort>("recientes");

  useEffect(() => {
    supabase
      .from("content_posts")
      .select(
        "id, title, excerpt, body, media_url, category, tags, reading_time, published_at, relevance",
      )
      .eq("published", true)
      .order("relevance", { ascending: false })
      .then(({ data }) => {
        setPosts((data ?? []) as ContentPost[]);
        setLoading(false);
      });
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    posts.forEach((p) => p.category && set.add(p.category));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [posts]);

  const visible = useMemo(() => {
    const filtered =
      category === "todas"
        ? posts
        : posts.filter((p) => p.category === category);
    return sortPosts(filtered, sort);
  }, [posts, category, sort]);

  return (
    <MobileShell>
      <div className="space-y-7">
        <header>
          <h1 className="text-2xl font-semibold text-foreground">Bienestar</h1>
          <p className="text-sm text-muted-foreground">
            Tu espacio para registrar emociones y aprender.
          </p>
        </header>

        <MoodTracker />

        <section>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Sparkles className="h-4 w-4 text-muted-foreground" />
              Recursos seleccionados
            </h2>
            <button
              type="button"
              onClick={() =>
                setSort((s) => (s === "recientes" ? "relevancia" : "recientes"))
              }
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-secondary/60 px-3 py-1.5 text-[0.7rem] font-semibold text-secondary-foreground transition active:scale-95"
            >
              <ArrowDownWideNarrow className="h-3.5 w-3.5" />
              {sort === "recientes" ? "Recientes" : "Relevancia"}
            </button>
          </div>

          {categories.length > 0 && (
            <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {["todas", ...categories].map((cat) => {
                const active = cat === category;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={
                      "shrink-0 rounded-full px-4 py-1.5 text-[0.75rem] font-semibold capitalize transition active:scale-95 " +
                      (active
                        ? "bg-primary text-primary-foreground shadow-soft"
                        : "bg-card text-muted-foreground shadow-soft")
                    }
                  >
                    {cat === "todas" ? "Todas" : cat}
                  </button>
                );
              })}
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-40 animate-pulse rounded-3xl bg-muted/60"
                />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-[2rem] bg-muted/60 p-10 text-center text-sm text-muted-foreground">
              Pronto habrá nuevos recursos.
            </div>
          ) : (
            <div className="space-y-4">
              {visible.map((post, i) => {
                const embed = post.media_url
                  ? youTubeEmbedUrl(post.media_url)
                  : null;
                const thumb = post.media_url
                  ? youTubeThumb(post.media_url)
                  : null;
                const open = openId === post.id;
                const isVideo = Boolean(embed);

                return (
                  <article
                    key={post.id}
                    className="overflow-hidden rounded-3xl bg-card shadow-soft"
                  >
                    {isVideo ? (
                      open ? (
                        <div className="aspect-video w-full bg-black">
                          <iframe
                            src={`${embed}?autoplay=1`}
                            title={post.title}
                            allow="accelerated-meta; autoplay; encrypted-media; picture-in-picture"
                            allowFullScreen
                            className="h-full w-full border-0"
                          />
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setOpenId(post.id)}
                          className="relative block h-40 w-full"
                        >
                          {thumb && (
                            <img
                              src={thumb}
                              alt={post.title}
                              className="h-full w-full object-cover"
                            />
                          )}
                          <span className="absolute inset-0 flex items-center justify-center bg-foreground/25">
                            <PlayCircle className="h-12 w-12 text-white drop-shadow" />
                          </span>
                        </button>
                      )
                    ) : (
                      <div
                        className={"flex h-24 items-end p-4 " + tintForIndex(i)}
                      >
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

                      {!isVideo && post.body && (
                        <>
                          {open && (
                            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground">
                              {post.body}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setOpenId(open ? null : post.id)
                            }
                            className="mt-3 flex items-center gap-1.5 text-[0.75rem] font-semibold text-primary"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            {open ? "Cerrar" : "Leer"}
                          </button>
                        </>
                      )}

                      {post.reading_time && (
                        <p className="mt-3 flex items-center gap-1.5 text-[0.7rem] font-medium text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {post.reading_time} {isVideo ? "" : "de lectura"}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </MobileShell>
  );
}