import { createClient } from 'npm:@supabase/supabase-js@2';

function buildCorsHeaders(req: Request) {
  const origin = req.headers.get('origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400',
  } as Record<string, string>;
}

function json(body: unknown, status = 200, req?: Request) {
  const headers = req ? { ...buildCorsHeaders(req), 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
  return new Response(JSON.stringify(body), {
    status,
    headers,
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405, req);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return json({ error: 'Missing Authorization header' }, 401, req);
  }

  const publicClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userData, error: authError } = await publicClient.auth.getUser();
  if (authError || !userData.user) {
    return json({ error: 'Not authenticated' }, 401, req);
  }

  const body = await req.json().catch(() => ({}));
  const guestToken = body?.guest_token as string | undefined;
  if (!guestToken) {
    return json({ error: 'guest_token is required' }, 400, req);
  }

  const serviceClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  try {
    const { data: guestItems, error: guestError } = await serviceClient
      .from('guest_cart_items')
      .select('*')
      .eq('guest_token', guestToken);
    if (guestError) throw guestError;

    if (guestItems?.length) {
      for (const item of guestItems) {
        const { data: existing, error: existingError } = await serviceClient
          .from('cart_items')
          .select('quantity')
          .match({ customer_id: userData.user.id, product_id: item.product_id })
          .maybeSingle();
        if (existingError) throw existingError;

        if (existing) {
          const { error: updateError } = await serviceClient
            .from('cart_items')
            .update({ quantity: existing.quantity + item.quantity })
            .match({ customer_id: userData.user.id, product_id: item.product_id });
          if (updateError) throw updateError;
        } else {
          const { error: insertError } = await serviceClient.from('cart_items').insert({
            customer_id: userData.user.id,
            product_id: item.product_id,
            quantity: item.quantity,
          });
          if (insertError) throw insertError;
        }
      }
      const { error: cleanupError } = await serviceClient.from('guest_cart_items').delete().eq('guest_token', guestToken);
      if (cleanupError) throw cleanupError;
    }

    return json({ merged: guestItems?.length ?? 0 }, 200, req);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error';
    return json({ error: message }, 500, req);
  }
});
