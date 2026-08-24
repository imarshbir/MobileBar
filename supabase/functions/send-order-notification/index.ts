// File: supabase/functions/send-order-notification/index.ts
// Location: supabase/functions/send-order-notification/index.ts
// Purpose: Send email notification when order status changes to "shipped"

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

interface OrderNotificationRequest {
  orderId: string
  customerEmail: string
  customerName: string
  trackingNumber?: string
  shippingService?: string
  shippedDate?: string
  productImage?: string
  productName?: string
  estimatedDelivery?: string
}

const GMAIL_USER = Deno.env.get("GMAIL_USER")
const GMAIL_APP_PASSWORD = Deno.env.get("GMAIL_APP_PASSWORD")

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
    const payload: OrderNotificationRequest = await req.json()

    const {
      orderId,
      customerEmail,
      customerName,
      trackingNumber,
      shippingService,
      shippedDate,
      productImage,
      productName,
      estimatedDelivery,
    } = payload

    // Validate required fields
    if (!orderId || !customerEmail || !customerName) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: orderId, customerEmail, customerName",
        }),
        { status: 400, headers: corsHeaders }
      )
    }

    // For now, just return success (email sending via backend)
    // The actual email sending is done by emailService.ts in your backend
    
    return new Response(
      JSON.stringify({
        success: true,
        message: `Email notification prepared for ${customerEmail}`,
        orderId: orderId,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: corsHeaders,
      }
    )
  } catch (error) {
    console.error("Error in send-order-notification:", error)
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Failed to process notification",
      }),
      {
        status: 500,
        headers: corsHeaders,
      }
    )
  }
})