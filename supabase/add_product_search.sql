-- Enable pg_trgm for typo-tolerant fuzzy matching
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Immutable helper so Postgres can use a GIN index over weighted text + array columns
CREATE OR REPLACE FUNCTION public.products_fts_document(
  p_name text,
  p_description text,
  p_features text[],
  p_compatible_models text[]
)
RETURNS tsvector
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    setweight(to_tsvector('english', coalesce(p_name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(p_description, '')), 'B') ||
    setweight(
      to_tsvector(
        'english',
        coalesce(array_to_string(p_features, ' '), '') || ' ' ||
        coalesce(array_to_string(p_compatible_models, ' '), '')
      ),
      'C'
    );
$$;

-- Add GIN indexes for fast full-text and trigram search on products
CREATE INDEX IF NOT EXISTS idx_products_fts_weighted ON public.products
USING GIN (public.products_fts_document(name, description, features, compatible_models));

CREATE INDEX IF NOT EXISTS idx_products_name_trgm ON public.products
USING GIN (name gin_trgm_ops);

-- Weighted Full-Text + Trigram Fuzzy Search RPC
CREATE OR REPLACE FUNCTION public.search_products(
  search_query text,
  max_results int DEFAULT 8
)
RETURNS TABLE (
  id uuid,
  name text,
  description text,
  price numeric,
  image_urls text[],
  rank real,
  match_type text,
  did_you_mean text
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  clean_query text := trim(coalesce(search_query, ''));
  ts_q tsquery;
  exact_count int := 0;
  best_suggestion text := NULL;
BEGIN
  IF clean_query = '' THEN
    RETURN;
  END IF;

  -- Build prefix-aware websearch/plain tsquery
  ts_q := websearch_to_tsquery('english', clean_query);

  -- 1. Try weighted Full-Text Search (Title 'A' > Description 'B' > Features/Models 'C')
  RETURN QUERY
  SELECT
    p.id,
    p.name,
    p.description,
    p.price,
    p.image_urls,
    ts_rank(
      public.products_fts_document(p.name, p.description, p.features, p.compatible_models),
      ts_q
    ) AS rank,
    'exact'::text AS match_type,
    NULL::text AS did_you_mean
  FROM public.products p
  WHERE p.is_active = true
    AND public.products_fts_document(p.name, p.description, p.features, p.compatible_models) @@ ts_q
  ORDER BY rank DESC, p.name ASC
  LIMIT max_results;

  GET DIAGNOSTICS exact_count = ROW_COUNT;
  IF exact_count > 0 THEN
    RETURN;
  END IF;

  -- 2. Fuzzy fallback using pg_trgm similarity (handles typos)
  SELECT p.name INTO best_suggestion
  FROM public.products p
  WHERE p.is_active = true
    AND similarity(p.name, clean_query) > 0.2
  ORDER BY similarity(p.name, clean_query) DESC
  LIMIT 1;

  RETURN QUERY
  SELECT
    p.id,
    p.name,
    p.description,
    p.price,
    p.image_urls,
    greatest(
      similarity(p.name, clean_query) * 2.0,
      similarity(coalesce(p.description, ''), clean_query)
    )::real AS rank,
    'fuzzy'::text AS match_type,
    best_suggestion AS did_you_mean
  FROM public.products p
  WHERE p.is_active = true
    AND (
      similarity(p.name, clean_query) > 0.2
      OR similarity(coalesce(p.description, ''), clean_query) > 0.15
    )
  ORDER BY rank DESC, p.name ASC
  LIMIT max_results;
END;
$$;
