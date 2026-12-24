import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';
import { Category } from '@/types';
import { displayCategoryName } from '@/utils/displayCategoryName';

const CATEGORY_ICONS: Record<string, string> = {
  'mobile-covers': 'phone_iphone',
  'mobile-skins': 'texture',
  'tempered-glass': 'crop_square',
  'gadget-skins': 'laptop_mac',
  'watch-straps': 'watch',
  'charger-covers': 'bolt',
  'cable-protectors': 'cable',
  'data-cables': 'usb',
};

export default function CategorySection() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from('categories')
          .select('id, name, slug, description, filter_config, display_order, is_active, products!inner(id)')
          .eq('is_active', true)
          .eq('products.is_active', true)
          .order('display_order');
        setCategories((data as unknown as Category[]) ?? []);
      } catch (error) {
        console.error('Error fetching categories:', error);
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
          <div className="grid grid-cols-2 gap-md sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-24 bg-surface-container-low rounded-lg animate-pulse"></div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="border border-border-soft rounded-lg bg-white p-lg shadow-sm">
      <div className="container-page">
        <h2 className="mb-lg text-headline-lg !text-2xl text-on-surface">Shop by Category</h2>
        <div className="grid grid-cols-2 gap-md sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((c) => (
            <Link
              key={c.id}
              to={`/shop/${c.slug}`}
              className="flex flex-col items-center gap-2 rounded-lg border border-border-soft bg-surface-container-low p-md text-center transition hover:border-primary hover:bg-surface-container"
            >
              <span className="material-symbols-outlined text-primary text-2xl">
                {CATEGORY_ICONS[c.slug] || 'shopping_bag'}
              </span>
              <span className="text-label-sm font-medium text-on-surface">{displayCategoryName(c)}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}