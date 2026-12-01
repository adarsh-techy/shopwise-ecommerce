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

async function createOrder(userId, { items, shippingAddress, paymentMethod }) {
  const wanted = new Map();
  for (const { productId, quantity } of items) {
    wanted.set(productId, (wanted.get(productId) || 0) + quantity);
  }

  const hidden = await categoryService.getHiddenIds();
  return withTransaction((session) => reserveAndCreate(userId, wanted, { shippingAddress, paymentMethod, hidden }, session));
}

async function reserveAndCreate(userId, wanted, { shippingAddress, paymentMethod, hidden = [] }, session) {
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
    const or = [{ 'items.name': rx }, { 'items.sku': rx }, { shippingAddress: rx }];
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
  });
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

module.exports = { createOrder, list, summary, getById, updateStatus, cancelOwn, TRANSITIONS };
