const orderService = require('../services/orderService');
const notificationService = require('../services/notificationService');
const { isAdmin } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/auditService');
const Order = require('../models/Order');
const razorpay = require('../services/razorpayService');

const ref = (o) => ({ type: 'order', id: o._id, label: `#${String(o._id).slice(-8).toUpperCase()}` });

const ctx = (req) => ({ userId: req.user._id, isAdmin: isAdmin(req) });

exports.create = asyncHandler(async (req, res) => {
  const order = await orderService.createOrder(req.user._id, req.body);
  await notificationService.orderPlaced(order, req.user);
  const checkout = order.paymentMethod === 'razorpay' ? razorpay.checkoutDetails(order) : undefined;
  res.status(201).json({ success: true, data: order, ...(checkout && { checkout }) });
});

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await orderService.list(req.query, ctx(req));
  res.json({ success: true, data: items, meta });
});

exports.summary = asyncHandler(async (req, res) => {
  const data = await orderService.summary(req.query, ctx(req));
  res.json({ success: true, data });
});

exports.getOne = asyncHandler(async (req, res) => {
  const order = await orderService.getById(req.params.id, ctx(req));
  res.json({ success: true, data: order });
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const before = await Order.findById(req.params.id).select('status').lean();
  const order = await orderService.updateStatus(req.params.id, req.body.status);
  audit.record(req, { action: 'order.status', entity: ref(order), changes: audit.diff('order', before, order) });
  res.json({ success: true, data: order });
});

exports.cancel = asyncHandler(async (req, res) => {
  const order = await orderService.cancelOwn(req.params.id, req.user._id);
  await notificationService.orderCancelled(order, req.user);
  audit.record(req, { action: 'order.cancel', entity: ref(order), changes: [{ field: 'status', from: 'pending', to: 'cancelled' }] });
  res.json({ success: true, data: order });
});

exports.pay = asyncHandler(async (req, res) => {
  const order = await orderService.payAgain(req.params.id, req.user._id);
  res.json({ success: true, data: order, checkout: razorpay.checkoutDetails(order) });
});

exports.verifyPayment = asyncHandler(async (req, res) => {
  const order = await orderService.confirmPayment(req.params.id, req.user._id, req.body);
  audit.record(req, { action: 'order.paid', entity: ref(order), changes: [{ field: 'payment', from: 'pending', to: order.payment?.status }] });
  res.json({ success: true, data: order });
});

exports.razorpayWebhook = asyncHandler(async (req, res) => {
  if (!razorpay.isValidWebhook(req.rawBody || '', req.get('x-razorpay-signature'))) {
    return res.status(400).json({ success: false, message: 'Invalid signature' });
  }
  await orderService.handleWebhook(req.body);
  res.json({ success: true });
});
