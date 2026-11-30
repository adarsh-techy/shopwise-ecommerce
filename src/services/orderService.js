const Order = require('../models/Order');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const { getPaging, pageMeta } = require('../utils/pagination');

// which status can follow which
const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Put stock back for items we already took. Used when an order fails
// halfway through and when an order is cancelled.
async function restoreStock(items) {
  if (!items.length) return;
  await Product.bulkWrite(
    items.map((i) => ({
      updateOne: { filter: { _id: i.product }, update: { $inc: { stock: i.quantity } } },
    }))
  );
}

async function createOrder(userId, { items, shippingAddress }) {
  // same product listed twice -> merge quantities
  const wanted = new Map();
  for (const { productId, quantity } of items) {
    wanted.set(productId, (wanted.get(productId) || 0) + quantity);
  }

  const reserved = [];
  const lines = [];

  try {
    for (const [productId, quantity] of wanted) {
      // Conditional update: it only matches if the product is active and has
      // enough stock, so two orders racing for the last unit can't both win.
      const product = await Product.findOneAndUpdate(
        { _id: productId, status: 'active', stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
      );

      if (!product) {
        const existing = await Product.findById(productId);
        if (!existing || existing.status !== 'active') {
          throw new AppError(`Product ${productId} is not available`, 404);
        }
        throw new AppError(
          `Insufficient stock for "${existing.name}". Requested ${quantity}, available ${existing.stock}`,
          409
        );
      }

      reserved.push({ product: product._id, quantity });

      // price comes from the DB, never from the request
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

    return await Order.create({
      user: userId,
      items: lines,
      totalAmount,
      shippingAddress,
      statusHistory: [{ status: 'pending' }],
    });
  } catch (err) {
    await restoreStock(reserved);
    throw err;
  }
}

async function list(query, { userId, isAdmin }) {
  const { page, limit, skip } = getPaging(query);
  const filter = {};
  if (!isAdmin) filter.user = userId;
  else if (query.user) filter.user = query.user;
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    Order.find(filter)
      .populate(isAdmin ? { path: 'user', select: 'name email' } : [])
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Order.countDocuments(filter),
  ]);
  return { items, meta: pageMeta(total, page, limit) };
}

async function getById(id, { userId, isAdmin }) {
  const filter = isAdmin ? { _id: id } : { _id: id, user: userId };
  const order = await Order.findOne(filter).populate('user', 'name email');
  // 404 instead of 403 so we don't reveal that someone else's order exists
  if (!order) throw new AppError('Order not found', 404);
  return order;
}

async function changeStatus(order, next) {
  const allowed = TRANSITIONS[order.status];
  if (!allowed.includes(next)) {
    throw new AppError(`Cannot move order from ${order.status} to ${next}`, 400);
  }

  // filter on the current status so two simultaneous updates can't both apply
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    { $set: { status: next }, $push: { statusHistory: { status: next } } },
    { new: true }
  );
  if (!updated) throw new AppError('Order was updated by someone else, please retry', 409);

  if (next === 'cancelled') await restoreStock(updated.items);
  return updated;
}

async function updateStatus(id, status) {
  const order = await Order.findById(id);
  if (!order) throw new AppError('Order not found', 404);
  return changeStatus(order, status);
}

async function cancelOwn(id, userId) {
  const order = await Order.findOne({ _id: id, user: userId });
  if (!order) throw new AppError('Order not found', 404);
  if (order.status !== 'pending') {
    throw new AppError('Only pending orders can be cancelled by the customer', 400);
  }
  return changeStatus(order, 'cancelled');
}

module.exports = { createOrder, list, getById, updateStatus, cancelOwn, TRANSITIONS };
