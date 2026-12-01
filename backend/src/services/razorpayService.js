const crypto = require('crypto');
const AppError = require('../utils/AppError');
const { razorpay } = require('../config/env');

const API = 'https://api.razorpay.com/v1';

const isEnabled = () => razorpay.enabled;

async function call(method, path, body) {
  const auth = Buffer.from(`${razorpay.keyId}:${razorpay.keySecret}`).toString('base64');
  let res;
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new AppError('Could not reach the payment provider, please try again', 502);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new AppError(json.error?.description || 'The payment provider refused the request', 502);
  return json;
}

const toPaise = (rupees) => Math.round(rupees * 100);

function createOrder(order) {
  return call('POST', '/orders', {
    amount: toPaise(order.totalAmount),
    currency: 'INR',
    receipt: String(order._id),
    notes: { orderId: String(order._id) },
  });
}

function refund(paymentId, amount) {
  return call('POST', `/payments/${paymentId}/refund`, { amount: toPaise(amount) });
}

function sameHmac(secret, payload, signature) {
  if (!secret || typeof signature !== 'string') return false;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const isValidPayment = ({ razorpayOrderId, razorpayPaymentId, signature }) =>
  sameHmac(razorpay.keySecret, `${razorpayOrderId}|${razorpayPaymentId}`, signature);

const isValidWebhook = (rawBody, signature) => sameHmac(razorpay.webhookSecret, rawBody, signature);

const checkoutDetails = (order) => ({
  keyId: razorpay.keyId,
  razorpayOrderId: order.payment.razorpayOrderId,
  amount: toPaise(order.totalAmount),
  currency: 'INR',
  expiresAt: order.payment.expiresAt,
});

module.exports = { isEnabled, createOrder, refund, isValidPayment, isValidWebhook, checkoutDetails, toPaise };
