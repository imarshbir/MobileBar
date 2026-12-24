import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { supabase } from '@/lib/supabaseClient';
import { Brand } from '@/types';


export default function BrandSection() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const brandSlug = searchParams.get('brand');

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from('brands')
          .select('id, name, slug, logo_url, display_order, is_active, products!inner(id)')
          .eq('is_active', true)
          .eq('products.is_active', true)
          .order('name');
        setBrands((data as unknown as Brand[]) ?? []);
      } catch (error) {
        console.error('Error fetching brands:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleBrandClick = (slug: string) => {
    if (brandSlug === slug) {
      navigate('/', { replace: true });
    } else {
      navigate(`/?brand=${slug}`, { replace: true });
    }
  };

  if (loading) {
    return (
      <section className="py-lg">
        <div className="container-page">
          <div className="h-8 bg-surface-container-low rounded w-40 mb-lg"></div>
          <div className="flex flex-wrap gap-2.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-10 bg-surface-container-low rounded-full w-24 animate-pulse"></div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="border border-border-soft rounded-lg bg-white p-lg shadow-sm">
      <div className="container-page">
        <h2 className="mb-lg text-headline-lg !text-2xl text-on-surface">Shop by Brand</h2>
        <div className="flex flex-wrap gap-2.5">
          {brands.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={(e) => {
                e.preventDefault();
                handleBrandClick(b.slug);
              }}
              className={`rounded-full border px-5 py-2.5 text-label-sm font-medium transition cursor-pointer ${
                brandSlug === b.slug
                  ? 'border-primary bg-primary text-white hover:bg-primary/90'
                  : 'border-border-soft bg-surface-container-low text-on-surface-variant hover:border-primary hover:text-primary'
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}