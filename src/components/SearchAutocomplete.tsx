import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getThumbnailUrl } from '@/utils/imageOptimization';
import { supabase } from '@/lib/supabaseClient';
import { searchProductsCascade } from '@/lib/searchService';

interface SearchSuggestion {
  id: string;
  title: string;
  type: 'recent' | 'popular' | 'category' | 'product' | 'brand';
  image?: string;
  price?: number;
  count?: number;
  slug?: string;
  description?: string;
  matchType?: 'exact' | 'fuzzy';
}

function HighlightText({ text, query }: { text: string; query: string }) {
  const terms = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 1)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (terms.length === 0) return <>{text}</>;

  const regex = new RegExp(`(${terms.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, i) =>
        regex.test(part) ? (
          <mark key={i} className="bg-primary/15 text-primary font-semibold rounded px-0.5">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

const debounce = (func: Function, wait: number) => {
  let timeout: NodeJS.Timeout;
  return (...args: any[]) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};

export default function SearchAutocomplete() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [trendingProducts, setTrendingProducts] = useState<SearchSuggestion[]>([]);
  const [didYouMean, setDidYouMean] = useState<string | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Load trending products on mount
  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from('products')
          .select('id, name, image, price')
          .eq('is_active', true)
          .eq('is_best_seller', true)
          .limit(5);

        if (data) {
          const trending = data.map((p: any) => ({
            id: p.id,
            title: p.name,
            type: 'popular' as const,
            image: p.image,
            price: p.price,
          }));
          setTrendingProducts(trending);
        }
      } catch (error) {
        console.error('Error fetching trending products:', error);
      }
    })();
  }, []);

  // Get recent searches
  const getRecentSearches = (): SearchSuggestion[] => {
    try {
      const recent = JSON.parse(localStorage.getItem('recentSearches') || '[]');
      return recent.slice(0, 3).map((item: any) => ({
        id: item.query,
        title: item.query,
        type: 'recent' as const,
        count: item.resultCount,
      }));
    } catch {
      return [];
    }
  };

  // Save search
  const saveRecentSearch = (query: string, resultCount: number) => {
    try {
      const recent = JSON.parse(localStorage.getItem('recentSearches') || '[]');
      const newSearch = { query, timestamp: Date.now(), resultCount };
      const filtered = recent.filter((item: any) => item.query !== query);
      const updated = [newSearch, ...filtered].slice(0, 10);
      localStorage.setItem('recentSearches', JSON.stringify(updated));
    } catch (error) {
      console.error('Error saving search:', error);
    }
  };

  // Fetch autocomplete suggestions
  const fetchSuggestions = useCallback(
    debounce(async (searchQuery: string) => {
      if (!searchQuery.trim()) {
        setDidYouMean(null);
        setSuggestions([
          ...getRecentSearches(),
          ...trendingProducts,
        ]);
        setShowSuggestions(true);
        return;
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setLoading(true);
      try {
        const trimmed = searchQuery.trim();
        const likeQ = `%${trimmed}%`;
        const results: SearchSuggestion[] = [];

        // Cascading product search: Postgres FTS -> Typesense/Meilisearch -> Elasticsearch -> ILIKE
        const productRes = await searchProductsCascade(trimmed, 6, controller.signal);
        if (controller.signal.aborted) return;

        setDidYouMean(
          productRes.didYouMean &&
            productRes.didYouMean.toLowerCase() !== trimmed.toLowerCase()
            ? productRes.didYouMean
            : null
        );

        productRes.hits.forEach((p) => {
          results.push({
            id: p.id,
            title: p.name,
            type: 'product',
            image: p.image,
            price: p.price,
            description: p.description,
            matchType: p.matchType,
          });
        });

        // Fetch matching brands
        const { data: brandMatches } = await supabase
          .from('brands')
          .select('id, name, slug')
          .ilike('name', likeQ)
          .eq('is_active', true)
          .limit(4);

        if (brandMatches) {
          brandMatches.forEach((b: any) => {
            results.push({
              id: b.id,
              title: b.name,
              type: 'brand',
              slug: b.slug,
            });
          });
        }

        // Fetch matching categories
        const { data: categoryMatches } = await supabase
          .from('categories')
          .select('id, name, slug')
          .ilike('name', likeQ)
          .eq('is_active', true)
          .limit(3);

        if (categoryMatches) {
          categoryMatches.forEach((c: any) => {
            results.push({
              id: c.id,
              title: c.name,
              type: 'category',
              slug: c.slug,
            });
          });
        }

        setSuggestions(results.length > 0 ? results : []);
        setShowSuggestions(true);
      } catch (error) {
        console.error('Error fetching suggestions:', error);
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 300),
    [trendingProducts]
  );

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    setSelectedIndex(-1);

    if (value.trim()) {
      fetchSuggestions(value);
    } else {
      setSuggestions([
        ...getRecentSearches(),
        ...trendingProducts,
      ]);
      setShowSuggestions(true);
    }
  };

  // Handle suggestion click
  const handleSuggestionClick = (suggestion: SearchSuggestion) => {
    if (suggestion.type === 'product') {
      setQuery(suggestion.title);
      saveRecentSearch(suggestion.title, 1);
      navigate(`/?q=${encodeURIComponent(suggestion.title)}`);
      setShowSuggestions(false);
    } else if (suggestion.type === 'brand' && suggestion.slug) {
      navigate(`/?brand=${suggestion.slug}`);
      setShowSuggestions(false);
    } else if (suggestion.type === 'category' && suggestion.slug) {
      navigate(`/shop/${suggestion.slug}`);
      setShowSuggestions(false);
    } else if (suggestion.type === 'recent' || suggestion.type === 'popular') {
      setQuery(suggestion.title);
      saveRecentSearch(suggestion.title, suggestion.count || 0);
      navigate(`/?q=${encodeURIComponent(suggestion.title)}`);
      setShowSuggestions(false);
    }
  };

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((prev) => 
          prev < suggestions.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && suggestions[selectedIndex]) {
          handleSuggestionClick(suggestions[selectedIndex]);
        } else if (query.trim()) {
          saveRecentSearch(query.trim(), suggestions.length);
          navigate(`/?q=${encodeURIComponent(query.trim())}`);
          setShowSuggestions(false);
        }
        break;
      case 'Escape':
        setShowSuggestions(false);
        break;
    }
  };

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={searchRef} className="relative w-full max-w-xl">
      {/* Search Input */}
      <div className="relative">
        <span className="material-symbols-outlined pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-outline">
          search
        </span>
        <input
          type="text"
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => setShowSuggestions(true)}
          placeholder="Search products, brands, categories…"
          className="input-field bg-white/80 backdrop-blur-sm pl-10 pr-10 w-full transition-all duration-200 focus:shadow-lg focus:bg-white"
          autoComplete="off"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSuggestions([
                ...getRecentSearches(),
                ...trendingProducts,
              ]);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container-low hover:text-primary transition-all duration-150 hover:scale-110"
            aria-label="Clear search"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        )}
      </div>

      {/* Autocomplete Dropdown */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute top-full mt-3 w-full rounded-lg bg-white shadow-xl z-50 max-h-[500px] overflow-y-auto border border-border-soft">
          {/* Did you mean banner */}
          {didYouMean && query.trim() && (
            <div className="px-4 py-2.5 bg-primary/5 border-b border-border-soft flex items-center justify-between gap-2 text-body-sm">
              <span className="text-on-surface-variant">
                Did you mean{' '}
                <button
                  type="button"
                  onClick={() => {
                    setQuery(didYouMean);
                    fetchSuggestions(didYouMean);
                  }}
                  className="font-semibold text-primary hover:underline"
                >
                  {didYouMean}
                </button>
                ?
              </span>
            </div>
          )}
          {/* Recent Searches */}
          {suggestions.some((s) => s.type === 'recent') && (
            <>
              <div className="px-4 py-2.5 text-caption font-semibold uppercase tracking-wide text-on-surface-variant bg-surface-container-low border-b border-border-soft sticky top-0">
                Recent Searches
              </div>
              {suggestions
                .filter((s) => s.type === 'recent')
                .map((suggestion, index) => (
                  <button
                    key={`${suggestion.type}-${suggestion.id}`}
                    onClick={() => handleSuggestionClick(suggestion)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-container-low transition ${
                      selectedIndex === suggestions.indexOf(suggestion) ? 'bg-surface-container' : ''
                    } border-b border-border-soft/50`}
                  >
                    <span className="material-symbols-outlined text-outline text-sm">history</span>
                    <p className="text-body-sm text-on-surface">{suggestion.title}</p>
                  </button>
                ))}
            </>
          )}

          {/* Products */}
          {suggestions.some((s) => s.type === 'product') && (
            <>
              <div className="px-4 py-2.5 text-caption font-semibold uppercase tracking-wide text-on-surface-variant bg-surface-container-low border-b border-border-soft sticky top-10">
                Products
              </div>
              {suggestions
                .filter((s) => s.type === 'product')
                .map((suggestion) => (
                  <button
                    key={`${suggestion.type}-${suggestion.id}`}
                    onClick={() => handleSuggestionClick(suggestion)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-container-low transition ${
                      selectedIndex === suggestions.indexOf(suggestion) ? 'bg-surface-container' : ''
                    } border-b border-border-soft/50`}
                  >
                    {suggestion.image ? (
                      <img 
                        src={getThumbnailUrl(suggestion.image)} 
                        alt={suggestion.title}
                        className="w-10 h-10 rounded bg-white p-0.5 object-contain shrink-0"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className="material-symbols-outlined text-outline">shopping_bag</span>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-body-sm text-on-surface truncate">
                          <HighlightText text={suggestion.title} query={query} />
                        </p>
                        {suggestion.matchType === 'fuzzy' && (
                          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 border border-amber-200">
                            Closest match
                          </span>
                        )}
                      </div>
                      {suggestion.description && (
                        <p className="text-caption text-on-surface-variant truncate mt-0.5">
                          <HighlightText text={suggestion.description} query={query} />
                        </p>
                      )}
                      {suggestion.price !== undefined && (
                        <p className="text-caption text-primary font-semibold mt-0.5">₹{suggestion.price.toLocaleString()}</p>
                      )}
                    </div>
                  </button>
                ))}
            </>
          )}

          {/* Brands */}
          {suggestions.some((s) => s.type === 'brand') && (
            <>
              <div className="px-4 py-2.5 text-caption font-semibold uppercase tracking-wide text-on-surface-variant bg-surface-container-low border-b border-border-soft sticky top-20">
                Brands
              </div>
              {suggestions
                .filter((s) => s.type === 'brand')
                .map((suggestion) => (
                  <button
                    key={`${suggestion.type}-${suggestion.id}`}
                    onClick={() => handleSuggestionClick(suggestion)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-container-low transition ${
                      selectedIndex === suggestions.indexOf(suggestion) ? 'bg-surface-container' : ''
                    } border-b border-border-soft/50`}
                  >
                    <span className="material-symbols-outlined text-primary">brand_awareness</span>
                    <p className="text-body-sm text-on-surface">
                      <HighlightText text={suggestion.title} query={query} />
                    </p>
                  </button>
                ))}
            </>
          )}

          {/* Categories */}
          {suggestions.some((s) => s.type === 'category') && (
            <>
              <div className="px-4 py-2.5 text-caption font-semibold uppercase tracking-wide text-on-surface-variant bg-surface-container-low border-b border-border-soft sticky top-32">
                Categories
              </div>
              {suggestions
                .filter((s) => s.type === 'category')
                .map((suggestion) => (
                  <button
                    key={`${suggestion.type}-${suggestion.id}`}
                    onClick={() => handleSuggestionClick(suggestion)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-container-low transition ${
                      selectedIndex === suggestions.indexOf(suggestion) ? 'bg-surface-container' : ''
                    } border-b border-border-soft/50`}
                  >
                    <span className="material-symbols-outlined text-outline">category</span>
                    <p className="text-body-sm text-on-surface">
                      <HighlightText text={suggestion.title} query={query} />
                    </p>
                  </button>
                ))}
            </>
          )}

          {/* Loading State */}
          {loading && (
            <div className="px-4 py-4 text-center">
              <span className="material-symbols-outlined animate-spin text-primary inline-block">
                refresh
              </span>
            </div>
          )}
        </div>
      )}

      {/* No Results State */}
      {showSuggestions && query.trim() && suggestions.length === 0 && !loading && (
        <div className="absolute top-full mt-3 w-full rounded-lg bg-white shadow-xl z-50 p-4 text-center border border-border-soft">
          <p className="text-body-sm text-on-surface-variant">No results found for "{query}"</p>
          <p className="text-caption text-on-surface-variant mt-1">Try different keywords</p>
        </div>
      )}
    </div>
  );
}