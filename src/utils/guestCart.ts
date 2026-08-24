import { supabase } from '@/lib/supabaseClient';

const GUEST_CART_TOKEN_COOKIE = 'mb_guest_cart_token';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

function parseCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function setCookie(name: string, value: string) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
}

function deleteCookie(name: string) {
  document.cookie = `${encodeURIComponent(name)}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export function getGuestCartToken(): string | null {
  if (typeof document === 'undefined') return null;
  return parseCookie(GUEST_CART_TOKEN_COOKIE);
}

export function getOrCreateGuestCartToken(): string {
  let token = getGuestCartToken();
  if (token) return token;
  token = crypto.randomUUID();
  setCookie(GUEST_CART_TOKEN_COOKIE, token);
  return token;
}

export function clearGuestCartToken() {
  deleteCookie(GUEST_CART_TOKEN_COOKIE);
}

interface GuestCartActionBody {
  action: 'get' | 'add' | 'set' | 'remove' | 'clear';
  guest_token: string;
  product_id?: string;
  quantity?: number;
}

interface GuestCartResponse {
  items: Array<{
    id: string;
    guest_token: string;
    product_id: string;
    quantity: number;
    created_at: string;
    product?: unknown;
  }>;
}

export async function invokeGuestCart(action: GuestCartActionBody['action'], guestToken: string, productId?: string, quantity?: number) {
  const { data, error } = await supabase.functions.invoke<GuestCartResponse>('guest-cart', {
    body: { action, guest_token: guestToken, product_id: productId, quantity },
  });

  if (error) {
    return { data: null as GuestCartResponse | null, error: error.message };
  }
  return { data: data as GuestCartResponse | null, error: null };
}

export async function mergeGuestCart(guestToken: string) {
  const { data, error } = await supabase.functions.invoke('merge-guest-cart', {
    body: { guest_token: guestToken },
  });

  if (error) {
    return { error: error.message };
  }
  return { error: null, data: data as unknown };

  
}
// Add to src/utils/guestCart.ts

// Store email for guest cart recovery
export function setGuestEmail(email: string): void {
  try {
    localStorage.setItem('mb_guest_email', email);
  } catch {
    /* ignore storage errors */
  }
}

// Retrieve stored guest email
export function getGuestEmail(): string | null {
  try {
    return localStorage.getItem('mb_guest_email');
  } catch {
    return null;
  }
}

// Clear guest email
export function clearGuestEmail(): void {
  try {
    localStorage.removeItem('mb_guest_email');
  } catch {
    /* ignore */
  }
}

// Validate token exists and has items
export async function isGuestCartValid(token: string): Promise<boolean> {
  const { data, error } = await invokeGuestCart('get', token);
  if (error) return false;
  return (data?.items ?? []).length > 0;
}
