/** Helpers para el feed de contenido de bienestar. */

export interface ContentPost {
  id: string;
  title: string;
  excerpt: string | null;
  body: string | null;
  media_url: string | null;
  category: string | null;
  tags: string[];
  reading_time: string | null;
  published_at: string;
  relevance: number;
}

/** Categorías sugeridas para clasificar los consejos de bienestar. */
export const WELLNESS_CATEGORIES = [
  "Ansiedad",
  "Pareja",
  "Autoestima",
  "Duelo",
  "Mindfulness",
  "Hábitos",
  "Estrés",
] as const;

export type WellnessSort = "recientes" | "relevancia";

/** Ordena una lista de recursos por fecha o por relevancia. */
export function sortPosts<T extends { relevance: number; published_at: string }>(
  posts: T[],
  sort: WellnessSort,
): T[] {
  const copy = [...posts];
  if (sort === "relevancia") {
    copy.sort(
      (a, b) =>
        b.relevance - a.relevance ||
        b.published_at.localeCompare(a.published_at),
    );
  } else {
    copy.sort((a, b) => b.published_at.localeCompare(a.published_at));
  }
  return copy;
}

/** Extrae el ID de un video de YouTube desde varias formas de URL. */
export function youTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([\w-]{11})/,
    /(?:youtu\.be\/)([\w-]{11})/,
    /(?:youtube\.com\/embed\/)([\w-]{11})/,
    /(?:youtube\.com\/shorts\/)([\w-]{11})/,
  ];
  for (const re of patterns) {
    const m = url.match(re);
    if (m) return m[1];
  }
  return null;
}

export function youTubeEmbedUrl(url: string): string | null {
  const id = youTubeId(url);
  return id ? `https://www.youtube.com/embed/${id}` : null;
}

export function youTubeThumb(url: string): string | null {
  const id = youTubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

const TINTS = [
  "bg-gradient-sage text-sage-foreground",
  "bg-gradient-peach text-peach-foreground",
  "bg-gradient-cream text-cream-foreground",
  "bg-gradient-blush text-blush-foreground",
] as const;

export function tintForIndex(index: number): string {
  return TINTS[index % TINTS.length];
}