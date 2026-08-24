import { useSearchParams } from 'react-router-dom';
import { Suspense } from 'react';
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
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';

  // If searching, show search results (handled elsewhere)
  if (q.trim()) {
    return null; // Search page handles this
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