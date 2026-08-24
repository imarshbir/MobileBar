// File: supabase/functions/guest-cart/index.ts
// Location: supabase/functions/guest-cart/index.ts
// Purpose: Handle guest cart operations (get, add, remove, set, clear)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const supabaseUrl = Deno.env.get("SUPABASE_URL")
const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
const supabase = createClient(supabaseUrl!, supabaseKey!)

// CORS headers for all responses
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-client-info, apikey',
  'Content-Type': 'application/json',
}

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { action, token, product_id, quantity } = await req.json()

    if (action === 'get') {
      const { data, error } = await supabase
        .from('guest_cart_items')
        .select('*, product:products(*)')
        .eq('guest_token', token)

      if (error) throw error
      return new Response(
        JSON.stringify({ items: data || [] }),
        { headers: corsHeaders }
      )
    }

    if (action === 'add') {
      const { data, error } = await supabase
        .from('guest_cart_items')
        .insert({ guest_token: token, product_id, quantity })

      if (error) throw error
      
      const { data: items } = await supabase
        .from('guest_cart_items')
        .select('*, product:products(*)')
        .eq('guest_token', token)

      return new Response(
        JSON.stringify({ items: items || [] }),
        { headers: corsHeaders }
      )
    }

    if (action === 'remove') {
      const { error } = await supabase
        .from('guest_cart_items')
        .delete()
        .eq('guest_token', token)
        .eq('product_id', product_id)

      if (error) throw error

      const { data: items } = await supabase
        .from('guest_cart_items')
        .select('*, product:products(*)')
        .eq('guest_token', token)

      return new Response(
        JSON.stringify({ items: items || [] }),
        { headers: corsHeaders }
      )
    }

    if (action === 'set') {
      const { error } = await supabase
        .from('guest_cart_items')
        .update({ quantity })
        .eq('guest_token', token)
        .eq('product_id', product_id)

      if (error) throw error

      const { data: items } = await supabase
        .from('guest_cart_items')
        .select('*, product:products(*)')
        .eq('guest_token', token)

      return new Response(
        JSON.stringify({ items: items || [] }),
        { headers: corsHeaders }
      )
    }

    if (action === 'clear') {
      const { error } = await supabase
        .from('guest_cart_items')
        .delete()
        .eq('guest_token', token)

      if (error) throw error

      return new Response(
        JSON.stringify({ items: [] }),
        { headers: corsHeaders }
      )
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action' }),
      { status: 400, headers: corsHeaders }
    )

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: corsHeaders }
    )
  }
})