// File: supabase/functions/send-order-notification/index.ts
// Location: supabase/functions/send-order-notification/index.ts
// Purpose: Send email notification when order status changes to "shipped"

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import nodemailer from "npm:nodemailer"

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

    const GMAIL_USER = Deno.env.get("GMAIL_USER")
    const GMAIL_APP_PASSWORD = Deno.env.get("GMAIL_APP_PASSWORD")

    if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
      console.error("❌ Gmail credentials not configured in Deno environment secrets.");
      return new Response(
        JSON.stringify({
          error: "Email credentials not configured on the server. Please set GMAIL_USER and GMAIL_APP_PASSWORD secrets.",
        }),
        { status: 500, headers: corsHeaders }
      )
    }

    // Initialize transporter
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: GMAIL_USER,
        pass: GMAIL_APP_PASSWORD,
      },
    })

    // HTML email template
    const htmlTemplate = `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 20px auto; background-color: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
            .header { background: linear-gradient(135deg, #065F46 0%, #047857 100%); color: white; padding: 30px 20px; text-align: center; }
            .header h1 { font-size: 28px; margin-bottom: 10px; }
            .header p { font-size: 14px; opacity: 0.9; }
            .content { padding: 30px 20px; }
            .greeting { font-size: 16px; color: #333; margin-bottom: 20px; line-height: 1.6; }
            .order-card { background-color: #f0fdf4; border-left: 4px solid #065F46; padding: 20px; margin: 20px 0; border-radius: 4px; }
            .order-detail { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #e5e7eb; }
            .order-detail:last-child { border-bottom: none; }
            .detail-label { font-weight: 600; color: #065F46; font-size: 14px; }
            .detail-value { color: #555; font-size: 14px; text-align: right; }
            .tracking-highlight { background-color: #fef3c7; padding: 10px; border-radius: 4px; margin: 10px 0; font-weight: 600; color: #b45309; }
            .product-section { margin: 20px 0; }
            .product-image { max-width: 100%; height: auto; border-radius: 6px; margin: 15px 0; }
            .cta-button { display: inline-block; background-color: #065F46; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: 600; margin-top: 15px; }
            .divider { border-bottom: 2px solid #e5e7eb; margin: 20px 0; }
            .footer { background-color: #f9fafb; padding: 20px; text-align: center; font-size: 12px; color: #666; border-top: 1px solid #e5e7eb; }
            .footer-link { color: #065F46; text-decoration: none; }
            .badge { display: inline-block; background-color: #dcfce7; color: #15803d; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; margin-bottom: 10px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <span class="badge">📦 ORDER SHIPPED</span>
              <h1>Your Order is On Its Way!</h1>
              <p>Order #${orderId}</p>
            </div>
            
            <div class="content">
              <p class="greeting">Hi ${customerName},</p>
              
              <p class="greeting">
                Great news! Your order has been shipped and is currently in transit. You can now track your package using the information below.
              </p>
              
              <div class="order-card">
                <div class="order-detail">
                  <span class="detail-label">Order Number:</span>
                  <span class="detail-value"><strong>#${orderId}</strong></span>
                </div>
                
                ${trackingNumber ? `
                <div class="order-detail">
                  <span class="detail-label">Tracking Number:</span>
                  <span class="detail-value"><strong>${trackingNumber}</strong></span>
                </div>
                ` : ''}
                
                ${shippingService ? `
                <div class="order-detail">
                  <span class="detail-label">Shipping Service:</span>
                  <span class="detail-value">${shippingService}</span>
                </div>
                ` : ''}
                
                ${shippedDate ? `
                <div class="order-detail">
                  <span class="detail-label">Shipped Date:</span>
                  <span class="detail-value">${new Date(shippedDate).toLocaleDateString('en-IN')}</span>
                </div>
                ` : ''}
                
                ${estimatedDelivery ? `
                <div class="order-detail">
                  <span class="detail-label">Estimated Delivery:</span>
                  <span class="detail-value">${new Date(estimatedDelivery).toLocaleDateString('en-IN')}</span>
                </div>
                ` : ''}
                
                ${productName ? `
                <div class="order-detail">
                  <span class="detail-label">Product:</span>
                  <span class="detail-value">${productName}</span>
                </div>
                ` : ''}
              </div>
              
              ${trackingNumber ? `
              <div class="tracking-highlight">
                🔍 Track your shipment with: ${trackingNumber}
              </div>
              ` : ''}
              
              ${productImage ? `
              <div class="product-section">
                <p style="font-weight: 600; color: #065F46; margin-bottom: 10px;">Your Product</p>
                <img src="${productImage}" alt="${productName || 'Product'}" class="product-image" />
              </div>
              ` : ''}
              
              <div class="divider"></div>
              
              <p style="font-size: 15px; color: #555; line-height: 1.6;">
                <strong>What's Next?</strong><br>
                You'll receive updates on your shipment as it makes its way to you. If you don't receive your order by the estimated delivery date, please contact our support team.
              </p>
              
              <a href="https://mobilebarstore.com/track/${orderId}" class="cta-button">Track Your Order</a>
            </div>
            
            <div class="footer">
              <p style="margin-bottom: 10px;">Mobile Bar | Premium Mobile Accessories</p>
              <p style="margin-bottom: 10px;">
                Questions? <a href="mailto:support@mobilebarstore.com" class="footer-link">Contact us</a> | 
                <a href="https://mobilebarstore.com/orders" class="footer-link">View orders</a>
              </p>
              <p>© 2024 Mobile Bar. All rights reserved.</p>
              <p style="margin-top: 10px; color: #999; font-size: 11px;">
                This is an automated notification. Please do not reply to this email.
              </p>
            </div>
          </div>
        </body>
      </html>
    `;

    // Plain text version (fallback for non-HTML clients)
    const textTemplate = `
Your Order Has Been Shipped!

Order #${orderId}

Hi ${customerName},

Great news! Your order has been shipped and is currently in transit.

TRACKING DETAILS:
${trackingNumber ? `Tracking Number: ${trackingNumber}` : ''}
${shippingService ? `Shipping Service: ${shippingService}` : ''}
${shippedDate ? `Shipped Date: ${new Date(shippedDate).toLocaleDateString('en-IN')}` : ''}
${estimatedDelivery ? `Estimated Delivery: ${new Date(estimatedDelivery).toLocaleDateString('en-IN')}` : ''}
${productName ? `Product: ${productName}` : ''}

You can track your shipment using the tracking number provided above.

Questions? Contact us at support@mobilebarstore.com

Mobile Bar | Premium Mobile Accessories
© 2024 Mobile Bar. All rights reserved.
    `.trim();

    // Send email
    const mailOptions = {
      from: `"Mobile Bar" <${GMAIL_USER}>`,
      to: customerEmail,
      subject: `Your Order #${orderId} Has Been Shipped! 📦`,
      text: textTemplate,
      html: htmlTemplate,
      replyTo: 'support@mobilebarstore.com',
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ Email sent to ${customerEmail}:`, info.response);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Email notification sent successfully to ${customerEmail}`,
        messageId: info.messageId,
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