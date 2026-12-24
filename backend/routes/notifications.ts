// File: backend/routes/notifications.ts (or notifications.js)
// Location: backend/routes/notifications.ts
// Purpose: API endpoint to send order shipment notifications

import express, { Router, Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';
import { sendOrderShippedNotification, sendBulkOrderNotifications, testEmailConfiguration } from '../services/emailService';

const router: Router = express.Router();

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ success: false, error: 'Missing Authorization token' });
  }

  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !user) {
    return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .single();

  if (!profile?.is_admin) {
    return res.status(403).json({ success: false, error: 'Admin access required' });
  }

  next();
}

router.use(requireAdmin);

/**
 * POST /api/notifications/test
 * Test email configuration
 * 
 * Usage: curl -X POST http://localhost:3000/api/notifications/test
 */
router.post('/test', async (req: Request, res: Response) => {
  try {
    const result = await testEmailConfiguration();
    res.json({ success: true, message: 'Test email sent', result });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Test failed',
    });
  }
});

/**
 * POST /api/notifications/send-shipment
 * Send shipment notification to a single order
 * 
 * Body:
 * {
 *   "orderId": "ORD-001",
 *   "customerEmail": "buyer@example.com",
 *   "customerName": "John Doe",
 *   "trackingNumber": "TRK123456789",
 *   "shippingService": "India Post",
 *   "shippedDate": "2024-08-22",
 *   "productName": "Mobile Case",
 *   "productImage": "https://...",
 *   "estimatedDelivery": "2024-08-27"
 * }
 */
router.post('/send-shipment', async (req: Request, res: Response) => {
  try {
    const {
      orderId,
      customerEmail,
      customerName,
      trackingNumber,
      shippingService,
      shippedDate,
      productName,
      productImage,
      estimatedDelivery,
    } = req.body;

    // Validate required fields
    if (!orderId || !customerEmail || !customerName) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: orderId, customerEmail, customerName',
      });
    }

    // Send notification
    const result = await sendOrderShippedNotification({
      orderId,
      customerEmail,
      customerName,
      trackingNumber,
      shippingService,
      shippedDate,
      productName,
      productImage,
      estimatedDelivery,
    });

    res.json({
      success: true,
      message: `Notification sent to ${customerEmail}`,
      result,
    });
  } catch (error) {
    console.error('Error sending notification:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send notification',
    });
  }
});

/**
 * POST /api/notifications/send-bulk
 * Send shipment notifications to multiple orders
 * 
 * Body:
 * {
 *   "orders": [
 *     {
 *       "orderId": "ORD-001",
 *       "customerEmail": "buyer1@example.com",
 *       "customerName": "Customer 1",
 *       "trackingNumber": "TRK001",
 *       "shippingService": "DHL",
 *       "shippedDate": "2024-08-22"
 *     },
 *     {
 *       "orderId": "ORD-002",
 *       "customerEmail": "buyer2@example.com",
 *       "customerName": "Customer 2",
 *       "trackingNumber": "TRK002",
 *       "shippingService": "FedEx",
 *       "shippedDate": "2024-08-22"
 *     }
 *   ]
 * }
 */
router.post('/send-bulk', async (req: Request, res: Response) => {
  try {
    const { orders } = req.body;

    if (!orders || !Array.isArray(orders) || orders.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Please provide an array of orders',
      });
    }

    // Limit bulk sends to prevent rate limiting
    if (orders.length > 100) {
      return res.status(400).json({
        success: false,
        error: 'Maximum 100 orders per request. Please split into multiple requests.',
      });
    }

    console.log(`📧 Sending notifications to ${orders.length} orders...`);
    const results = await sendBulkOrderNotifications(orders);

    res.json({
      success: true,
      message: `Bulk notifications completed: ${results.successful} sent, ${results.failed} failed`,
      results,
    });
  } catch (error) {
    console.error('Error sending bulk notifications:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Bulk send failed',
    });
  }
});

/**
 * GET /api/notifications/status/:orderId
 * Check if notification was sent for an order
 */
router.get('/status/:orderId', async (req: Request, res: Response) => {
  try {
    const { orderId } = req.params;

    // Note: You'll need to implement a database query here
    // This is pseudocode - adjust based on your database setup
    // const order = await db.orders.findById(orderId);
    // 
    // res.json({
    //   orderId,
    //   emailSent: order?.email_notification_sent,
    //   sentAt: order?.email_notification_sent_at,
    // });

    res.json({
      success: true,
      message: 'Implement database query to check notification status',
      orderId,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Status check failed',
    });
  }
});

export default router;

/**
 * USAGE IN MAIN SERVER FILE (app.ts or server.ts):
 * 
 * import notificationRoutes from './routes/notifications';
 * 
 * app.use('/api/notifications', notificationRoutes);
 * 
 * Example calls:
 * - POST http://localhost:3000/api/notifications/test
 * - POST http://localhost:3000/api/notifications/send-shipment
 * - POST http://localhost:3000/api/notifications/send-bulk
 * - GET http://localhost:3000/api/notifications/status/ORD-001
 */