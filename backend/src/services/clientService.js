const mongoose = require('mongoose');
const User = require('../models/User');
const Order = require('../models/Order');
const { withItemImages, withProductImage } = require('../utils/productImages');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');
const { getPaging, pageMeta } = require('../utils/pagination');

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  name_asc: { name: 1, _id: 1 },
  spent_desc: { 'stats.spent': -1, _id: -1 },
  orders_desc: { 'stats.orders': -1, _id: -1 },
  recent_order: { 'stats.lastOrderAt': -1, _id: -1 },
};

const statsLookup = {
  $lookup: {
    from: Order.collection.name,
    localField: '_id',
    foreignField: 'user',
    pipeline: [
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          spent: { $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$totalAmount', 0] } },
          lastOrderAt: { $max: '$createdAt' },
          open: { $sum: { $cond: [{ $in: ['$status', ['pending', 'confirmed', 'processing', 'shipped']] }, 1, 0] } },
        },
      },
    ],
    as: 'stats',
  },
};
const flattenStats = {
  $set: { stats: { $ifNull: [{ $first: '$stats' }, { orders: 0, spent: 0, lastOrderAt: null, open: 0 }] } },
};
const publicFields = { password: 0, resetTokenHash: 0, resetTokenExpires: 0, tokenVersion: 0, __v: 0 };

async function list(query) {
  const { page, limit, skip } = getPaging(query);
  const match = { role: 'customer' };
  if (query.status === 'active') match.isActive = true;
  if (query.status === 'inactive') match.isActive = false;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    match.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }
  const sort = SORTS[query.sort] || SORTS.newest;
  const sortsByStats = Object.keys(sort).some((k) => k.startsWith('stats.'));
  const pageStages = sortsByStats
    ? [statsLookup, flattenStats, { $sort: sort }, { $skip: skip }, { $limit: limit }]
    : [{ $sort: sort }, { $skip: skip }, { $limit: limit }, statsLookup, flattenStats];
  const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [[result], [summary]] = await Promise.all([
    User.aggregate([
      { $match: match },
      {
        $facet: {
          total: [{ $count: 'n' }],
          page: [...pageStages, { $project: publicFields }],
        },
      },
    ]),
    page > 1 ? [null] : User.aggregate([
      { $match: { role: 'customer' } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: { $sum: { $cond: ['$isActive', 1, 0] } },
          newThisMonth: { $sum: { $cond: [{ $gte: ['$createdAt', monthAgo] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const total = result.total[0]?.n || 0;
  return {
    items: result.page,
    meta: {
      ...pageMeta(total, page, limit),
      ...(page === 1 && {
        summary: { total: summary?.total || 0, active: summary?.active || 0, inactive: (summary?.total || 0) - (summary?.active || 0), newThisMonth: summary?.newThisMonth || 0 },
      }),
    },
  };
}

async function getById(id) {
  const _id = new mongoose.Types.ObjectId(id);
  const [[client], orders, top] = await Promise.all([
    User.aggregate([{ $match: { _id, role: 'customer' } }, statsLookup, flattenStats, { $project: publicFields }]),
    Order.aggregate([
      { $match: { user: _id } },
      { $sort: { createdAt: -1 } },
      { $limit: 100 },
      { $project: { status: 1, totalAmount: 1, createdAt: 1, paymentMethod: 1, 'items.quantity': 1, 'items.name': 1, 'items.image': 1, 'items.product': 1 } },
      ...withItemImages,
    ]),
    Order.aggregate([
      { $match: { user: _id, status: { $ne: 'cancelled' } } },
      { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $last: '$items.name' }, image: { $last: '$items.image' }, sold: { $sum: '$items.quantity' }, spent: { $sum: '$items.lineTotal' } } },
      { $sort: { sold: -1, spent: -1 } },
      { $limit: 5 },
      ...withProductImage(),
    ]),
  ]);
  if (!client) throw new AppError('Client not found', 404);

  return {
    ...client,
    orders: orders.map(({ items, ...o }) => ({ ...o, units: items.reduce((n, i) => n + i.quantity, 0), thumbs: items.slice(0, 3).map((i) => ({ name: i.name, image: i.image || '' })), lines: items.length })),
    topProducts: top,
  };
}

module.exports = { list, getById };
