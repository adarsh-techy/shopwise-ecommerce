const productService = require('../services/productService');
const audit = require('../services/auditService');
const Product = require('../models/Product');

const ref = (p) => ({ type: 'product', id: p._id, label: `${p.name} (${p.sku})` });
const asyncHandler = require('../utils/asyncHandler');

const { isAdmin } = require('../middleware/auth');

exports.create = asyncHandler(async (req, res) => {
  const product = await productService.create(req.body);
  audit.record(req, { action: 'product.create', entity: ref(product), changes: audit.snapshot('product', product, 'to') });
  res.status(201).json({ success: true, data: product });
});

exports.update = asyncHandler(async (req, res) => {
  const before = await Product.findById(req.params.id).lean();
  const product = await productService.update(req.params.id, req.body);
  const changes = audit.diff('product', before, product);
  if (changes.length) audit.record(req, { action: 'product.update', entity: ref(product), changes });
  res.json({ success: true, data: product });
});

exports.remove = asyncHandler(async (req, res) => {
  const before = await Product.findById(req.params.id).lean();
  await productService.remove(req.params.id);
  audit.record(req, { action: 'product.delete', entity: ref(before), changes: audit.snapshot('product', before, 'from') });
  res.status(204).send();
});

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await productService.list(req.query, { adminView: isAdmin(req) });
  res.json({ success: true, data: items, meta });
});

exports.getOne = asyncHandler(async (req, res) => {
  const product = await productService.getById(req.params.id, { adminView: isAdmin(req) });
  res.json({ success: true, data: product });
});
