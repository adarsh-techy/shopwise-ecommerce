const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const { getPaging, pageMeta } = require('../utils/pagination');

const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
const ref = (order) => `#${String(order._id).slice(-8).toUpperCase()}`;

const nameOf = (customer) => customer?.name || customer?.email || 'A customer';

async function orderPlaced(order, customer) {
  const who = nameOf(customer);
  const count = order.items.reduce((n, i) => n + i.quantity, 0);
  return Notification.create({
    type: 'order_placed',
    title: `New order ${ref(order)}`,
    message: `${who} ordered ${count} item${count === 1 ? '' : 's'} for ${inr(order.totalAmount)}`,
    order: order._id,
  });
}

async function orderCancelled(order, customer) {
  const who = nameOf(customer);
  return Notification.create({
    type: 'order_cancelled',
    title: `Order ${ref(order)} cancelled`,
    message: `${who} cancelled their order of ${inr(order.totalAmount)}`,
    order: order._id,
  });
}

const safely = (fn) => (order, customer) => fn(order, customer).catch((err) => console.error('Notification failed:', err.message));

const isTrue = (v) => v === true || v === 'true';

async function list(userId, query) {
  const { page, limit, skip } = getPaging(query);
  const unreadOnly = { readBy: { $ne: userId } };
  const filter = { ...(isTrue(query.unread) && unreadOnly), ...(query.type && { type: query.type }) };
  const [docs, total, unread, counts] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments(unreadOnly),
    isTrue(query.counts)
      ? Promise.all([
          Notification.estimatedDocumentCount(),
          Notification.countDocuments({ type: 'order_placed' }),
          Notification.countDocuments({ type: 'order_cancelled' }),
        ])
      : null,
  ]);
  const items = docs.map((d) => ({ ...d.toJSON(), read: d.readBy.some((id) => id.equals(userId)) }));
  const meta = { ...pageMeta(total, page, limit), unread };
  if (counts) meta.counts = { all: counts[0], unread, order_placed: counts[1], order_cancelled: counts[2] };
  return { items, meta };
}

async function markRead(userId, id) {
  const res = await Notification.updateOne({ _id: id }, { $addToSet: { readBy: userId } });
  if (!res.matchedCount) throw new AppError('Notification not found', 404);
}

async function markAllRead(userId) {
  await Notification.updateMany({ readBy: { $ne: userId } }, { $addToSet: { readBy: userId } });
}

module.exports = {
  orderPlaced: safely(orderPlaced),
  orderCancelled: safely(orderCancelled),
  list,
  markRead,
  markAllRead,
};
