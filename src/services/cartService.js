const Cart = require('../models/Cart');
const AppError = require('../utils/AppError');
const { getPaging, pageMeta } = require('../utils/pagination');

const populate = [
  { path: 'items.product', select: 'name sku image price salePrice stock isActive' },
];

function shape(cart) {
  const items = cart.items
    .filter((i) => i.product)
    .map((i) => {
      const unit = i.product.salePrice ?? i.product.price;
      return {
        product: i.product._id,
        name: i.product.name,
        sku: i.product.sku,
        image: i.product.image,
        unitPrice: unit,
        stock: i.product.stock,
        quantity: i.quantity,
        lineTotal: unit * i.quantity,
      };
    });
  return {
    user: cart.user,
    items,
    itemCount: items.reduce((n, i) => n + i.quantity, 0),
    total: items.reduce((sum, i) => sum + i.lineTotal, 0),
    updatedAt: cart.updatedAt,
  };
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

async function listAll(query) {
  const { page, limit, skip } = getPaging(query);
  const filter = { 'items.0': { $exists: true } };
  const [carts, total] = await Promise.all([
    Cart.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate([{ path: 'user', select: 'name email' }, ...populate]),
    Cart.countDocuments(filter),
  ]);
  return { items: carts.map(shape), meta: pageMeta(total, page, limit) };
}

async function getForUser(userId) {
  const cart = await Cart.findOne({ user: userId }).populate([{ path: 'user', select: 'name email' }, ...populate]);
  if (!cart) throw new AppError('Cart not found', 404);
  return shape(cart);
}

module.exports = { getMine, saveMine, listAll, getForUser };
