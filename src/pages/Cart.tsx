import { useNavigate } from 'react-router-dom';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import Loader from '@/components/Loader';
import { getThumbnailUrl } from '@/utils/imageOptimization';

const formatPrice = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

export default function Cart() {
  const { session } = useAuth();
  const { items, loading, updateQuantity, removeFromCart, totalPrice, isGuestCart, guestEmail } = useCart();
  const navigate = useNavigate();

  // =====================================================================
  // EMPTY CART STATE (both authenticated and guest)
  // =====================================================================
  if (!loading && items.length === 0) {
    return (
      <div className="container-page py-24 text-center">
        <span className="material-symbols-outlined !text-4xl text-outline">shopping_bag</span>
        <p className="mt-2 text-headline-md text-on-surface">Your cart is empty.</p>
        {!session && (
          <p className="mt-1 text-body-md text-on-surface-variant">
            {isGuestCart 
              ? 'Keep shopping to add items to your cart.' 
              : 'Sign in or start browsing to add items.'}
          </p>
        )}
        <button 
          onClick={() => navigate('/')} 
          className="btn-primary mt-4 inline-flex"
        >
          Browse products
        </button>
      </div>
    );
  }

  if (loading) return <Loader label="Loading cart" />;

  // =====================================================================
  // CART DISPLAY (authenticated or guest with items)
  // =====================================================================
  return (
    <div className="container-page py-xl">
      <h1 className="text-headline-lg text-on-surface">Your cart</h1>

      {/* Guest cart banner with email info */}
      {isGuestCart && (
        <div className="card-surface mt-4 border-l-4 border-l-amber-500 bg-amber-50 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-label-sm font-semibold text-amber-900">
                <span className="material-symbols-outlined !text-lg mr-2 align-middle">info</span>
                Shopping as guest
              </p>
              <p className="mt-1 text-body-sm text-amber-800">
                {guestEmail 
                  ? `Cart saved to ${guestEmail}. You can continue shopping or proceed to checkout.`
                  : 'Your cart is saved temporarily. Sign in at checkout to save permanently.'}
              </p>
            </div>
            <button
              onClick={() => navigate('/login', { state: { from: '/cart' } })}
              className="shrink-0 text-amber-700 hover:text-amber-900 font-semibold underline underline-offset-2 text-label-sm"
            >
              Sign in
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
        {/* Cart Items */}
        <div className="flex flex-col gap-4">
          {items.map((item) => (
            <div key={item.id} className="card-surface flex items-center gap-4 p-4">
              {/* Product Image */}
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md border border-border-soft bg-white p-1">
                {item.product?.image_urls?.[0] && (
                  <img
                    src={getThumbnailUrl(item.product.image_urls[0])}
                    alt={item.product.name}
                    className="h-full w-full object-contain"
                    loading="lazy"
                    decoding="async"
                  />
                )}
              </div>

              {/* Product Info */}
              <div className="flex-1">
                <p className="text-label-sm font-semibold text-on-surface">{item.product?.name}</p>
                <p className="mt-1 text-caption text-on-surface-variant">
                  {item.product?.compatible_models?.slice(0, 2).join(', ') || item.product?.color}
                </p>
                <p className="mt-1 font-semibold text-primary-deep">{formatPrice(item.product?.sale_price ?? 0)}</p>
              </div>

              {/* Quantity Selector */}
              <div className="flex items-center rounded-lg border border-border-soft">
                <button 
                  onClick={() => updateQuantity(item.product_id, Math.max(1, item.quantity - 1))}
                  className="px-2.5 py-1.5 text-on-surface-variant hover:text-primary transition"
                >
                  −
                </button>
                <span className="w-7 text-center text-label-sm font-medium">{item.quantity}</span>
                <button 
                  onClick={() => updateQuantity(item.product_id, item.quantity + 1)}
                  className="px-2.5 py-1.5 text-on-surface-variant hover:text-primary transition"
                >
                  +
                </button>
              </div>

              {/* Remove Button */}
              <button 
                onClick={() => removeFromCart(item.product_id)} 
                className="text-outline hover:text-error transition"
                title="Remove from cart"
              >
                <span className="material-symbols-outlined">delete</span>
              </button>
            </div>
          ))}
        </div>

        {/* Order Summary Sidebar */}
        <div className="card-surface h-fit p-6">
          <h2 className="text-headline-md !text-lg text-on-surface">Order summary</h2>
          
          <div className="mt-4 space-y-3 border-b border-border-soft pb-4">
            <div className="flex justify-between text-body-md">
              <span className="text-on-surface-variant">Subtotal</span>
              <span className="font-semibold text-on-surface">{formatPrice(totalPrice)}</span>
            </div>
            <div className="flex justify-between text-body-md">
              <span className="text-on-surface-variant">Delivery charges</span>
              <span className="text-on-surface-variant">Calculated at checkout</span>
            </div>
          </div>

          <p className="mt-3 text-caption text-on-surface-variant">
            Delivery is free on orders above ₹799, otherwise ₹99 applies.
          </p>

          {/* Proceed to Checkout Button */}
          <button
            onClick={() => navigate('/checkout')}
            className="btn-primary mt-5 w-full shadow-3"
          >
            <span className="material-symbols-outlined !text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
              lock
            </span>
            Proceed to checkout
          </button>

          {/* Continue Shopping */}
          <button
            onClick={() => navigate('/')}
            className="btn-secondary mt-3 w-full"
          >
            Continue shopping
          </button>
        </div>
      </div>
    </div>
  );
}