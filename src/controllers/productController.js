const productService = require('../services/productService');
const asyncHandler = require('../utils/asyncHandler');

const { can } = require('../middleware/auth');

const isAdmin = (req) => can(req, 'products.manage');

exports.create = asyncHandler(async (req, res) => {
  const product = await productService.create(req.body);
  res.status(201).json({ success: true, data: product });
});

exports.update = asyncHandler(async (req, res) => {
  const product = await productService.update(req.params.id, req.body);
  res.json({ success: true, data: product });
});

exports.remove = asyncHandler(async (req, res) => {
  await productService.remove(req.params.id);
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
