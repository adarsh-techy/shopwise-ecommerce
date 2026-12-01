const productService = require('../services/productService');
const audit = require('../services/auditService');

const ref = (p) => ({ type: 'product', id: p._id, label: `${p.name} (${p.sku})` });
const asyncHandler = require('../utils/asyncHandler');

const { isAdmin } = require('../middleware/auth');
const { ok, created, noContent } = require('../utils/response');

exports.create = asyncHandler(async (req, res) => {
  const product = await productService.create(req.body);
  audit.record(req, { action: 'product.create', entity: ref(product), changes: audit.snapshot('product', product, 'to') });
  created(res, { data: product });
});

exports.update = asyncHandler(async (req, res) => {
  const { before, product } = await productService.updateWithBefore(req.params.id, req.body);
  const changes = audit.diff('product', before, product);
  if (changes.length) audit.record(req, { action: 'product.update', entity: ref(product), changes });
  ok(res, { data: product });
});

exports.remove = asyncHandler(async (req, res) => {
  const before = await productService.remove(req.params.id);
  audit.record(req, { action: 'product.delete', entity: ref(before), changes: audit.snapshot('product', before, 'from') });
  noContent(res);
});

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await productService.list(req.query, { adminView: isAdmin(req) });
  ok(res, { data: items, meta });
});

exports.getOne = asyncHandler(async (req, res) => {
  const product = await productService.getById(req.params.id, { adminView: isAdmin(req) });
  ok(res, { data: product });
});
