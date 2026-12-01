const categoryService = require('../services/categoryService');
const audit = require('../services/auditService');
const Category = require('../models/Category');

const ref = (c) => ({ type: 'category', id: c._id, label: c.name });
const { isAdmin } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');

exports.create = asyncHandler(async (req, res) => {
  const category = await categoryService.create(req.body);
  audit.record(req, { action: 'category.create', entity: ref(category), changes: audit.snapshot('category', category, 'to') });
  res.status(201).json({ success: true, data: category });
});

exports.update = asyncHandler(async (req, res) => {
  const before = await Category.findById(req.params.id).lean();
  const category = await categoryService.update(req.params.id, req.body);
  const changes = audit.diff('category', before, category);
  if (changes.length) audit.record(req, { action: 'category.update', entity: ref(category), changes });
  res.json({ success: true, data: category });
});

exports.remove = asyncHandler(async (req, res) => {
  const before = await Category.findById(req.params.id).lean();
  await categoryService.remove(req.params.id);
  audit.record(req, { action: 'category.delete', entity: ref(before), changes: audit.snapshot('category', before, 'from') });
  res.status(204).send();
});

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await categoryService.list(req.query, { onlyActive: !isAdmin(req) });
  res.json({ success: true, data: items, meta });
});

exports.getOne = asyncHandler(async (req, res) => {
  const category = await categoryService.getById(req.params.id, { onlyActive: !isAdmin(req) });
  res.json({ success: true, data: category });
});

exports.tree = asyncHandler(async (req, res) => {
  const tree = await categoryService.getTree({ onlyActive: !isAdmin(req) });
  res.json({ success: true, data: tree });
});
