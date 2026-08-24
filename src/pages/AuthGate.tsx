import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { getGuestCartToken } from '@/utils/guestCart';
import { useToast } from '@/components/Toast';
import Loader from '@/components/Loader';

/**
 * AuthGate Component
 * 
 * Intercepts checkout flow for guest users.
 * Allows choice between:
 * 1. Login to existing account (auto-merges cart)
 * 2. Register new account (auto-merges cart)
 * 3. Continue as guest with email (temporary checkout)
 * 
 * Query params:
 * - redirectTo: Where to go after auth (default: /checkout)
 * - email: Pre-filled email from guest cart
 * - token: Guest token (auto-detected from cookie if missing)
 */
export default function AuthGate() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { session, loading: authLoading } = useAuth();
  const { mergeGuestCartToAuth, setGuestEmail, guestToken } = useCart();
  const { push } = useToast();

  const [stage, setStage] = useState<'choice' | 'login' | 'register' | 'guest-email' | 'merging'>('choice');
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [guestEmailForCheckout, setGuestEmailForCheckout] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);

  const redirectTo = searchParams.get('redirectTo') || '/checkout';

  // =====================================================================
  // AUTO-REDIRECT IF AUTHENTICATED
  // =====================================================================
  useEffect(() => {
    if (!authLoading && session?.user) {
      navigate(redirectTo, { replace: true });
    }
  }, [session?.user, authLoading, navigate, redirectTo]);

  // =====================================================================
  // AUTO-REDIRECT IF NO GUEST CART
  // =====================================================================
  useEffect(() => {
    if (!authLoading && !session?.user && !guestToken) {
      // No guest cart and not authenticated → go to login
      navigate('/login', { state: { from: redirectTo }, replace: true });
    }
  }, [guestToken, authLoading, session?.user, navigate, redirectTo]);

  if (authLoading) {
    return <Loader label="Loading" />;
  }

  // =====================================================================
  // MAIN RENDER: Choice Screen
  // =====================================================================
  if (stage === 'choice') {
    return (
      <div className="container-page max-w-2xl py-xl">
        <div className="text-center">
          <span className="material-symbols-outlined !text-5xl text-primary">shopping_bag</span>
          <h1 className="mt-4 text-headline-lg text-on-surface">Review your order</h1>
          <p className="mt-2 text-body-md text-on-surface-variant">
            {email ? `Your cart is saved to ${email}` : 'Your cart is ready for checkout'}
          </p>
        </div>

        <div className="mt-8 grid gap-4">
          {/* Option 1: Sign In */}
          <button
            onClick={() => setStage('login')}
            className="card-surface group relative overflow-hidden p-6 text-left transition hover:bg-primary/5 hover:border-primary border-2 border-border-soft"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-headline-md !text-base font-semibold text-on-surface">Sign in</h2>
                <p className="mt-1 text-body-sm text-on-surface-variant">
                  Have an account? Sign in to see your orders and saved addresses.
                </p>
              </div>
              <span className="material-symbols-outlined text-2xl text-primary">chevron_right</span>
            </div>
          </button>

          {/* Option 2: Create Account */}
          <button
            onClick={() => setStage('register')}
            className="card-surface group relative overflow-hidden p-6 text-left transition hover:bg-primary/5 hover:border-primary border-2 border-border-soft"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-headline-md !text-base font-semibold text-on-surface">Create account</h2>
                <p className="mt-1 text-body-sm text-on-surface-variant">
                  New here? Sign up to get access to your order history and track shipments.
                </p>
              </div>
              <span className="material-symbols-outlined text-2xl text-primary">chevron_right</span>
            </div>
          </button>

          {/* Option 3: Continue as Guest */}
          <button
            onClick={() => setStage('guest-email')}
            className="card-surface group relative overflow-hidden p-6 text-left transition hover:bg-surface-container-low border-2 border-border-soft"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-headline-md !text-base font-semibold text-on-surface">Guest checkout</h2>
                <p className="mt-1 text-body-sm text-on-surface-variant">
                  Prefer not to sign up? Checkout as a guest.
                </p>
              </div>
              <span className="material-symbols-outlined text-2xl text-outline">chevron_right</span>
            </div>
          </button>
        </div>
      </div>
    );
  }

  // =====================================================================
  // LOGIN STAGE: Redirect to login with guest state
  // =====================================================================
  if (stage === 'login') {
    useEffect(() => {
      navigate('/login', {
        state: {
          from: redirectTo,
          guestToken,
          guestEmail: email,
          autoMerge: true, // Signal to auth page to merge cart
        },
        replace: true,
      });
    }, []);
    return <Loader label="Redirecting to login" />;
  }

  // =====================================================================
  // REGISTER STAGE: Redirect to register with guest state
  // =====================================================================
  if (stage === 'register') {
    useEffect(() => {
      navigate('/login', {
        state: {
          from: redirectTo,
          guestToken,
          guestEmail: email,
          autoMerge: true,
          defaultToRegister: true, // Signal to show register form first
        },
        replace: true,
      });
    }, []);
    return <Loader label="Redirecting to registration" />;
  }

  // =====================================================================
  // GUEST EMAIL STAGE: Capture email for guest checkout
  // =====================================================================
  if (stage === 'guest-email') {
    const handleContinueAsGuest = async () => {
      if (!guestEmailForCheckout.trim()) {
        push('Please enter an email address', 'error');
        return;
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(guestEmailForCheckout)) {
        push('Please enter a valid email address', 'error');
        return;
      }

      if (!agreeTerms) {
        push('Please agree to terms and conditions', 'error');
        return;
      }

      // Save email to guest cart and context
      setGuestEmail(guestEmailForCheckout);

      // TODO: Update guest_cart_items with email in backend
      // This allows email-based recovery later
      
      push('Proceeding to checkout...', 'success');
      navigate(redirectTo, { replace: true });
    };

    return (
      <div className="container-page max-w-2xl py-xl">
        <button
          onClick={() => setStage('choice')}
          className="mb-6 flex items-center gap-2 text-label-sm font-semibold text-primary hover:underline"
        >
          <span className="material-symbols-outlined">chevron_left</span>
          Back
        </button>

        <div className="card-surface p-8">
          <h1 className="text-headline-lg text-on-surface">Guest checkout</h1>
          <p className="mt-2 text-body-md text-on-surface-variant">
            Enter your email to complete your order. You can create an account anytime.
          </p>

          <div className="mt-6 space-y-4">
            {/* Email Input */}
            <div>
              <label className="block text-label-sm font-semibold text-on-surface mb-2">
                Email address
              </label>
              <input
                type="email"
                value={guestEmailForCheckout}
                onChange={(e) => setGuestEmailForCheckout(e.target.value)}
                placeholder="you@example.com"
                className="input-field w-full bg-white"
              />
              <p className="mt-1 text-caption text-on-surface-variant">
                We'll use this to send your order confirmation and shipping updates.
              </p>
            </div>

            {/* Terms Checkbox */}
            <div className="flex items-start gap-3 mt-6">
              <input
                type="checkbox"
                id="guest-terms"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="mt-1"
              />
              <label htmlFor="guest-terms" className="text-body-sm text-on-surface-variant">
                I agree to the{' '}
                <a href="/policies" className="text-primary hover:underline">
                  terms and conditions
                </a>
                {' '}and{' '}
                <a href="/policies" className="text-primary hover:underline">
                  privacy policy
                </a>
              </label>
            </div>

            {/* Buttons */}
            <div className="pt-4 space-y-3">
              <button
                onClick={handleContinueAsGuest}
                disabled={!guestEmailForCheckout.trim() || !agreeTerms}
                className="btn-primary w-full"
              >
                Continue to checkout
              </button>
              <button
                onClick={() => setStage('choice')}
                className="btn-secondary w-full"
              >
                Choose different option
              </button>
            </div>
          </div>

          {/* Info Box */}
          <div className="mt-6 rounded-lg bg-blue-50 px-4 py-3 border border-blue-200">
            <div className="flex gap-3">
              <span className="material-symbols-outlined !text-lg text-blue-700 shrink-0">info</span>
              <div className="text-body-sm text-blue-900">
                <p className="font-semibold">Can create account later</p>
                <p className="mt-1">You can sign up anytime to access your order history and manage addresses.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================================
  // MERGING STAGE: Merge guest cart with authenticated user cart
  // =====================================================================
  if (stage === 'merging') {
    return (
      <div className="container-page py-24 text-center">
        <Loader label="Preparing your order" />
        <p className="mt-4 text-body-md text-on-surface-variant">
          Moving your cart items...
        </p>
      </div>
    );
  }

  return null;
}