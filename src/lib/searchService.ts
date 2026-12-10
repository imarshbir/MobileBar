import { supabase } from '@/lib/supabaseClient';

export type SearchEngineSource = 'postgres' | 'typesense' | 'meilisearch' | 'elasticsearch' | 'fallback-ilike';

export interface ProductSearchHit {
  id: string;
  name: string;
  description?: string;
  price?: number;
  image?: string;
  matchType: 'exact' | 'fuzzy';
}

export interface ProductSearchResponse {
  hits: ProductSearchHit[];
  source: SearchEngineSource;
  didYouMean: string | null;
}

/**
 * 1. Primary: Supabase PostgreSQL Full-Text Search + pg_trgm fuzzy matching
 */
async function searchWithPostgres(query: string, limit: number): Promise<ProductSearchResponse | null> {
  try {
    const { data, error } = await supabase.rpc('search_products', {
      search_query: query,
      max_results: limit,
    });

    if (error) {
      // RPC not deployed yet or transient error -> fall through
      return null;
    }

    if (!data || data.length === 0) {
      return null;
    }

    const hits: ProductSearchHit[] = data.map((row: any) => ({
      id: row.id,
      name: row.name,
      description: row.description || '',
      price: row.price,
      image: Array.isArray(row.image_urls) ? row.image_urls[0] : row.image,
      matchType: row.match_type === 'fuzzy' ? 'fuzzy' : 'exact',
    }));

    const didYouMean = data.find((r: any) => r.did_you_mean)?.did_you_mean ?? null;
    return { hits, source: 'postgres', didYouMean };
  } catch {
    return null;
  }
}

/**
 * 2a. Backup 1: Typesense (if configured via VITE_TYPESENSE_URL)
 */
async function searchWithTypesense(
  query: string,
  limit: number,
  signal?: AbortSignal
): Promise<ProductSearchResponse | null> {
  const url = import.meta.env.VITE_TYPESENSE_URL;
  const apiKey = import.meta.env.VITE_TYPESENSE_API_KEY;
  const collection = import.meta.env.VITE_TYPESENSE_COLLECTION || 'products';
  if (!url || !apiKey) return null;

  try {
    const params = new URLSearchParams({
      q: query,
      query_by: 'name,description,comments',
      query_by_weights: '3,2,1',
      num_typos: '2',
      per_page: String(limit),
    });
    const res = await fetch(`${url.replace(/\/$/, '')}/collections/${collection}/documents/search?${params}`, {
      headers: { 'X-TYPESENSE-API-KEY': apiKey },
      signal,
    });
    if (!res.ok) return null;

    const json = await res.json();
    const rawHits = json.hits || [];
    if (rawHits.length === 0) return null;

    const hits: ProductSearchHit[] = rawHits.map((h: any) => ({
      id: h.document.id,
      name: h.document.name,
      description: h.document.description || '',
      price: h.document.price,
      image: h.document.image || h.document.image_urls?.[0],
      matchType: 'fuzzy',
    }));

    return { hits, source: 'typesense', didYouMean: hits[0]?.name ?? null };
  } catch {
    return null;
  }
}

/**
 * 2b. Backup 1 (alt): Meilisearch (if configured via VITE_MEILISEARCH_URL)
 */
async function searchWithMeilisearch(
  query: string,
  limit: number,
  signal?: AbortSignal
): Promise<ProductSearchResponse | null> {
  const url = import.meta.env.VITE_MEILISEARCH_URL;
  const apiKey = import.meta.env.VITE_MEILISEARCH_API_KEY;
  const index = import.meta.env.VITE_MEILISEARCH_INDEX || 'products';
  if (!url) return null;

  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/indexes/${index}/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({ q: query, limit }),
      signal,
    });
    if (!res.ok) return null;

    const json = await res.json();
    const rawHits = json.hits || [];
    if (rawHits.length === 0) return null;

    const hits: ProductSearchHit[] = rawHits.map((doc: any) => ({
      id: doc.id,
      name: doc.name,
      description: doc.description || '',
      price: doc.price,
      image: doc.image || doc.image_urls?.[0],
      matchType: 'fuzzy',
    }));

    return { hits, source: 'meilisearch', didYouMean: hits[0]?.name ?? null };
  } catch {
    return null;
  }
}

/**
 * 3. Backup 2: Elasticsearch (if configured via VITE_ELASTICSEARCH_URL)
 */
async function searchWithElasticsearch(
  query: string,
  limit: number,
  signal?: AbortSignal
): Promise<ProductSearchResponse | null> {
  const url = import.meta.env.VITE_ELASTICSEARCH_URL;
  const apiKey = import.meta.env.VITE_ELASTICSEARCH_API_KEY;
  const index = import.meta.env.VITE_ELASTICSEARCH_INDEX || 'products';
  if (!url) return null;

  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/${index}/_search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `ApiKey ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        size: limit,
        query: {
          multi_match: {
            query,
            fields: ['name^3', 'description^2', 'comments'],
            fuzziness: 'AUTO',
          },
        },
      }),
      signal,
    });
    if (!res.ok) return null;

    const json = await res.json();
    const rawHits = json.hits?.hits || [];
    if (rawHits.length === 0) return null;

    const hits: ProductSearchHit[] = rawHits.map((h: any) => ({
      id: h._source.id || h._id,
      name: h._source.name,
      description: h._source.description || '',
      price: h._source.price,
      image: h._source.image || h._source.image_urls?.[0],
      matchType: 'fuzzy',
    }));

    return { hits, source: 'elasticsearch', didYouMean: hits[0]?.name ?? null };
  } catch {
    return null;
  }
}

/**
 * Last-resort Supabase ILIKE on name + description if RPC & external engines are unavailable
 */
async function searchWithIlikeFallback(query: string, limit: number): Promise<ProductSearchResponse> {
  const likeQ = `%${query}%`;
  const { data } = await supabase
    .from('products')
    .select('id, name, description, price, image_urls')
    .or(`name.ilike.${likeQ},description.ilike.${likeQ}`)
    .eq('is_active', true)
    .limit(limit);

  const hits: ProductSearchHit[] = (data || []).map((p: any) => ({
    id: p.id,
    name: p.name,
    description: p.description || '',
    price: p.price,
    image: Array.isArray(p.image_urls) ? p.image_urls[0] : undefined,
    matchType: 'exact',
  }));

  return { hits, source: 'fallback-ilike', didYouMean: null };
}

/**
 * Cascading product search:
 * Postgres FTS + pg_trgm -> Typesense / Meilisearch -> Elasticsearch -> ILIKE fallback
 */
export async function searchProductsCascade(
  rawQuery: string,
  limit = 6,
  signal?: AbortSignal
): Promise<ProductSearchResponse> {
  const query = rawQuery.trim();
  if (!query) {
    return { hits: [], source: 'postgres', didYouMean: null };
  }

  const pgResult = await searchWithPostgres(query, limit);
  if (pgResult && pgResult.hits.length > 0) return pgResult;

  const tsResult = await searchWithTypesense(query, limit, signal);
  if (tsResult && tsResult.hits.length > 0) return tsResult;

  const msResult = await searchWithMeilisearch(query, limit, signal);
  if (msResult && msResult.hits.length > 0) return msResult;

  const esResult = await searchWithElasticsearch(query, limit, signal);
  if (esResult && esResult.hits.length > 0) return esResult;

  return searchWithIlikeFallback(query, limit);
}
