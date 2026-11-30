const Product = require('../models/Product');
const Category = require('../models/Category');
const AppError = require('../utils/AppError');
const categoryService = require('./categoryService');
const { getPaging, pageMeta } = require('../utils/pagination');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const SORTS = {
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  oldest: { createdAt: 1, _id: 1 },
  name_asc: { name: 1, _id: 1 },
  name_desc: { name: -1, _id: 1 },
};

async function assertCategory(id) {
  const exists = await Category.exists({ _id: id });
  if (!exists) throw new AppError('Category not found', 404);
}

async function create(data) {
  await assertCategory(data.category);
  return Product.create(data);
}

async function update(id, data) {
  const product = await Product.findById(id);
  if (!product) throw new AppError('Product not found', 404);
  if (data.category) await assertCategory(data.category);

  product.set(data);
  await product.save(); // save() so the salePrice validator sees the final price
  return product;
}

async function remove(id) {
  const product = await Product.findByIdAndDelete(id);
  if (!product) throw new AppError('Product not found', 404);
}

async function getById(id, { adminView = false } = {}) {
  const filter = adminView ? { _id: id } : { _id: id, status: 'active' };
  const product = await Product.findOne(filter).populate('category', 'name slug');
  if (!product) throw new AppError('Product not found', 404);
  return product;
}

async function list(query, { adminView = false } = {}) {
  const { page, limit, skip } = getPaging(query);
  const filter = {};

  if (!adminView) filter.status = 'active';
  else if (query.status) filter.status = query.status;

  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { description: rx }];
  }

  if (query.category) {
    // parent category also returns products from every subcategory
    filter.category = { $in: await categoryService.getSelfAndDescendantIds(query.category) };
  }

  if (query.minPrice != null || query.maxPrice != null) {
    if (query.minPrice != null && query.maxPrice != null && query.minPrice > query.maxPrice) {
      throw new AppError('minPrice cannot be greater than maxPrice', 400);
    }
    // filter on the price the customer would actually pay
    const priceExpr = { $ifNull: ['$salePrice', '$price'] };
    const conds = [];
    if (query.minPrice != null) conds.push({ $gte: [priceExpr, query.minPrice] });
    if (query.maxPrice != null) conds.push({ $lte: [priceExpr, query.maxPrice] });
    filter.$expr = { $and: conds };
  }

  const sort = SORTS[query.sort] || SORTS.newest;

  const [items, total] = await Promise.all([
    Product.find(filter).populate('category', 'name slug').sort(sort).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);

  return { items, meta: pageMeta(total, page, limit) };
}

module.exports = { create, update, remove, getById, list };
