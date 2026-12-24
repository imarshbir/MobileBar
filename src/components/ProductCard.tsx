import { Link, useNavigate } from 'react-router-dom';
import { Product } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { useWishlist } from '@/contexts/WishlistContext';
import { useToast } from '@/components/Toast';
import { getThumbnailUrl } from '@/utils/imageOptimization';

const formatPrice = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

// The "-X% OFF" badge is always computed from price + discount_amount,
// never stored or entered as its own number — see AdminProducts.tsx
// for the same computation used when the admin is setting the price.
const computeDiscountPercent = (product: Product) => {
  if (product.discount_amount <= 0 || product.compare_at_price <= 0) return 0;
  return Math.round((product.discount_amount / product.compare_at_price) * 100);
};

export default function ProductCard({ product }: { product: Product }) {
  const { session } = useAuth();
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { push } = useToast();
  const navigate = useNavigate();
  const outOfStock = product.stock_quantity <= 0;
  const discountPercent = computeDiscountPercent(product);
  const hasDiscount = discountPercent > 0;

  const handleAddToCart = async () => {
    if (!session) {
      navigate('/login', { state: { from: '/' } });
      return;
    }
    const { error } = await addToCart(product.id, 1);
    push(error ? 'Could not add to cart.' : `${product.name} added to cart.`, error ? 'error' : 'success');
  };

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!session) {
      navigate('/login', { state: { from: '/' } });
      return;
    }
    await toggleWishlist(product.id);
  };

  return (
    <div className="card-surface group flex flex-col overflow-hidden transition hover:shadow-2">
      <Link to={`/product/${product.id}`} className="relative aspect-square overflow-hidden bg-white p-1.5 sm:p-2">
        {product.image_urls?.[0] ? (
          <img
            src={getThumbnailUrl(product.image_urls[0])}
            alt={product.name}
            className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-outline">
            <span className="material-symbols-outlined !text-4xl">category</span>
          </div>
        )}

        <div className="absolute left-2 top-2 flex flex-col gap-1 sm:left-3 sm:top-3 sm:gap-1.5">
          {hasDiscount && (
            <span className="rounded-full bg-error px-2 py-0.5 text-[10px] font-semibold text-white sm:px-2.5 sm:py-1 sm:text-caption">
              -{discountPercent}% OFF
            </span>
          )}
          {product.is_new_arrival && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-white sm:px-2.5 sm:py-1 sm:text-caption">
              New
            </span>
          )}
        </div>

        <button
          onClick={handleWishlist}
          aria-label="Toggle wishlist"
          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 shadow-1 sm:right-3 sm:top-3 sm:h-8 sm:w-8"
        >
          <span
            className={`material-symbols-outlined !text-base sm:!text-lg ${isWishlisted(product.id) ? 'text-error' : 'text-on-surface-variant'}`}
            style={{ fontVariationSettings: `'FILL' ${isWishlisted(product.id) ? 1 : 0}` }}
          >
            favorite
          </span>
        </button>

        {outOfStock && (
          <span className="absolute bottom-2 left-2 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white sm:bottom-3 sm:left-3 sm:px-3 sm:py-1 sm:text-caption">
            Out of stock
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-1.5 p-2.5 sm:gap-2 sm:p-md">
        {product.brand && <p className="eyebrow truncate">{product.brand.name}</p>}
        <Link to={`/product/${product.id}`}>
          <h3 className="line-clamp-2 break-words text-[13px] font-semibold leading-snug text-on-surface hover:text-primary sm:text-[15px]">
            {product.name}
          </h3>
        </Link>

        {product.compatible_models?.length > 0 && (
          <p className="line-clamp-1 text-[11px] text-on-surface-variant sm:text-caption">
            Fits: {product.compatible_models.slice(0, 2).join(', ')}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-1 pt-1.5 sm:pt-2">
          <div className="flex flex-wrap items-baseline gap-1 sm:gap-1.5">
            <span className="text-[15px] font-bold text-on-surface sm:text-[18px]">{formatPrice(product.price)}</span>
            {hasDiscount && <span className="text-[11px] text-outline line-through sm:text-caption">{formatPrice(product.compare_at_price)}</span>}
          </div>
          <button
            onClick={handleAddToCart}
            disabled={outOfStock}
            aria-label="Add to cart"
            className="btn-primary shrink-0 !px-2.5 !py-1.5 !text-caption sm:!px-3 sm:!py-2"
          >
            <span className="material-symbols-outlined !text-base">add_shopping_cart</span>
          </button>
        </div>
      </div>
    </div>
  );
}