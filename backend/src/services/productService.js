const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const AppError = require('../utils/AppError');
const categoryService = require('./categoryService');
const { getPaging, pageMeta } = require('../utils/pagination');

const escapeRegex = require('../utils/escapeRegex');

const PRICE_EXPR = { $ifNull: ['$salePrice', '$price'] };

const SORTS = {
  price_asc: { effectivePrice: 1, _id: 1 },
  price_desc: { effectivePrice: -1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  oldest: { createdAt: 1, _id: 1 },
  name_asc: { name: 1, _id: 1 },
  name_desc: { name: -1, _id: 1 },
  discount_desc: { discount: -1, effectivePrice: 1, _id: 1 },
};
const ON_SALE = { $and: [{ $ne: [{ $ifNull: ['$salePrice', null] }, null] }, { $lt: ['$salePrice', '$price'] }] };

async function assertCategory(id) {
  if (!(await categoryService.exists(id))) throw new AppError('Category not found', 404);
}

function assertSalePrice(product) {
  if (product.salePrice != null && product.salePrice > product.price) {
    throw new AppError('salePrice cannot be higher than price', 400, [
      { field: 'salePrice', message: 'salePrice cannot be higher than price' },
    ]);
  }
}

async function create(data) {
  await assertCategory(data.category);
  const product = new Product(data);
  assertSalePrice(product);
  return product.save();
}

async function update(id, changes) {
  return (await updateWithBefore(id, changes)).product;
}

async function updateWithBefore(id, { expectedStock, ...data }) {
  const product = await Product.findById(id);
  if (!product) throw new AppError('Product not found', 404);
  const before = product.toObject();
  if (data.category && String(data.category) !== String(product.category)) await assertCategory(data.category);

  const { stock, ...rest } = data;
  product.set(rest);
  assertSalePrice(product);
  await product.validate();

  const $set = Object.fromEntries(product.modifiedPaths({ includeChildren: false }).filter((p) => !p.includes('.')).map((p) => [p, product.get(p)]));
  const stockChanges = stock !== undefined && stock !== product.stock;
  if (stockChanges) $set.stock = stock;
  if (!Object.keys($set).length) return { before, product };

  const filter = { _id: product._id };
  if (stockChanges && expectedStock !== undefined) filter.stock = expectedStock;
  const updated = await Product.findOneAndUpdate(filter, { $set }, { new: true });
  if (!updated) {
    throw new AppError('Stock changed while you were editing (orders came in). Reload the product and try again', 409);
  }
  return { before, product: updated };
}

async function remove(id) {
  const product = await Product.findByIdAndDelete(id).lean();
  if (!product) throw new AppError('Product not found', 404);
  return product;
}

const isHidden = (hidden, id) => hidden.some((h) => h.equals(id));

async function getById(id, { adminView = false } = {}) {
  const filter = adminView ? { _id: new mongoose.Types.ObjectId(id) } : { _id: new mongoose.Types.ObjectId(id), status: 'active' };
  const [[raw], hidden] = await Promise.all([
    Product.aggregate([
      { $match: filter },
      { $limit: 1 },
      { $lookup: { from: Category.collection.name, localField: 'category', foreignField: '_id', pipeline: [{ $project: { name: 1, slug: 1 } }], as: 'category' } },
    ]),
    adminView ? [] : categoryService.getHiddenIds(),
  ]);
  if (!raw) throw new AppError('Product not found', 404);
  const category = raw.category[0] || null;
  if (category && isHidden(hidden, category._id)) throw new AppError('Product not found', 404);
  return { ...Product.hydrate({ ...raw, category: category?._id }).toJSON(), category };
}

async function buildFilter(query, adminView) {
  const filter = {};

  if (!adminView) filter.status = 'active';
  else if (query.status) filter.status = query.status;

  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { description: rx }];
  }

  const hidden = adminView ? [] : await categoryService.getHiddenIds();
  if (query.category) {
    const ids = await categoryService.getSelfAndDescendantIds(query.category);
    filter.category = { $in: ids.filter((c) => !isHidden(hidden, c)) };
  } else if (hidden.length) {
    filter.category = { $nin: hidden };
  }

  if (query.inStock === true || query.inStock === 'true') filter.stock = { $gt: 0 };

  if (query.minPrice != null && query.maxPrice != null && query.minPrice > query.maxPrice) {
    throw new AppError('minPrice cannot be greater than maxPrice', 400);
  }
  const conds = [];
  if (query.minPrice != null) conds.push({ $gte: [PRICE_EXPR, query.minPrice] });
  if (query.maxPrice != null) conds.push({ $lte: [PRICE_EXPR, query.maxPrice] });
  if (query.onSale === true || query.onSale === 'true') conds.push(ON_SALE);
  if (conds.length) filter.$expr = { $and: conds };

  return filter;
}

async function list(query, { adminView = false } = {}) {
  const { page, limit, skip } = getPaging(query);
  const filter = await buildFilter(query, adminView);
  const sort = SORTS[query.sort] || SORTS.newest;

  const [result] = await Product.aggregate([
    { $match: filter },
    {
      $facet: {
        total: [{ $count: 'n' }],
        page: [
          { $addFields: { effectivePrice: PRICE_EXPR, discount: { $cond: [ON_SALE, { $divide: [{ $subtract: ['$price', '$salePrice'] }, '$price'] }, 0] } } },
          { $sort: sort },
          { $skip: skip },
          { $limit: limit },
          { $project: { effectivePrice: 0, discount: 0 } },
          {
            $lookup: {
              from: Category.collection.name,
              localField: 'category',
              foreignField: '_id',
              pipeline: [{ $project: { name: 1, slug: 1 } }],
              as: 'category',
            },
          },
        ],
      },
    },
  ]).collation({ locale: 'en', strength: 2 });

  const items = result.page.map(({ category, ...raw }) => ({ ...Product.hydrate(raw).toJSON(), category: category[0] || null }));
  const total = result.total.length ? result.total[0].n : 0;

  return { items, meta: pageMeta(total, page, limit) };
}

module.exports = { create, update, updateWithBefore, remove, getById, list };
