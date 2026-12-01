import { api } from '../api/client';

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';
let loading = null;

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => {
        loading = null;
        s.remove();
        reject(new Error('Could not load Razorpay. Check your internet connection and try again.'));
      };
      document.body.appendChild(s);
    });
  }
  return loading;
}

export class PaymentNotCompleted extends Error {}

export async function payOnline({ order, checkout, user }) {
  await loadCheckout();
  return new Promise((resolve, reject) => {
    let failure = '';
    const rz = new window.Razorpay({
      key: checkout.keyId,
      order_id: checkout.razorpayOrderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: 'Shopwise',
      description: `Order #${String(order._id).slice(-8).toUpperCase()}`,
      prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone || '' },
      notes: { orderId: String(order._id) },
      theme: { color: '#4f46e5' },
      handler: async (res) => {
        try {
          const r = await api.post(`/orders/${order._id}/pay/verify`, {
            razorpayOrderId: res.razorpay_order_id,
            razorpayPaymentId: res.razorpay_payment_id,
            razorpaySignature: res.razorpay_signature,
          });
          resolve(r.data);
        } catch (e) {
          reject(e);
        }
      },
      modal: {
        ondismiss: () => reject(new PaymentNotCompleted(failure || 'Payment was not completed. You can pay from the order page.')),
      },
    });
    rz.on('payment.failed', (res) => {
      failure = res.error?.description || 'The payment failed';
    });
    rz.open();
  });
}

export async function retryPayment(order, user) {
  const r = await api.post(`/orders/${order._id}/pay`);
  return payOnline({ order: r.data, checkout: r.checkout, user });
}
