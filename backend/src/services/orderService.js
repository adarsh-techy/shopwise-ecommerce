const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const { withTransaction } = require('../config/db');
const { getPaging, pageMeta } = require('../utils/pagination');
const User = require('../models/User');
const escapeRegex = require('../utils/escapeRegex');
const { dayRange } = require('../utils/dates');
const categoryService = require('./categoryService');
const razorpay = require('./razorpayService');
const { razorpay: razorpayConfig } = require('../config/env');

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  total_desc: { totalAmount: -1, createdAt: -1 },
  total_asc: { totalAmount: 1, createdAt: -1 },
};

const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

async function restoreStock(items, session = null) {
  if (!items.length) return;
  await Product.bulkWrite(
    items.map((i) => ({
      updateOne: { filter: { _id: i.product }, update: { $inc: { stock: i.quantity } } },
    })),
    { session }
  );
}

const formatAddress = (s) => `${s.address}, ${s.district}, ${s.state} - ${s.pincode}`;

async function createOrder(userId, { items, shippingAddress: typed, shipping, paymentMethod }) {
  const shippingAddress = shipping ? formatAddress(shipping) : typed;
  if (paymentMethod === 'razorpay' && !razorpay.isEnabled()) {
    throw new AppError('Online payment is not available right now', 400);
  }
  const wanted = new Map();
  for (const { productId, quantity } of items) {
    wanted.set(productId, (wanted.get(productId) || 0) + quantity);
  }

  const hidden = await categoryService.getHiddenIds();
  const order = await withTransaction((session) => reserveAndCreate(userId, wanted, { shippingAddress, shipping, paymentMethod, hidden }, session));
  return paymentMethod === 'razorpay' ? startOnlinePayment(order) : order;
}

async function startOnlinePayment(order) {
  let rp;
  try {
    rp = await razorpay.createOrder(order);
  } catch (err) {
    await changeStatus(order, 'cancelled', 'system');
    throw err;
  }
  return Order.findByIdAndUpdate(
    order._id,
    {
      $set: {
        payment: {
          status: 'pending',
          razorpayOrderId: rp.id,
          expiresAt: new Date(Date.now() + razorpayConfig.timeoutMinutes * 60 * 1000),
        },
      },
    },
    { new: true }
  );
}

async function ownUnpaidOrder(id, userId) {
  const order = await Order.findOne({ _id: id, user: userId });
  if (!order) throw new AppError('Order not found', 404);
  if (order.paymentMethod !== 'razorpay') throw new AppError('This order is not paid online', 400);
  if (order.payment?.status === 'paid') throw new AppError('This order is already paid', 409);
  if (order.status === 'cancelled') throw new AppError('This order was cancelled', 400);
  return order;
}

async function payAgain(id, userId) {
  const order = await ownUnpaidOrder(id, userId);
  if (order.payment?.expiresAt && order.payment.expiresAt < new Date()) {
    throw new AppError('The time to pay for this order is over. Please place a new order', 400);
  }
  return order;
}

