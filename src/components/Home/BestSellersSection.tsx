import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { Product } from '@/types';
import ProductCard from '@/components/ProductCard';

export default function BestSellersSection() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from('products')
          .select('*, category:categories(*), brand:brands(*)')
          .eq('is_active', true)
          .eq('is_best_seller', true)
          .order('created_at', { ascending: false })
          .limit(10);
        setProducts((data as Product[]) ?? []);
      } catch (error) {
        console.error('Error fetching best sellers:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <section className="py-lg">
        <div className="container-page">
          <div className="h-8 bg-surface-container-low rounded w-40 mb-lg"></div>
          <div className="grid grid-cols-2 gap-3 sm:gap-md sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-48 bg-surface-container-low rounded-lg animate-pulse"></div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (products.length === 0) return null;

  return (
    <section className="py-lg">
      <div className="container-page">
        <div className="mb-lg flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">local_fire_department</span>
          <h2 className="text-headline-lg !text-2xl text-on-surface">Best Sellers</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-md sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>
    </section>
  );
}