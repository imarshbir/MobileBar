import { useSearchParams, Link } from 'react-router-dom';
import { Suspense, useEffect, useState } from 'react';
import { searchProductsCascade, ProductSearchHit } from '@/lib/searchService';
import { getThumbnailUrl } from '@/utils/imageOptimization';
import HeroSection from '@/components/Home/HeroSection';
import CategorySection from '@/components/Home/CategorySection';
import BrandSection from '@/components/Home/BrandSection';
import ProductsFromBrand from '@/components/Home/ProductsFromBrand';
import NewArrivalsSection from '@/components/Home/NewArrivalsSection';
import BestSellersSection from '@/components/Home/BestSellersSection';

// Skeleton loader for lazy sections
function SectionSkeleton() {
  return (
    <section className="border border-border-soft rounded-lg bg-white p-lg shadow-sm">
      <div className="container-page">
        <div className="h-8 bg-surface-container-low rounded w-40 mb-lg"></div>
        <div className="grid grid-cols-2 gap-md sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-48 bg-surface-container-low rounded-lg animate-pulse"></div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const [searchResults, setSearchResults] = useState<ProductSearchHit[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [didYouMean, setDidYouMean] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = q.trim();
    if (!trimmed) {
      setSearchResults([]);
      setDidYouMean(null);
      return;
    }

    const controller = new AbortController();
    setSearchLoading(true);
    searchProductsCascade(trimmed, 24, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setSearchResults(res.hits);
        setDidYouMean(
          res.didYouMean && res.didYouMean.toLowerCase() !== trimmed.toLowerCase()
            ? res.didYouMean
            : null
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setSearchLoading(false);
      });

    return () => controller.abort();
  }, [q]);

  if (q.trim()) {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 min-h-[50vh]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-on-surface">
              Search results for "{q.trim()}"
            </h1>
            {!searchLoading && (
              <p className="text-sm text-on-surface-variant mt-1">
                {searchResults.length} {searchResults.length === 1 ? 'product' : 'products'} found
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="text-sm font-medium text-primary hover:underline"
          >
            Clear search
          </button>
        </div>

        {didYouMean && (
          <div className="mb-6 rounded-lg bg-primary/5 border border-border-soft px-4 py-3 text-sm text-on-surface-variant">
            Did you mean{' '}
            <button
              type="button"
              onClick={() => setSearchParams({ q: didYouMean })}
              className="font-semibold text-primary hover:underline"
            >
              {didYouMean}
            </button>
            ?
          </div>
        )}

        {searchLoading ? (
          <div className="py-16 text-center text-on-surface-variant">Searching products…</div>
        ) : searchResults.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-base font-medium text-on-surface">No products matched "{q.trim()}"</p>
            <p className="text-sm text-on-surface-variant mt-1">Try different keywords or check your spelling.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {searchResults.map((product) => (
              <Link
                key={product.id}
                to={`/product/${product.id}`}
                className="group rounded-xl bg-white border border-border-soft overflow-hidden shadow-sm hover:shadow-md transition"
              >
                <div className="aspect-square bg-white p-2 overflow-hidden">
                  {product.image ? (
                    <img
                      src={getThumbnailUrl(product.image)}
                      alt={product.name}
                      className="w-full h-full object-contain group-hover:scale-105 transition duration-300"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-outline">
                      <span className="material-symbols-outlined text-4xl">shopping_bag</span>
                    </div>
                  )}
                </div>
                <div className="p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-on-surface line-clamp-2">{product.name}</h2>
                    {product.matchType === 'fuzzy' && (
                      <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 border border-amber-200">
                        Closest
                      </span>
                    )}
                  </div>
                  {product.price !== undefined && (
                    <p className="text-sm font-bold text-primary mt-1.5">₹{product.price.toLocaleString()}</p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-md py-xl">
      {/* Hero - loads immediately */}
      <HeroSection />

      {/* Categories - loads immediately */}
      <CategorySection />

      {/* Brand Section - loads immediately */}
      <BrandSection />

      {/* Products from Brand - loads on brand select */}
      <ProductsFromBrand />

      {/* New Arrivals - lazy loaded */}
      <Suspense fallback={<SectionSkeleton />}>
        <NewArrivalsSection />
      </Suspense>

      {/* Best Sellers - lazy loaded */}
      <Suspense fallback={<SectionSkeleton />}>
        <BestSellersSection />
      </Suspense>
    </div>
  );
}