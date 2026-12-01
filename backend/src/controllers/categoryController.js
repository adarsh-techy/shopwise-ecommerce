const categoryService = require('../services/categoryService');
const audit = require('../services/auditService');
const Category = require('../models/Category');

const ref = (c) => ({ type: 'category', id: c._id, label: c.name });
const { isAdmin } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, noContent } = require('../utils/response');

exports.create = asyncHandler(async (req, res) => {
  const category = await categoryService.create(req.body);
  audit.record(req, { action: 'category.create', entity: ref(category), changes: audit.snapshot('category', category, 'to') });
  created(res, { data: category });
});

exports.update = asyncHandler(async (req, res) => {
  const before = await Category.findById(req.params.id).lean();
  const category = await categoryService.update(req.params.id, req.body);
  const changes = audit.diff('category', before, category);
  if (changes.length) audit.record(req, { action: 'category.update', entity: ref(category), changes });
  ok(res, { data: category });
});

exports.remove = asyncHandler(async (req, res) => {
  const before = await Category.findById(req.params.id).lean();
  await categoryService.remove(req.params.id);
  audit.record(req, { action: 'category.delete', entity: ref(before), changes: audit.snapshot('category', before, 'from') });
  noContent(res);
});

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await categoryService.list(req.query, { onlyActive: !isAdmin(req) });
  ok(res, { data: items, meta });
});

exports.getOne = asyncHandler(async (req, res) => {
  const category = await categoryService.getById(req.params.id, { onlyActive: !isAdmin(req) });
  ok(res, { data: category });
});

exports.tree = asyncHandler(async (req, res) => {
  const tree = await categoryService.getTree({ onlyActive: !isAdmin(req) });
  ok(res, { data: tree });
});
