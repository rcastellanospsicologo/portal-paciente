-- Añade columna de relevancia para ordenar/priorizar consejos de bienestar
ALTER TABLE public.content_posts
  ADD COLUMN IF NOT EXISTS relevance integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS content_posts_relevance_idx
  ON public.content_posts (relevance DESC, published_at DESC);

CREATE INDEX IF NOT EXISTS content_posts_category_idx
  ON public.content_posts (category);