const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { withProductImage } = require('../utils/productImages');
const AppError = require('../utils/AppError');
const { TZ, DAY_MS, dayKey, startOf, addDays } = require('../utils/dates');

const LOW_STOCK = 5;
const MAX_DAILY_BUCKETS = 92;
const MAX_DAYS = 5 * 366;

function resolveRange({ from, to } = {}) {
  const today = dayKey(new Date());
  const end = to || today;
  const start = from || addDays(end, -29);
  if ([start, end].some((k) => Number.isNaN(startOf(k).getTime()) || addDays(k, 0) !== k)) {
    throw new AppError('That date does not exist', 400);
  }
  if (start > end) throw new AppError('"from" must be on or before "to"', 400);
  const days = Math.round((startOf(end) - startOf(start)) / DAY_MS) + 1;
  if (days > MAX_DAYS) throw new AppError('Pick a range of 5 years or less', 400);
  const prevEnd = addDays(start, -1);
  return {
    from: start,
    to: end,
    days,
    range: { $gte: startOf(start), $lt: startOf(addDays(end, 1)) },
    prev: { $gte: startOf(addDays(prevEnd, -(days - 1))), $lt: startOf(start) },
    bucket: days > MAX_DAILY_BUCKETS ? 'month' : 'day',
  };
}

function buckets(r, rows) {
  const byKey = new Map(rows.map((d) => [d._id, d]));
  const keys = [];
  if (r.bucket === 'day') {
    for (let i = 0; i < r.days; i++) keys.push(addDays(r.from, i));
  } else {
    let [y, m] = r.from.split('-').map(Number);
    const [ey, em] = r.to.split('-').map(Number);
    while (y < ey || (y === ey && m <= em)) {
      keys.push(`${y}-${String(m).padStart(2, '0')}`);
      m += 1;
      if (m > 12) { m = 1; y += 1; }
    }
  }
  return keys.map((date) => ({ date, revenue: byKey.get(date)?.revenue || 0, orders: byKey.get(date)?.orders || 0 }));
}

const sumTotals = (rows) => rows[0] || { revenue: 0, count: 0 };

async function summary(query) {
  const r = resolveRange(query);
  const live = { status: { $ne: 'cancelled' } };
  const inRange = { createdAt: r.range };

  const [[orders], [products], [users]] = await Promise.all([
    Order.aggregate([
      {
        $facet: {
          byStatus: [{ $match: inRange }, { $group: { _id: '$status', n: { $sum: 1 } } }],
          totals: [{ $match: { ...inRange, ...live } }, { $group: { _id: null, revenue: { $sum: '$totalAmount' }, count: { $sum: 1 } } }],
          prevTotals: [
            { $match: { createdAt: r.prev, ...live } },
            { $group: { _id: null, revenue: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
          ],
          prevAll: [{ $match: { createdAt: r.prev } }, { $count: 'n' }],
          series: [
            { $match: { ...inRange, ...live } },
            {
              $group: {
                _id: { $dateToString: { format: r.bucket === 'day' ? '%Y-%m-%d' : '%Y-%m', date: '$createdAt', timezone: TZ } },
                revenue: { $sum: '$totalAmount' },
                orders: { $sum: 1 },
              },
            },
          ],
          recent: [
            { $match: inRange },
            { $sort: { createdAt: -1 } },
            { $limit: 6 },
            { $lookup: { from: User.collection.name, localField: 'user', foreignField: '_id', pipeline: [{ $project: { name: 1, email: 1 } }], as: 'user' } },
            { $project: { status: 1, totalAmount: 1, createdAt: 1, items: { $size: '$items' }, user: { $first: '$user' } } },
          ],
          top: [
            { $match: { ...inRange, ...live } },
            { $unwind: '$items' },
            { $group: { _id: '$items.product', name: { $last: '$items.name' }, image: { $last: '$items.image' }, sold: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' } } },
            { $sort: { sold: -1, revenue: -1 } },
            { $limit: 5 },
            ...withProductImage(),
          ],
        },
      },
    ]),
    Product.aggregate([
      {
        $facet: {
          counts: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
                out: { $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] } },
              },
            },
          ],
          low: [
            { $match: { stock: { $lte: LOW_STOCK } } },
            { $sort: { stock: 1, name: 1 } },
            { $limit: 6 },
            { $project: { name: 1, sku: 1, stock: 1, image: 1 } },
          ],
        },
      },
    ]),
    User.aggregate([
      { $match: { role: 'customer' } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          inRange: { $sum: { $cond: [{ $and: [{ $gte: ['$createdAt', r.range.$gte] }, { $lt: ['$createdAt', r.range.$lt] }] }, 1, 0] } },
          prev: { $sum: { $cond: [{ $and: [{ $gte: ['$createdAt', r.prev.$gte] }, { $lt: ['$createdAt', r.prev.$lt] }] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const status = Object.fromEntries(Order.schema.path('status').enumValues.map((s) => [s, 0]));
  orders.byStatus.forEach((s) => { status[s._id] = s.n; });
  const totals = sumTotals(orders.totals);
  const prev = sumTotals(orders.prevTotals);
  const { _id, ...pc } = products.counts[0] || { total: 0, active: 0, out: 0 };

  return {
    range: { from: r.from, to: r.to, days: r.days, bucket: r.bucket },
    revenue: totals.revenue,
    orders: Object.values(status).reduce((a, b) => a + b, 0),
    paidOrders: totals.count,
    avgOrder: totals.count ? totals.revenue / totals.count : 0,
    previous: {
      revenue: prev.revenue,
      orders: orders.prevAll[0]?.n || 0,
      avgOrder: prev.count ? prev.revenue / prev.count : 0,
      customers: users?.prev || 0,
    },
    status,
    series: buckets(r, orders.series),
    recent: orders.recent,
    topProducts: orders.top,
    products: { ...pc, low: products.low, lowLimit: LOW_STOCK },
    customers: { total: users?.total || 0, inRange: users?.inRange || 0 },
  };
}

module.exports = { summary, resolveRange };
