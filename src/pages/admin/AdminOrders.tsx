// File: src/pages/admin/AdminOrders.tsx
// Location: src/pages/admin/AdminOrders.tsx
// Purpose: Admin order management with backend email sending and database tracking

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import Loader from '@/components/Loader';
import { useToast } from '@/components/Toast';

interface Order {
  id: string;
  customer_email: string;
  customer_name: string;
  customer_mobile: string;
  shipping_address: string;
  product_id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  total_price: number;
  status: 'pending' | 'shipped' | 'delivered' | 'cancelled';
  payment_status: 'pending' | 'completed' | 'failed';
  created_at: string;
  updated_at: string;
  coupon_code?: string;
  coupon_discount?: number;
  tracking_number?: string;
  shipping_service?: string;
  shipped_date?: string;
  email_notification_sent?: boolean;
  email_notification_sent_at?: string;
}

interface Product {
  id: string;
  name: string;
  image_urls?: string[];
}

const EMAIL_TEMPLATE_KEY = 'mb_order_email_template';
const COMPULSORY_KEYWORDS = ['{{customerName}}', '{{orderId}}'] as const;
const OPTIONAL_KEYWORDS = ['{{productName}}', '{{trackingNumber}}', '{{shippingService}}'] as const;
const DEFAULT_EMAIL_TEMPLATE =
  'Hi {{customerName}},\n\nThank you for shopping with Mobile Bar! Your order #{{orderId}} ({{productName}}) has been shipped via {{shippingService}}.\nTracking Number: {{trackingNumber}}\n\nWe appreciate your business!';

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [emailTemplate, setEmailTemplate] = useState<string>(() => {
    try {
      return localStorage.getItem(EMAIL_TEMPLATE_KEY) || DEFAULT_EMAIL_TEMPLATE;
    } catch {
      return DEFAULT_EMAIL_TEMPLATE;
    }
  });
  const [newStatus, setNewStatus] = useState<Order['status']>('pending');
  const [trackingInfo, setTrackingInfo] = useState({
    trackingNumber: '',
    shippingService: '',
    shippedDate: new Date().toISOString().split('T')[0],
    estimatedDelivery: '',
  });
  const { push } = useToast();

  // Fetch all orders
  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching orders:', error);
      push('Failed to load orders', 'error');
    } else {
      setOrders((data as Order[]) || []);
    }
    setLoading(false);
  };

  // Send email via Supabase Edge Function
  const sendEmailViaBackend = async (order: Order) => {
    try {
      console.log('📧 Sending email via Supabase function...');

      // Fetch product details for image
      const { data: productData } = await supabase
        .from('products')
        .select('image_urls, name')
        .eq('id', order.product_id)
        .single();

      const productImage = productData?.image_urls?.[0] || undefined;
      const productName = productData?.name || order.product_name;

      const customMessage = emailTemplate
        .replace(/\{\{customerName\}\}/g, order.customer_name || 'Customer')
        .replace(/\{\{orderId\}\}/g, order.id)
        .replace(/\{\{productName\}\}/g, productName || 'your item')
        .replace(/\{\{trackingNumber\}\}/g, trackingInfo.trackingNumber || 'N/A')
        .replace(/\{\{shippingService\}\}/g, trackingInfo.shippingService || 'Courier');

      // Call Supabase Edge Function
      const { data, error } = await supabase.functions.invoke('send-order-notification', {
        body: {
          orderId: order.id,
          customerEmail: order.customer_email,
          customerName: order.customer_name,
          trackingNumber: trackingInfo.trackingNumber || undefined,
          shippingService: trackingInfo.shippingService || undefined,
          shippedDate: trackingInfo.shippedDate,
          productName: productName,
          productImage: productImage,
          estimatedDelivery: trackingInfo.estimatedDelivery || undefined,
          customMessage,
        },
      });

      if (error) {
        throw new Error(error.message);
      }

      console.log('✅ Email sent successfully:', data);
      return { success: true, data };
    } catch (error) {
      console.error('❌ Error sending email:', error);
      throw error;
    }
  };

  // Update order status and send email
  const handleStatusChange = async () => {
    if (!selectedOrder) return;

    setUpdatingOrderId(selectedOrder.id);

    try {
      // Step 1: Update order status in database
      console.log('📝 Updating order status...');
      const { error: updateError } = await supabase
        .from('orders')
        .update({
          status: newStatus,
          tracking_number: trackingInfo.trackingNumber || null,
          shipping_service: trackingInfo.shippingService || null,
          shipped_date: newStatus === 'shipped' ? trackingInfo.shippedDate : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedOrder.id);

      if (updateError) throw updateError;
      console.log('✅ Order status updated');

      // Step 2: Send email if status changed to "shipped"
      if (newStatus === 'shipped') {
        try {
          console.log('📧 Sending shipment email...');
          await sendEmailViaBackend(selectedOrder);

          // Step 3: Mark email as sent in database
          console.log('💾 Updating email sent status in database...');
          const { error: emailStatusError } = await supabase
            .from('orders')
            .update({
              email_notification_sent: true,
              email_notification_sent_at: new Date().toISOString(),
            })
            .eq('id', selectedOrder.id);

          if (emailStatusError) {
            console.warn('Warning: Could not update email status in database:', emailStatusError);
          } else {
            console.log('✅ Email status updated in database');
          }
        } catch (emailError) {
          console.error('❌ Error in email process:', emailError);
          push('Order updated but email sending failed', 'info');
        }
      }

      // Step 4: Update local state
      const updatedOrder = {
        ...selectedOrder,
        status: newStatus,
        tracking_number: trackingInfo.trackingNumber,
        shipping_service: trackingInfo.shippingService,
        shipped_date: trackingInfo.shippedDate,
        ...(newStatus === 'shipped' && {
          email_notification_sent: true,
          email_notification_sent_at: new Date().toISOString(),
        }),
      };

      setOrders(
        orders.map((order) =>
          order.id === selectedOrder.id ? updatedOrder : order
        )
      );

      push(
        `Order status updated to ${newStatus}${
          newStatus === 'shipped' ? ' and notification sent to buyer' : ''
        }`,
        'success'
      );
      setShowStatusModal(false);
      setSelectedOrder(null);
    } catch (error) {
      console.error('Error updating order:', error);
      push('Failed to update order status', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Open status change modal
  const openStatusModal = (order: Order) => {
    setSelectedOrder(order);
    setNewStatus(order.status);
    setTrackingInfo({
      trackingNumber: order.tracking_number || '',
      shippingService: order.shipping_service || '',
      shippedDate: order.shipped_date
        ? new Date(order.shipped_date).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0],
      estimatedDelivery: '',
    });
    setShowStatusModal(true);
  };

  if (loading) return <Loader label="Loading orders" />;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-headline-lg text-on-surface">Orders</h1>
        <p className="mt-1 text-body-md text-on-surface-variant">
          Manage customer orders and send shipment notifications
        </p>
      </div>

      {/* Orders Table */}
      <div className="card-surface overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border-soft">
              <th className="px-4 py-3 text-left text-label-sm font-semibold text-on-surface">Order ID</th>
              <th className="px-4 py-3 text-left text-label-sm font-semibold text-on-surface">Customer</th>
              <th className="px-4 py-3 text-left text-label-sm font-semibold text-on-surface">Product</th>
              <th className="px-4 py-3 text-left text-label-sm font-semibold text-on-surface">Amount</th>
              <th className="px-4 py-3 text-left text-label-sm font-semibold text-on-surface">Status</th>
              <th className="px-4 py-3 text-left text-label-sm font-semibold text-on-surface">Email</th>
              <th className="px-4 py-3 text-left text-label-sm font-semibold text-on-surface">Payment</th>
              <th className="px-4 py-3 text-left text-label-sm font-semibold text-on-surface">Date</th>
              <th className="px-4 py-3 text-left text-label-sm font-semibold text-on-surface">Action</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="border-b border-border-soft hover:bg-surface-container-low">
                <td className="px-4 py-3 text-body-sm text-on-surface font-mono">#{order.id.slice(0, 8)}</td>
                <td className="px-4 py-3">
                  <div className="text-body-sm text-on-surface">{order.customer_name}</div>
                  <div className="text-caption text-on-surface-variant">{order.customer_email}</div>
                </td>
                <td className="px-4 py-3 text-body-sm text-on-surface">{order.product_name}</td>
                <td className="px-4 py-3 text-body-sm font-semibold text-on-surface">
                  ₹{order.total_price.toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-label-sm font-semibold ${
                      order.status === 'delivered'
                        ? 'bg-primary text-on-primary'
                        : order.status === 'shipped'
                          ? 'bg-blue-100 text-blue-900'
                          : order.status === 'cancelled'
                            ? 'bg-error text-on-error'
                            : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {order.email_notification_sent ? (
                    <div className="flex items-center gap-2">
                      <span className="inline-block w-2 h-2 bg-green-500 rounded-full"></span>
                      <span className="text-green-700 font-medium text-body-sm">✅ Sent</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="inline-block w-2 h-2 bg-yellow-500 rounded-full"></span>
                      <span className="text-yellow-700 font-medium text-body-sm">⏳ Pending</span>
                    </div>
                  )}
                  {order.email_notification_sent_at && (
                    <div className="text-caption text-gray-500 mt-1">
                      {new Date(order.email_notification_sent_at).toLocaleDateString('en-IN')}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-label-sm font-semibold ${
                      order.payment_status === 'completed'
                        ? 'bg-primary text-on-primary'
                        : order.payment_status === 'failed'
                          ? 'bg-error text-on-error'
                          : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {order.payment_status.charAt(0).toUpperCase() + order.payment_status.slice(1)}
                  </span>
                </td>
                <td className="px-4 py-3 text-body-sm text-on-surface-variant">
                  {new Date(order.created_at).toLocaleDateString()}
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => openStatusModal(order)}
                    className="text-primary hover:underline text-label-sm font-semibold"
                  >
                    Update
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Status Update Modal */}
      {showStatusModal && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card-surface flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden p-6">
            <h2 className="mb-4 shrink-0 text-headline-md text-on-surface">Update Order Status</h2>

            <div className="flex-1 space-y-4 overflow-y-auto pr-1">
              {/* Order Info */}
              <div className="bg-surface-container-low p-4 rounded-lg">
                <p className="text-body-sm text-on-surface-variant">Order ID</p>
                <p className="text-body-md font-semibold text-on-surface">#{selectedOrder.id.slice(0, 8)}</p>
              </div>

              {/* Status Dropdown */}
              <div>
                <label className="block text-label-sm font-semibold text-on-surface mb-2">Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as Order['status'])}
                  className="input-field w-full"
                >
                  <option value="pending">Pending</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              {/* Tracking Info - Show only if status is "shipped" */}
              {newStatus === 'shipped' && (
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 space-y-3">
                  <p className="text-body-sm font-semibold text-blue-900">Shipment Details</p>

                  <div>
                    <label className="block text-label-sm font-semibold text-on-surface mb-1">Tracking Number</label>
                    <input
                      type="text"
                      value={trackingInfo.trackingNumber}
                      onChange={(e) =>
                        setTrackingInfo({ ...trackingInfo, trackingNumber: e.target.value })
                      }
                      placeholder="e.g., TRK123456789"
                      className="input-field w-full text-body-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-label-sm font-semibold text-on-surface mb-1">Shipping Service</label>
                    <select
                      value={trackingInfo.shippingService}
                      onChange={(e) =>
                        setTrackingInfo({ ...trackingInfo, shippingService: e.target.value })
                      }
                      className="input-field w-full"
                    >
                      <option value="">Select service...</option>
                      <option value="India Post">India Post</option>
                      <option value="DHL">DHL</option>
                      <option value="FedEx">FedEx</option>
                      <option value="Courier">Courier</option>
                      <option value="Speed Post">Speed Post</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-label-sm font-semibold text-on-surface mb-1">Shipped Date</label>
                    <input
                      type="date"
                      value={trackingInfo.shippedDate}
                      onChange={(e) =>
                        setTrackingInfo({ ...trackingInfo, shippedDate: e.target.value })
                      }
                      className="input-field w-full"
                    />
                  </div>

                  <div>
                    <label className="block text-label-sm font-semibold text-on-surface mb-1">
                      Estimated Delivery (Optional)
                    </label>
                    <input
                      type="date"
                      value={trackingInfo.estimatedDelivery}
                      onChange={(e) =>
                        setTrackingInfo({ ...trackingInfo, estimatedDelivery: e.target.value })
                      }
                      className="input-field w-full"
                    />
                  </div>

                  <p className="text-caption text-blue-800">
                    📧 An email with tracking details will be sent to {selectedOrder.customer_email}
                  </p>
                </div>
              )}
            </div>

            {/* Buttons */}
            <div className="mt-4 flex shrink-0 gap-3 border-t border-border-soft pt-4">
              <button
                onClick={() => setShowStatusModal(false)}
                disabled={updatingOrderId === selectedOrder.id}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                onClick={handleStatusChange}
                disabled={updatingOrderId === selectedOrder.id}
                className="btn-primary flex-1"
              >
                {updatingOrderId === selectedOrder.id ? 'Updating...' : 'Update Status'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Floating bottom-right quick button */}
      <button
        type="button"
        onClick={() => setShowTemplateModal(true)}
        className="fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-label-sm font-semibold text-white shadow-3 transition hover:bg-primary-deep"
      >
        <span className="material-symbols-outlined !text-base">mail</span>
        Email Template
      </button>

      {/* Email Template Editor Modal */}
      {showTemplateModal && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-secondary/50 p-4"
          onClick={() => setShowTemplateModal(false)}
        >
          <div
            className="relative w-full max-w-lg rounded-lg bg-white p-6 shadow-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close email template editor"
              onClick={() => setShowTemplateModal(false)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
            >
              <span className="material-symbols-outlined !text-lg">close</span>
            </button>

            <h2 className="text-headline-md !text-lg text-on-surface">Order Email Message Template</h2>

            {/* Compulsory & optional keywords at top */}
            <div className="mt-3 rounded-lg border border-border-soft bg-surface-container-low p-3">
              <p className="text-caption font-semibold text-on-surface">
                Compulsory keywords (click to insert):
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {COMPULSORY_KEYWORDS.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => setEmailTemplate((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${kw}`)}
                    className="rounded border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] font-mono font-semibold text-primary hover:bg-primary/20"
                  >
                    {kw} *
                  </button>
                ))}
                {OPTIONAL_KEYWORDS.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => setEmailTemplate((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${kw}`)}
                    className="rounded border border-border-soft bg-white px-2 py-0.5 text-[11px] font-mono text-on-surface-variant hover:border-primary hover:text-primary"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            </div>

            {/* Editable message box at bottom */}
            <div className="mt-4">
              <label className="mb-1 block text-caption font-medium text-on-surface-variant">
                Message / Thank-you Note
              </label>
              <textarea
                rows={6}
                value={emailTemplate}
                onChange={(e) => setEmailTemplate(e.target.value)}
                className="input-field w-full resize-y bg-white text-body-sm"
                placeholder="Write the order notification message..."
              />
            </div>

            {/* Save button at bottom-right */}
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  const missing = COMPULSORY_KEYWORDS.filter((kw) => !emailTemplate.includes(kw));
                  if (missing.length > 0) {
                    push(`Missing compulsory keyword(s): ${missing.join(', ')}`, 'error');
                    return;
                  }
                  try {
                    localStorage.setItem(EMAIL_TEMPLATE_KEY, emailTemplate);
                  } catch {
                    /* ignore storage errors */
                  }
                  push('Email message template saved.', 'success');
                  setShowTemplateModal(false);
                }}
                className="btn-primary"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}