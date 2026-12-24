import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';
import { Product } from '@/types';
import ProductCard from '@/components/ProductCard';

export default function ProductsFromBrand() {
  const [products, setProducts] = useState<Product[]>([]);
  const [brandName, setBrandName] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const brandSlug = searchParams.get('brand');

  useEffect(() => {
    if (!brandSlug) {
      setProducts([]);
      setBrandName('');
      return;
    }

    (async () => {
      setLoading(true);
      try {
        const { data: br } = await supabase
          .from('brands')
          .select('*')
          .eq('slug', brandSlug)
          .single();
        
        if (br) {
          const { data: brandProducts } = await supabase
            .from('products')
            .select('*, category:categories(*), brand:brands(*)')
            .eq('brand_id', br.id)
            .eq('is_active', true)
            .order('created_at', { ascending: false });
          
          setProducts((brandProducts as Product[]) ?? []);
          setBrandName(br.name ?? '');
        }
      } catch (error) {
        console.error('Error fetching brand products:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [brandSlug]);

  if (!brandName) return null;

  return (
    <section className="py-lg">
      <div className="container-page">
        <div className="mb-md flex items-center justify-between">
          <h2 className="text-headline-lg !text-2xl text-on-surface">Products from {brandName}</h2>
          <button
            type="button"
            onClick={() => navigate('/', { replace: true })}
            className="text-label-sm font-medium text-primary hover:text-primary-deep transition cursor-pointer"
          >
            ✕ Clear Filter
          </button>
        </div>

        {/* Loading skeleton */}
        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-md sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="rounded-lg border border-border-soft bg-surface-container-low animate-pulse p-md">
                <div className="h-40 bg-surface-container-high rounded-lg mb-3"></div>
                <div className="h-4 bg-surface-container-high rounded w-3/4 mb-2"></div>
                <div className="h-4 bg-surface-container-high rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          // Empty state
          <div className="rounded-lg border border-border-soft bg-surface-container-low flex flex-col items-center gap-3 py-16 text-center">
            <span className="material-symbols-outlined !text-4xl text-outline">inventory_2</span>
            <p className="text-headline-md !text-lg text-on-surface">No products available</p>
            <p className="max-w-sm text-body-md text-on-surface-variant">
              {brandName} doesn't have any products yet. Check back soon!
            </p>
          </div>
        ) : (
          // Products grid
          <div className="grid grid-cols-2 gap-3 sm:gap-md sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}