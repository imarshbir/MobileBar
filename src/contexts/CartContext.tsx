import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { CartItem } from '@/types';
import { useAuth } from './AuthContext';
import { 
  getGuestCartToken, 
  getOrCreateGuestCartToken, 
  invokeGuestCart,
  mergeGuestCart,
  clearGuestCartToken
} from '@/utils/guestCart';

interface CartContextValue {
  // Existing API
  items: CartItem[];
  loading: boolean;
  addToCart: (productId: string, quantity?: number) => Promise<{ error: string | null }>;
  updateQuantity: (productId: string, quantity: number) => Promise<{ error: string | null }>;
  removeFromCart: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  totalItems: number;
  totalPrice: number;

  // NEW: Guest cart support
  isGuestCart: boolean;
  guestToken: string | null;
  guestEmail: string | null;
  setGuestEmail: (email: string) => void;
  mergeGuestCartToAuth: () => Promise<{ error: string | null }>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [guestEmail, setGuestEmail] = useState<string | null>(null);

  // Determine if user is guest (no session and has guest token)
  const isGuestCart = !session?.user && !!guestToken;

  // =====================================================================
  // AUTHENTICATED CART (existing logic)
  // =====================================================================
  const fetchAuthenticatedCart = useCallback(async () => {
    if (!session?.user) return;
    
    setLoading(true);
    const { data } = await supabase
      .from('cart_items')
      .select('*, product:products(*)')
      .eq('customer_id', session.user.id)
      .order('created_at', { ascending: false });
    setItems((data as unknown as CartItem[]) ?? []);
    setLoading(false);
  }, [session?.user]);

  // =====================================================================
  // GUEST CART (new logic)
  // =====================================================================
  const fetchGuestCart = useCallback(async (token: string) => {
    setLoading(true);
    const { data, error } = await invokeGuestCart('get', token);
    if (error) {
      console.error('Failed to fetch guest cart:', error);
      setItems([]);
    } else {
      setItems((data?.items as unknown as CartItem[]) ?? []);
    }
    setLoading(false);
  }, []);

  // =====================================================================
  // INIT LOGIC: Determine if user is authenticated or guest
  // =====================================================================
  useEffect(() => {
    if (session?.user) {
      // User is authenticated → fetch user cart, clear guest state
      setGuestToken(null);
      setGuestEmail(null);
      fetchAuthenticatedCart();
    } else {
      // User is guest → fetch or create guest token, fetch guest cart
      const token = getOrCreateGuestCartToken();
      setGuestToken(token);
      fetchGuestCart(token);
    }
  }, [session?.user, fetchAuthenticatedCart, fetchGuestCart]);

  // =====================================================================
  // ADD TO CART (works for both authenticated and guest)
  // =====================================================================
  const addToCart = async (productId: string, quantity = 1) => {
    if (session?.user) {
      // Authenticated flow (existing RPC-based logic)
      const { error } = await supabase.rpc('add_to_cart', {
        p_product_id: productId,
        p_quantity: quantity,
      });

      if (error) return { error: error.message };
      await fetchAuthenticatedCart();
      return { error: null };
    } else {
      // Guest flow (edge function)
      const token = guestToken || getOrCreateGuestCartToken();
      setGuestToken(token);
      
      const { data, error } = await invokeGuestCart('add', token, productId, quantity);
      if (error) return { error };
      
      setItems((data?.items as unknown as CartItem[]) ?? []);
      return { error: null };
    }
  };

  // =====================================================================
  // UPDATE QUANTITY (works for both authenticated and guest)
  // =====================================================================
  const updateQuantity = async (productId: string, quantity: number) => {
    if (session?.user) {
      // Authenticated flow
      const { error } = await supabase.rpc('set_cart_quantity', {
        p_product_id: productId,
        p_quantity: quantity,
      });
      if (error) return { error: error.message };
      await fetchAuthenticatedCart();
      return { error: null };
    } else {
      // Guest flow
      if (!guestToken) return { error: 'No cart token' };
      
      const { data, error } = await invokeGuestCart('set', guestToken, productId, quantity);
      if (error) return { error };
      
      setItems((data?.items as unknown as CartItem[]) ?? []);
      return { error: null };
    }
  };

  // =====================================================================
  // REMOVE FROM CART (works for both authenticated and guest)
  // =====================================================================
  const removeFromCart = async (productId: string) => {
    if (session?.user) {
      // Authenticated flow
      await supabase
        .from('cart_items')
        .delete()
        .eq('customer_id', session.user.id)
        .eq('product_id', productId);
      await fetchAuthenticatedCart();
    } else {
      // Guest flow
      if (!guestToken) return;
      
      const { data, error } = await invokeGuestCart('remove', guestToken, productId);
      if (error) {
        console.error('Failed to remove from guest cart:', error);
      } else {
        setItems((data?.items as unknown as CartItem[]) ?? []);
      }
    }
  };

  // =====================================================================
  // CLEAR CART (works for both authenticated and guest)
  // =====================================================================
  const clearCart = async () => {
    if (session?.user) {
      // Authenticated flow
      await supabase
        .from('cart_items')
        .delete()
        .eq('customer_id', session.user.id);
      await fetchAuthenticatedCart();
    } else {
      // Guest flow
      if (!guestToken) return;
      
      const { data, error } = await invokeGuestCart('clear', guestToken);
      if (error) {
        console.error('Failed to clear guest cart:', error);
      } else {
        setItems([]);
      }
    }
  };

  // =====================================================================
  // MERGE GUEST CART TO AUTHENTICATED CART (called after login/register)
  // =====================================================================
  const mergeGuestCartToAuth = async () => {
    if (!guestToken || session?.user) {
      return { error: 'Invalid state for merge' };
    }

    try {
      const { error } = await mergeGuestCart(guestToken);
      if (error) {
        return { error };
      }

      // Clear guest state and reload user cart
      setGuestToken(null);
      setGuestEmail(null);
      clearGuestCartToken();
      
      // Wait a moment for merge to complete server-side, then fetch
      await new Promise(resolve => setTimeout(resolve, 500));
      await fetchAuthenticatedCart();
      
      return { error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Merge failed';
      return { error: message };
    }
  };

  // =====================================================================
  // COMPUTE TOTALS
  // =====================================================================
  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalPrice = items.reduce((sum, i) => sum + (i.product?.sale_price ?? 0) * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        loading,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        totalItems,
        totalPrice,
        isGuestCart,
        guestToken,
        guestEmail,
        setGuestEmail,
        mergeGuestCartToAuth,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within a CartProvider');
  return ctx;
}