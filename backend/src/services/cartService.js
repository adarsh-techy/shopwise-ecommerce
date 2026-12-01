const Cart = require('../models/Cart');
const User = require('../models/User');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');
const { getPaging, pageMeta } = require('../utils/pagination');

const PRODUCT_FIELDS = 'name sku image images price salePrice stock status';
const populate = [{ path: 'items.product', select: PRODUCT_FIELDS }];
const IDLE_DAYS = 3;
const SORTS = {
  recent: { updatedAt: -1, _id: -1 },
  oldest: { updatedAt: 1, _id: 1 },
  value_desc: { total: -1, updatedAt: -1, _id: -1 },
  items_desc: { itemCount: -1, updatedAt: -1, _id: -1 },
};

const round2 = (n) => Math.round(n * 100) / 100;

function line(product, quantity) {
  const unitPrice = product.salePrice ?? product.price;
  return {
    product: product._id,
    name: product.name,
    sku: product.sku,
    image: product.images?.[0] || product.image || '',
    unitPrice,
    stock: product.stock,
    status: product.status,
    available: product.status === 'active' && product.stock >= quantity,
    quantity,
    lineTotal: round2(unitPrice * quantity),
  };
}

function totals(items) {
  return {
    items,
    itemCount: items.reduce((n, i) => n + i.quantity, 0),
    total: round2(items.reduce((sum, i) => sum + i.lineTotal, 0)),
  };
}

function shape(cart) {
  const items = cart.items.filter((i) => i.product).map((i) => line(i.product, i.quantity));
  return { user: cart.user, ...totals(items), updatedAt: cart.updatedAt };
}

async function getMine(userId) {
  const cart = await Cart.findOne({ user: userId }).populate(populate);
  return cart ? shape(cart) : { user: userId, items: [], itemCount: 0, total: 0 };
}

async function saveMine(userId, items) {
  const merged = new Map();
  for (const i of items) merged.set(i.productId, (merged.get(i.productId) || 0) + i.quantity);
  const list = [...merged].map(([product, quantity]) => ({ product, quantity }));
  await Cart.findOneAndUpdate({ user: userId }, { items: list }, { upsert: true, new: true });
  return getMine(userId);
}

const findProduct = (id) => ({ $first: { $filter: { input: '$products', cond: { $eq: ['$$this._id', id] } } } });

async function listAll(query) {
  const { page, limit, skip } = getPaging(query);
  const idleBefore = new Date(Date.now() - IDLE_DAYS * 24 * 60 * 60 * 1000);
  const term = (query.search || '').trim();
  const search = term ? [{ $match: { $or: [{ 'user.name': new RegExp(escapeRegex(term), 'i') }, { 'user.email': new RegExp(escapeRegex(term), 'i') }] } }] : [];
  const projection = Object.fromEntries(PRODUCT_FIELDS.split(' ').map((f) => [f, 1]));

  const [result] = await Cart.aggregate([
    { $match: { 'items.0': { $exists: true } } },
    { $lookup: { from: User.collection.name, localField: 'user', foreignField: '_id', pipeline: [{ $project: { name: 1, email: 1, phone: 1 } }], as: 'user' } },
    { $unwind: '$user' },
    { $lookup: { from: Product.collection.name, localField: 'items.product', foreignField: '_id', pipeline: [{ $project: projection }], as: 'products' } },
    { $set: { lines: { $map: { input: '$items', as: 'it', in: { quantity: '$$it.quantity', product: findProduct('$$it.product') } } } } },
    { $set: { lines: { $filter: { input: '$lines', cond: { $ne: [{ $type: '$$this.product' }, 'missing'] } } } } },
    { $match: { 'lines.0': { $exists: true } } },
    {
      $set: {
        itemCount: { $sum: '$lines.quantity' },
        total: { $sum: { $map: { input: '$lines', as: 'l', in: { $multiply: ['$$l.quantity', { $ifNull: ['$$l.product.salePrice', '$$l.product.price'] }] } } } },
        hasIssue: {
          $anyElementTrue: [{ $map: { input: '$lines', as: 'l', in: { $or: [{ $ne: ['$$l.product.status', 'active'] }, { $lt: ['$$l.product.stock', '$$l.quantity'] }] } } }],
        },
      },
    },
    {
      $facet: {
        items: [...search, { $sort: SORTS[query.sort] || SORTS.recent }, { $skip: skip }, { $limit: limit }, { $project: { user: 1, lines: 1, updatedAt: 1 } }],
        total: [...search, { $count: 'n' }],
        summary: [
          {
            $group: {
              _id: null,
              carts: { $sum: 1 },
              units: { $sum: '$itemCount' },
              value: { $sum: '$total' },
              idle: { $sum: { $cond: [{ $lt: ['$updatedAt', idleBefore] }, 1, 0] } },
              issues: { $sum: { $cond: ['$hasIssue', 1, 0] } },
            },
          },
        ],
      },
    },
  ]);

  const s = result.summary[0];
  return {
    items: result.items.map((c) => ({ user: c.user, ...totals(c.lines.map((l) => line(l.product, l.quantity))), updatedAt: c.updatedAt })),
    meta: pageMeta(result.total[0]?.n || 0, page, limit),
    summary: { carts: s?.carts || 0, units: s?.units || 0, value: round2(s?.value || 0), idle: s?.idle || 0, issues: s?.issues || 0, idleDays: IDLE_DAYS },
  };
}

async function getForUser(userId) {
  const cart = await Cart.findOne({ user: userId }).populate([{ path: 'user', select: 'name email' }, ...populate]);
  if (!cart) throw new AppError('Cart not found', 404);
  return shape(cart);
}

module.exports = { getMine, saveMine, listAll, getForUser };