async function confirmPayment(id, userId, { razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  const order = await Order.findOne({ _id: id, user: userId });
  if (!order) throw new AppError('Order not found', 404);
  if (order.payment?.razorpayOrderId !== razorpayOrderId) throw new AppError('This payment is for a different order', 400);
  if (!razorpay.isValidPayment({ razorpayOrderId, razorpayPaymentId, signature: razorpaySignature })) {
    throw new AppError('Payment could not be verified', 400);
  }
  return markPaid(razorpayOrderId, razorpayPaymentId);
}

async function markPaid(razorpayOrderId, razorpayPaymentId) {
  const paid = await Order.findOneAndUpdate(
    { 'payment.razorpayOrderId': razorpayOrderId, 'payment.status': { $ne: 'paid' }, status: { $ne: 'cancelled' } },
    { $set: { 'payment.status': 'paid', 'payment.razorpayPaymentId': razorpayPaymentId, 'payment.paidAt': new Date() }, $unset: { 'payment.error': 1 } },
    { new: true }
  );
  if (paid) return paid;

  const order = await Order.findOne({ 'payment.razorpayOrderId': razorpayOrderId });
  if (!order) throw new AppError('Order not found', 404);
  if (order.status === 'cancelled' && order.payment.status !== 'refunded' && order.payment.status !== 'paid') {
    order.payment.status = 'paid';
    order.payment.razorpayPaymentId = razorpayPaymentId;
    order.payment.paidAt = new Date();
    await order.save();
    return refundIfPaid(order);
  }
  return order;
}

async function markFailed(razorpayOrderId, reason) {
  await Order.updateOne(
    { 'payment.razorpayOrderId': razorpayOrderId, 'payment.status': 'pending' },
    { $set: { 'payment.status': 'failed', 'payment.error': String(reason || 'Payment failed').slice(0, 300) } }
  );
}

async function handleWebhook(event) {
  const payment = event.payload?.payment?.entity;
  if (!payment?.order_id) return;
  if (event.event === 'payment.captured' || event.event === 'order.paid') await markPaid(payment.order_id, payment.id);
  else if (event.event === 'payment.failed') await markFailed(payment.order_id, payment.error_description);
}

async function refundIfPaid(order) {
  if (order.payment?.status !== 'paid' || !order.payment.razorpayPaymentId) return order;
  try {
    const r = await razorpay.refund(order.payment.razorpayPaymentId, order.totalAmount);
    return Order.findByIdAndUpdate(order._id, { $set: { 'payment.status': 'refunded', 'payment.refundId': r.id }, $unset: { 'payment.error': 1 } }, { new: true });
  } catch (err) {
    return Order.findByIdAndUpdate(order._id, { $set: { 'payment.error': `Refund failed: ${err.message}` } }, { new: true });
  }
}

async function expireUnpaid(now = new Date()) {
  const stale = await Order.find({
    paymentMethod: 'razorpay',
    status: 'pending',
    'payment.status': { $in: ['pending', 'failed'] },
    'payment.expiresAt': { $lt: now },
  });
  let n = 0;
  for (const order of stale) {
    try {
      await changeStatus(order, 'cancelled', 'system');
      n += 1;
    } catch {
    }
  }
  return n;
}

async function reserveAndCreate(userId, wanted, { shippingAddress, shipping, paymentMethod, hidden = [] }, session) {
  const reserved = [];
  const lines = [];

  try {
    for (const [productId, quantity] of wanted) {
      const product = await Product.findOneAndUpdate(
        { _id: productId, status: 'active', category: { $nin: hidden }, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true, session }
      );

      if (!product) {
        const existing = await Product.findById(productId).session(session);
        if (!existing || existing.status !== 'active' || hidden.some((h) => h.equals(existing.category))) {
          throw new AppError(`Product ${productId} is not available`, 404);
        }
        throw new AppError(
          `Insufficient stock for "${existing.name}". Requested ${quantity}, available ${existing.stock}`,
          409
        );
      }

      reserved.push({ product: product._id, quantity });

      const unitPrice = product.salePrice != null ? product.salePrice : product.price;
      lines.push({
        product: product._id,
        name: product.name,
        sku: product.sku,
        image: product.images?.[0] || product.image || '',
        unitPrice,
        quantity,
        lineTotal: round2(unitPrice * quantity),
      });
    }

    const totalAmount = round2(lines.reduce((sum, l) => sum + l.lineTotal, 0));

    const [order] = await Order.create(
      [
        {
          user: userId,
          items: lines,
          totalAmount,
          shippingAddress,
          shipping,
          paymentMethod,
          statusHistory: [{ status: 'pending', by: 'customer' }],
        },
      ],
      { session }
    );
    return order;
  } catch (err) {
    if (!session) await restoreStock(reserved);
    throw err;
  }
}

const toId = (v) => (v instanceof mongoose.Types.ObjectId ? v : new mongoose.Types.ObjectId(String(v)));
const withCustomer = [
  { $lookup: { from: User.collection.name, localField: 'user', foreignField: '_id', pipeline: [{ $project: { name: 1, email: 1 } }], as: 'user' } },
  { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
];

function filterStages(query, { userId, isAdmin }, { withStatus = true } = {}) {
  const match = {};
  if (!isAdmin) match.user = toId(userId);
  else if (query.user) match.user = toId(query.user);
  if (withStatus && query.status) match.status = query.status;
  if (query.payment) match.paymentMethod = query.payment;
  if (query.from || query.to) match.createdAt = dayRange(query.from, query.to);
  const stages = [{ $match: match }];

  const term = (query.search || '').trim().replace(/^#/, '');
  let joined = false;
  if (term) {
    const rx = new RegExp(escapeRegex(term), 'i');
    const or = [{ 'items.name': rx }, { 'items.sku': rx }, { shippingAddress: rx }, { 'shipping.phone': rx }];
    if (/^[0-9a-f]{4,24}$/i.test(term)) {
      or.push({ $expr: { $regexMatch: { input: { $toString: '$_id' }, regex: escapeRegex(term), options: 'i' } } });
    }
    if (isAdmin) {
      stages.push(...withCustomer);
      joined = true;
      or.push({ 'user.name': rx }, { 'user.email': rx });
    }
    stages.push({ $match: { $or: or } });
  }
  return { stages, joined };
}

const firstImage = (p) => ({ $ifNull: [{ $first: { $ifNull: [p + '.images', []] } }, { $ifNull: [p + '.image', ''] }] });
const withItemImages = [
  { $lookup: { from: Product.collection.name, localField: 'items.product', foreignField: '_id', pipeline: [{ $project: { image: 1, images: 1 } }], as: 'itemProducts' } },
  {
    $addFields: {
      items: {
        $map: {
          input: '$items',
          as: 'it',
          in: {
            $mergeObjects: [
              '$$it',
              {
                image: {
                  $cond: [
                    { $gt: [{ $strLenCP: { $ifNull: ['$$it.image', ''] } }, 0] },
                    '$$it.image',
                    { $let: { vars: { p: { $first: { $filter: { input: '$itemProducts', cond: { $eq: ['$$this._id', '$$it.product'] } } } } }, in: firstImage('$$p') } },
                  ],
                },
              },
            ],
          },
        },
      },
    },
  },
  { $project: { itemProducts: 0 } },
];

async function list(query, ctx) {
  const { page, limit, skip } = getPaging(query);
  const { stages, joined } = filterStages(query, ctx);
  const [result] = await Order.aggregate([
    ...stages,
    {
      $facet: {
        items: [
          { $sort: SORTS[query.sort] || SORTS.newest },
          { $skip: skip },
          { $limit: limit },
          ...(ctx.isAdmin && !joined ? withCustomer : []),
          ...withItemImages,
          { $project: { __v: 0 } },
        ],
        total: [{ $count: 'n' }],
      },
    },
  ]);
  return { items: result.items, meta: pageMeta(result.total[0]?.n || 0, page, limit) };
}

async function summary(query, ctx) {
  const { stages } = filterStages(query, ctx, { withStatus: false });
  const rows = await Order.aggregate([...stages, { $group: { _id: '$status', count: { $sum: 1 }, total: { $sum: '$totalAmount' } } }]);
  const statuses = Object.fromEntries(Order.STATUSES.map((s) => [s, { count: 0, total: 0 }]));
  for (const r of rows) statuses[r._id] = { count: r.count, total: round2(r.total) };
  const all = Object.values(statuses).reduce((a, s) => ({ count: a.count + s.count, total: round2(a.total + s.total) }), { count: 0, total: 0 });
  return { all, statuses };
}

const USER_FIELDS = { name: 1, email: 1 };
const ADMIN_USER_FIELDS = { name: 1, email: 1, phone: 1, address: 1, isActive: 1, createdAt: 1 };

async function getById(id, { userId, isAdmin }) {
  const match = { _id: new mongoose.Types.ObjectId(id) };
  if (!isAdmin) match.user = new mongoose.Types.ObjectId(String(userId));

  const pipeline = [
    { $match: match },
    { $limit: 1 },
    ...withItemImages,
    { $lookup: { from: User.collection.name, localField: 'user', foreignField: '_id', pipeline: [{ $project: isAdmin ? ADMIN_USER_FIELDS : USER_FIELDS }], as: 'customer' } },
  ];
  if (isAdmin) {
    pipeline.push(
      {
        $lookup: {
          from: Order.collection.name,
          localField: 'user',
          foreignField: 'user',
          pipeline: [
            {
              $group: {
                _id: null,
                orders: { $sum: 1 },
                spent: { $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$totalAmount', 0] } },
                firstOrderAt: { $min: '$createdAt' },
              },
            },
          ],
          as: 'customerStats',
        },
      },
      { $lookup: { from: Product.collection.name, localField: 'items.product', foreignField: '_id', pipeline: [{ $project: { image: 1, images: 1, stock: 1, status: 1 } }], as: 'products' } }
    );
  }

  const [raw] = await Order.aggregate(pipeline);
  if (!raw) throw new AppError('Order not found', 404);
  const { customer, customerStats, products, ...rest } = raw;
  const order = { ...Order.hydrate(rest).toJSON(), user: customer[0] || null };
  if (!isAdmin) return order;

  const stats = customerStats[0];
  return {
    ...order,
    customerStats: stats ? { orders: stats.orders, spent: stats.spent, firstOrderAt: stats.firstOrderAt } : null,
    productInfo: Object.fromEntries(
      products.map((p) => [String(p._id), { image: p.images?.[0] || p.image || '', stock: p.stock, status: p.status }])
    ),
  };
}

async function changeStatus(order, next, by) {
  const allowed = TRANSITIONS[order.status];
  if (!allowed.includes(next)) {
    throw new AppError(`Cannot move order from ${order.status} to ${next}`, 400);
  }

  return withTransaction(async (session) => {
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: order.status },
      { $set: { status: next }, $push: { statusHistory: { status: next, by } } },
      { new: true, session }
    );
    if (!updated) throw new AppError('Order was updated by someone else, please retry', 409);

    if (next === 'cancelled') await restoreStock(updated.items, session);
    return updated;
  }).then((updated) => (next === 'cancelled' ? refundIfPaid(updated) : updated));
}

async function updateStatus(id, status) {
  const order = await Order.findById(id);
  if (!order) throw new AppError('Order not found', 404);
  return changeStatus(order, status, 'admin');
}

async function cancelOwn(id, userId) {
  const order = await Order.findOne({ _id: id, user: userId });
  if (!order) throw new AppError('Order not found', 404);
  if (order.status !== 'pending') {
    throw new AppError('Only pending orders can be cancelled by the customer', 400);
  }
  return changeStatus(order, 'cancelled', 'customer');
}

module.exports = { createOrder, list, summary, getById, updateStatus, cancelOwn, payAgain, confirmPayment, handleWebhook, expireUnpaid, TRANSITIONS };
